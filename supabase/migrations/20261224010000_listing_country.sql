alter table public.listings
  add column if not exists country_code text not null default 'CI';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'listings_country_code_format_check'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_country_code_format_check
      check (country_code ~ '^[A-Z]{2}$');
  end if;
end
$$;

grant select (country_code) on public.listings to anon, authenticated;
grant insert (country_code) on public.listings to authenticated;
