alter table public.listings
  add column if not exists owner_avatar_path text;

grant select (owner_avatar_path) on public.listings to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can upload their profile photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
  );

create policy "Users can delete their profile photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.set_listing_owner_name()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  profile_avatar_path text;
begin
  new.owner_name := coalesce(
    nullif(btrim(auth.jwt() -> 'user_metadata' ->> 'first_name'), ''),
    'Annonceur'
  );

  profile_avatar_path := nullif(auth.jwt() -> 'user_metadata' ->> 'avatar_path', '');
  if profile_avatar_path is not null
    and profile_avatar_path ~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]+$')
    and position('..' in profile_avatar_path) = 0 then
    new.owner_avatar_path := profile_avatar_path;
  else
    new.owner_avatar_path := null;
  end if;

  return new;
end;
$$;

create or replace function public.sync_my_listing_avatar()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_avatar_path text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to sync your profile photo.';
  end if;

  profile_avatar_path := nullif(auth.jwt() -> 'user_metadata' ->> 'avatar_path', '');
  if profile_avatar_path is not null
    and (
      profile_avatar_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]+$')
      or position('..' in profile_avatar_path) > 0
    ) then
    raise exception 'The profile photo path is invalid.';
  end if;

  update public.listings
    set owner_avatar_path = profile_avatar_path
    where user_id = auth.uid()
      and owner_avatar_path is distinct from profile_avatar_path;
end;
$$;

revoke all on function public.sync_my_listing_avatar() from public, anon;
grant execute on function public.sync_my_listing_avatar() to authenticated;
