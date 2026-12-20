create table public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) >= 5),
  neighborhood text not null check (char_length(btrim(neighborhood)) > 0),
  property_type text not null check (property_type in ('Maison', 'Appartement', 'Local')),
  bedrooms smallint not null default 0 check (bedrooms >= 0),
  rent bigint not null check (rent > 0),
  description text not null check (char_length(btrim(description)) >= 15),
  image_url text,
  status text not null default 'published' check (status in ('draft', 'published', 'rented')),
  created_at timestamptz not null default now()
);

create index listings_published_created_at_idx
  on public.listings (created_at desc)
  where status = 'published';

alter table public.listings enable row level security;

revoke all on public.listings from anon, authenticated;
grant select (id, title, neighborhood, property_type, bedrooms, rent, description, image_url, status, created_at)
  on public.listings to anon;
grant select (id, user_id, title, neighborhood, property_type, bedrooms, rent, description, image_url, status, created_at)
  on public.listings to authenticated;
grant insert (user_id, title, neighborhood, property_type, bedrooms, rent, description, image_url, status)
  on public.listings to authenticated;
grant update (title, neighborhood, property_type, bedrooms, rent, description, image_url, status)
  on public.listings to authenticated;
grant delete on public.listings to authenticated;

create policy "Anyone can read published listings"
  on public.listings
  for select
  to anon, authenticated
  using (status = 'published' or user_id = (select auth.uid()));

create policy "Authenticated users can create their listings"
  on public.listings
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update their listings"
  on public.listings
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Owners can delete their listings"
  on public.listings
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can view listing images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'listing-images');

create policy "Users can upload their listing images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'listing-images'
    and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners can update their listing images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners can delete their listing images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
