-- Only marketing page buckets are accepted, never customer project or account identifiers.
-- Historic rows are not changed. The restrictive policy also caps other permissive INSERT policies.
create policy "Pageviews limited to public route buckets"
on public.site_pageviews as restrictive for insert to anon, authenticated
with check (
  path in ('/','/kalkulator','/inspiracija','/izvodaci','/o-nama','/pretplata','/ai',
           '/izvodac/profil','/pilot/osijek-kupaonica','/pilot/osijek-kupaonica/budzet','/pilot/osijek-kupaonica/usporedba')
);
