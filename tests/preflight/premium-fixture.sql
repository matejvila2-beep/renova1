-- Only for disposable PostgREST tests. Simulates the result of the private
-- entitlement RPC, without payment or any client-writable grant.
create table public.test_premium_clients(client_id uuid primary key references public.profiles(id), expires_at timestamptz not null);
alter table public.test_premium_clients enable row level security;
revoke all on public.test_premium_clients from public,anon,authenticated;
grant all on public.test_premium_clients to service_role;
create function public.has_client_premium() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.test_premium_clients where client_id=auth.uid() and expires_at>now())
$$;
revoke all on function public.has_client_premium() from public,anon;
grant execute on function public.has_client_premium() to authenticated;
notify pgrst,'reload schema';
