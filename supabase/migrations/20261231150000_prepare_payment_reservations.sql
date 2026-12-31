alter table public.listings
  add column if not exists reservation_status text not null default 'available',
  add column if not exists reservation_hold_expires_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'listings_reservation_status_check'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_reservation_status_check
      check (reservation_status in ('available', 'payment_pending', 'reserved'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'listings_reservation_hold_check'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_reservation_hold_check
      check (
        (reservation_status = 'payment_pending' and reservation_hold_expires_at is not null)
        or (reservation_status <> 'payment_pending' and reservation_hold_expires_at is null)
      );
  end if;
end
$$;

grant select (reservation_status) on public.listings to anon, authenticated;

create table public.listing_reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings (id) on delete set null,
  requester_id uuid not null references auth.users (id) on delete restrict,
  owner_id uuid not null references auth.users (id) on delete restrict,
  listing_title text not null,
  listing_rent bigint not null check (listing_rent > 0),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  status text not null default 'payment_pending'
    check (status in (
      'payment_pending',
      'reserved',
      'cancelled',
      'completed',
      'expired',
      'refund_required',
      'refunded'
    )),
  hold_expires_at timestamptz not null,
  currency_code text check (currency_code is null or currency_code ~ '^[A-Z]{3}$'),
  yindzo_amount bigint check (yindzo_amount is null or yindzo_amount >= 0),
  advertiser_amount bigint check (advertiser_amount is null or advertiser_amount >= 0),
  replacement_credits_remaining smallint not null default 0
    check (replacement_credits_remaining between 0 and 2),
  check (status not in ('payment_pending', 'reserved') or listing_id is not null),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  closed_at timestamptz
);

create unique index listing_reservations_one_active_per_listing_idx
  on public.listing_reservations (listing_id)
  where status in ('payment_pending', 'reserved');

create index listing_reservations_requester_created_at_idx
  on public.listing_reservations (requester_id, created_at desc);

alter table public.listing_reservations enable row level security;
revoke all on public.listing_reservations from anon, authenticated;
grant select (
  id,
  listing_id,
  requester_id,
  owner_id,
  listing_title,
  listing_rent,
  country_code,
  status,
  hold_expires_at,
  currency_code,
  yindzo_amount,
  advertiser_amount,
  replacement_credits_remaining,
  created_at,
  paid_at,
  closed_at
) on public.listing_reservations to authenticated;

create policy "Reservation participants can read their reservations"
  on public.listing_reservations
  for select
  to authenticated
  using (requester_id = (select auth.uid()) or owner_id = (select auth.uid()));

create or replace function public.prevent_deleting_reserved_listing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
      from public.listing_reservations
      where listing_id = old.id
        and status in ('payment_pending', 'reserved')
  ) then
    raise exception 'A listing with an active reservation cannot be deleted.';
  end if;

  return old;
end;
$$;

create trigger prevent_deleting_reserved_listing_before_delete
  before delete on public.listings
  for each row
  execute function public.prevent_deleting_reserved_listing();

create or replace function public.start_listing_reservation(p_listing_id uuid)
returns table (reservation_id uuid, hold_expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  listing_owner_id uuid;
  listing_status text;
  listing_availability text;
  listing_title_snapshot text;
  listing_rent_snapshot bigint;
  listing_country_snapshot text;
  current_reservation_status text;
  current_reservation_expiry timestamptz;
  new_reservation public.listing_reservations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to reserve a listing.';
  end if;

  select listings.user_id, listings.status, listings.availability_status,
         listings.reservation_status, listings.reservation_hold_expires_at,
         listings.title, listings.rent, listings.country_code
    into listing_owner_id, listing_status, listing_availability,
         current_reservation_status, current_reservation_expiry,
         listing_title_snapshot, listing_rent_snapshot, listing_country_snapshot
    from public.listings
    where listings.id = p_listing_id
    for update;

  if not found or listing_status <> 'published' then
    raise exception 'This listing is no longer available.';
  end if;
  if listing_owner_id = auth.uid() then
    raise exception 'You cannot reserve your own listing.';
  end if;
  if listing_availability <> 'available' then
    raise exception 'The advertiser has not confirmed that this listing is available.';
  end if;
  if not exists (
    select 1
      from public.listing_interests as interest
      where interest.listing_id = p_listing_id
        and interest.requester_id = auth.uid()
        and interest.status = 'available'
  ) then
    raise exception 'The advertiser must confirm your interest request before reservation.';
  end if;

  if current_reservation_status = 'reserved' then
    raise exception 'This listing has already been reserved.';
  end if;

  if current_reservation_status = 'payment_pending' then
    if current_reservation_expiry > now() then
      raise exception 'Another payment attempt is already in progress for this listing.';
    end if;

    update public.listing_reservations
      set status = 'expired', closed_at = now()
      where listing_id = p_listing_id
        and status = 'payment_pending';

    update public.listings
      set reservation_status = 'available',
          reservation_hold_expires_at = null
      where id = p_listing_id;
  end if;

  insert into public.listing_reservations (
    listing_id,
    requester_id,
    owner_id,
    listing_title,
    listing_rent,
    country_code,
    hold_expires_at
  )
  values (
    p_listing_id,
    auth.uid(),
    listing_owner_id,
    listing_title_snapshot,
    listing_rent_snapshot,
    listing_country_snapshot,
    now() + interval '15 minutes'
  )
  returning * into new_reservation;

  update public.listings
    set reservation_status = 'payment_pending',
        reservation_hold_expires_at = new_reservation.hold_expires_at
    where id = p_listing_id;

  return query
    select new_reservation.id, new_reservation.hold_expires_at;
end;
$$;

revoke all on function public.start_listing_reservation(uuid) from public, anon;
grant execute on function public.start_listing_reservation(uuid) to authenticated;

create or replace function public.confirm_listing_reservation_payment(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  reservation_listing_id uuid;
  reservation_expiry timestamptz;
  reservation_current_status text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Only a verified payment service can confirm a reservation.';
  end if;

  select listing_id
    into reservation_listing_id
    from public.listing_reservations
    where id = p_reservation_id;
  if reservation_listing_id is null then
    return false;
  end if;

  perform 1
    from public.listings
    where id = reservation_listing_id
    for update;

  select hold_expires_at, status
    into reservation_expiry, reservation_current_status
    from public.listing_reservations
    where id = p_reservation_id
      and listing_id = reservation_listing_id
    for update;
  if not found then
    return false;
  end if;

  if reservation_current_status = 'reserved' then
    return true;
  end if;

  if reservation_current_status = 'expired' then
    update public.listing_reservations
      set status = 'refund_required'
      where id = p_reservation_id;
    return false;
  end if;

  if reservation_current_status <> 'payment_pending' then
    return false;
  end if;

  if reservation_expiry <= now() then
    update public.listing_reservations
      set status = 'refund_required', closed_at = now()
      where id = p_reservation_id;
    update public.listings
      set reservation_status = 'available',
          reservation_hold_expires_at = null
      where id = reservation_listing_id
        and reservation_status = 'payment_pending'
        and reservation_hold_expires_at = reservation_expiry;
    return false;
  end if;

  update public.listing_reservations
    set status = 'reserved', paid_at = now()
    where id = p_reservation_id
      and status = 'payment_pending';
  update public.listings
    set reservation_status = 'reserved',
        reservation_hold_expires_at = null
    where id = reservation_listing_id;

  return true;
end;
$$;

revoke all on function public.confirm_listing_reservation_payment(uuid) from public, anon, authenticated;
grant execute on function public.confirm_listing_reservation_payment(uuid) to service_role;

create or replace function public.mark_listing_reservation_refunded(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Only the payment service can record a refund.';
  end if;

  update public.listing_reservations
    set status = 'refunded'
    where id = p_reservation_id
      and status = 'refund_required';
  if not found and not exists (
    select 1
      from public.listing_reservations
      where id = p_reservation_id
        and status = 'refunded'
  ) then
    raise exception 'This reservation is not awaiting a refund.';
  end if;
end;
$$;

revoke all on function public.mark_listing_reservation_refunded(uuid) from public, anon, authenticated;
grant execute on function public.mark_listing_reservation_refunded(uuid) to service_role;

create or replace function public.cancel_listing_reservation(p_reservation_id uuid)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  reservation_listing_id uuid;
  awarded_credits smallint;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to cancel a reservation.';
  end if;

  select listing_id
    into reservation_listing_id
    from public.listing_reservations
    where id = p_reservation_id;
  if reservation_listing_id is null then
    raise exception 'This reservation does not exist.';
  end if;

  perform 1
    from public.listings
    where id = reservation_listing_id
    for update;

  update public.listing_reservations
    set status = 'cancelled',
        replacement_credits_remaining = 2,
        closed_at = now()
    where id = p_reservation_id
      and requester_id = auth.uid()
      and status = 'reserved'
    returning replacement_credits_remaining into awarded_credits;

  if awarded_credits is null then
    raise exception 'Only the renter can cancel a paid reservation.';
  end if;

  update public.listings
    set reservation_status = 'available',
        reservation_hold_expires_at = null
    where id = reservation_listing_id
      and reservation_status = 'reserved';

  return awarded_credits;
end;
$$;

revoke all on function public.cancel_listing_reservation(uuid) from public, anon;
grant execute on function public.cancel_listing_reservation(uuid) to authenticated;

create or replace function public.complete_listing_reservation(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reservation_listing_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to complete a reservation.';
  end if;

  select listing_id
    into reservation_listing_id
    from public.listing_reservations
    where id = p_reservation_id;
  if reservation_listing_id is null then
    raise exception 'This reservation does not exist.';
  end if;

  perform 1
    from public.listings
    where id = reservation_listing_id
      and user_id = auth.uid()
    for update;

  if not found then
    raise exception 'Only the advertiser can complete this reservation.';
  end if;

  update public.listing_reservations
    set status = 'completed', closed_at = now()
    where id = p_reservation_id
      and owner_id = auth.uid()
      and status = 'reserved';
  if not found then
    raise exception 'This reservation is no longer active.';
  end if;

  update public.listings
    set status = 'rented',
        reservation_status = 'available',
        reservation_hold_expires_at = null
    where id = reservation_listing_id;
end;
$$;

revoke all on function public.complete_listing_reservation(uuid) from public, anon;
grant execute on function public.complete_listing_reservation(uuid) to authenticated;
