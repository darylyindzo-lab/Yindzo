alter table public.listings
  add column if not exists owner_name text not null default 'Annonceur',
  add column if not exists availability_status text not null default 'unconfirmed';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'listings_availability_status_check'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_availability_status_check
      check (availability_status in ('unconfirmed', 'available', 'unavailable'));
  end if;
end
$$;

grant select (owner_name, availability_status) on public.listings to anon, authenticated;

create or replace function public.set_listing_owner_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner_name := coalesce(
    nullif(btrim(auth.jwt() -> 'user_metadata' ->> 'first_name'), ''),
    'Annonceur'
  );
  return new;
end;
$$;

create trigger set_listing_owner_name_before_insert
  before insert on public.listings
  for each row
  execute function public.set_listing_owner_name();

create table public.listing_interests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  requester_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  requester_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'available', 'unavailable')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (listing_id, requester_id)
);

create index listing_interests_owner_created_at_idx
  on public.listing_interests (owner_id, created_at desc);
create index listing_interests_requester_created_at_idx
  on public.listing_interests (requester_id, created_at desc);

alter table public.listing_interests enable row level security;

revoke all on public.listing_interests from anon, authenticated;
grant select (id, listing_id, requester_id, owner_id, requester_name, status, created_at, responded_at)
  on public.listing_interests to authenticated;
grant insert (listing_id) on public.listing_interests to authenticated;

create policy "Participants can read their listing interest requests"
  on public.listing_interests
  for select
  to authenticated
  using (requester_id = (select auth.uid()) or owner_id = (select auth.uid()));

create policy "Signed-in users can request listing availability"
  on public.listing_interests
  for insert
  to authenticated
  with check (
    requester_id = (select auth.uid())
    and owner_id <> (select auth.uid())
    and exists (
      select 1
      from public.listings
      where listings.id = listing_interests.listing_id
        and listings.user_id = listing_interests.owner_id
        and listings.status = 'published'
    )
  );

create or replace function public.set_listing_interest_details()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to request listing availability.';
  end if;

  new.requester_id := auth.uid();
  new.requester_name := coalesce(
    nullif(btrim(auth.jwt() -> 'user_metadata' ->> 'first_name'), ''),
    'Un utilisateur'
  );

  select listings.user_id
    into new.owner_id
    from public.listings
    where listings.id = new.listing_id
      and listings.status = 'published';

  if new.owner_id is null then
    raise exception 'This listing is not available for interest requests.';
  end if;

  if new.owner_id = auth.uid() then
    raise exception 'You cannot request availability for your own listing.';
  end if;

  return new;
end;
$$;

create trigger set_listing_interest_details_before_insert
  before insert on public.listing_interests
  for each row
  execute function public.set_listing_interest_details();

create or replace function public.respond_to_listing_interest(
  p_request_id uuid,
  p_available boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_listing_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to respond to listing interest requests.';
  end if;

  update public.listing_interests
    set status = case when p_available then 'available' else 'unavailable' end,
        responded_at = now()
    where id = p_request_id
      and owner_id = auth.uid()
      and status = 'pending'
    returning listing_id into request_listing_id;

  if request_listing_id is null then
    raise exception 'This request was already answered or does not belong to you.';
  end if;

  update public.listings
    set availability_status = case when p_available then 'available' else 'unavailable' end
    where id = request_listing_id
      and user_id = auth.uid();

  if not found then
    raise exception 'The listing could not be updated.';
  end if;
end;
$$;

revoke all on function public.respond_to_listing_interest(uuid, boolean) from public, anon;
grant execute on function public.respond_to_listing_interest(uuid, boolean) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'listing_interests'
    ) then
      alter publication supabase_realtime add table public.listing_interests;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'listings'
    ) then
      alter publication supabase_realtime add table public.listings;
    end if;
  end if;
end
$$;
