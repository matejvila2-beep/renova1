-- No entitlement source in main. Only the verified private account RPC can grant
-- access. Missing integration is Free. Never use a preview grant or JWT metadata.
begin;
create function public.project_premium_access(p_project_id uuid default null)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare entitled boolean;
begin
 if auth.uid() is null or not exists (
   select 1 from public.profiles where id=auth.uid() and role='client'
 ) then return false; end if;
 if p_project_id is not null and not exists (
   select 1 from public.projects where id=p_project_id and client_id=auth.uid()
 ) then return false; end if;
 if to_regprocedure('public.has_client_premium()') is null then return false; end if;
 execute 'select public.has_client_premium()' into entitled;
 return entitled is true;
end $$;
revoke all on function public.project_premium_access(uuid) from public,anon;
grant execute on function public.project_premium_access(uuid) to authenticated;
create function public.compare_project_quotes(p_project_id uuid, first_quote uuid, second_quote uuid)
returns table(lowest_id uuid, difference_eur numeric)
language sql stable security invoker set search_path='' as $$
 select case when a.total_eur<=b.total_eur then a.id else b.id end,
        abs(a.total_eur-b.total_eur)
 from public.quotes a join public.quotes b on b.project_id=a.project_id and a.id<>b.id
 where a.id=first_quote and b.id=second_quote and a.project_id=p_project_id
   and a.status in ('sent','accepted') and b.status in ('sent','accepted')
   and public.project_premium_access(p_project_id)
$$;
revoke all on function public.compare_project_quotes(uuid,uuid,uuid) from public,anon;
grant execute on function public.compare_project_quotes(uuid,uuid,uuid) to authenticated;
commit;
