-- Sandbox only. Requires client-active-inquiry-limit.sql and its private grants.
create or replace function public.has_client_premium_preview()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from renova_private.client_premium_preview_grants g
  join public.profiles p on p.id=g.client_id
  where g.client_id=(select auth.uid()) and p.role::text='client' and g.expires_at>now()
 )
$$;
revoke all on function public.has_client_premium_preview() from public, anon;
grant execute on function public.has_client_premium_preview() to authenticated;
