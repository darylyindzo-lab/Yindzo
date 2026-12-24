update public.listings
set country_code = 'CG'
where country_code = 'CI'
  and (
    neighborhood ilike '%pointe-noire%'
    or neighborhood ilike '%pointe noire%'
    or title ilike '%pointe-noire%'
    or title ilike '%pointe noire%'
  );
