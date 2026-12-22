alter table public.listings
  add column if not exists image_urls text[] not null default '{}';

update public.listings
set image_urls = array[image_url]
where cardinality(image_urls) = 0
  and image_url is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'listings_image_urls_limit_check'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_image_urls_limit_check
      check (cardinality(image_urls) <= 12);
  end if;
end
$$;

grant select (image_urls) on public.listings to anon, authenticated;
grant insert (image_urls) on public.listings to authenticated;
