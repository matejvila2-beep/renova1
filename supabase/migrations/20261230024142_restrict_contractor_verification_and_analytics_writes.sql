-- Make verification and server-generated timestamps writeable only by privileged workflows.
-- Existing row visibility and owner-only RLS are unchanged.
begin;

revoke insert, update on public.contractor_profiles from public, anon, authenticated;
grant insert (user_id, company_name, description, services, service_areas, website, logo_path, portfolio_paths)
  on public.contractor_profiles to authenticated;
-- PostgREST upsert uses user_id in its conflict update. Existing RLS still enforces the same owner.
grant update (user_id, company_name, description, services, service_areas, website, logo_path, portfolio_paths)
  on public.contractor_profiles to authenticated;

-- Analytics collection remains disabled pending legal review, consent,
-- retention and controlled server-side ingestion. Preserve old records and
-- owner aggregate functions. Remove both table- and column-level inserts.
revoke insert on public.site_pageviews from public, anon, authenticated;
revoke insert (session_id, path, referrer_host, device_type, created_at, id)
  on public.site_pageviews from public, anon, authenticated;

commit;
