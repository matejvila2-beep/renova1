begin;
drop policy if exists "Admins can read site pageviews" on public.site_pageviews;
create policy "Admins can read site pageviews"
on public.site_pageviews for select to authenticated
using (private.current_profile_role() = 'admin'::public.user_role);
grant select on public.site_pageviews to authenticated;
create or replace function public.get_admin_site_analytics(p_days integer default 30)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
 v_days integer := greatest(1,least(coalesce(p_days,30),90));
 v_since timestamptz;
 v_result jsonb;
begin
 if private.current_profile_role() is distinct from 'admin'::public.user_role then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 v_since := now()-make_interval(days=>v_days);
 select jsonb_build_object(
  'days',v_days,
  'pageviews',(select count(*) from public.site_pageviews where created_at>=v_since),
  'visitors',(select count(distinct session_id) from public.site_pageviews where created_at>=v_since),
  'today_pageviews',(select count(*) from public.site_pageviews where created_at>=date_trunc('day',now())),
  'today_visitors',(select count(distinct session_id) from public.site_pageviews where created_at>=date_trunc('day',now())),
  'daily',coalesce((select jsonb_agg(jsonb_build_object('day',d.visit_day,'pageviews',d.pageviews,'visitors',d.visitors) order by d.visit_day) from (select created_at::date as visit_day,count(*) as pageviews,count(distinct session_id) as visitors from public.site_pageviews where created_at>=v_since group by created_at::date) d),'[]'::jsonb),
  'top_pages',coalesce((select jsonb_agg(jsonb_build_object('path',p.path,'views',p.views) order by p.views desc) from (select path,count(*) as views from public.site_pageviews where created_at>=v_since group by path order by count(*) desc limit 10) p),'[]'::jsonb),
  'top_referrers',coalesce((select jsonb_agg(jsonb_build_object('host',r.host,'visits',r.visits) order by r.visits desc) from (select referrer_host as host,count(*) as visits from public.site_pageviews where created_at>=v_since and referrer_host is not null and referrer_host<>'' group by referrer_host order by count(*) desc limit 10) r),'[]'::jsonb),
  'devices',coalesce((select jsonb_agg(jsonb_build_object('device',d.device_type,'views',d.views) order by d.views desc) from (select device_type,count(*) as views from public.site_pageviews where created_at>=v_since group by device_type order by count(*) desc) d),'[]'::jsonb)
 ) into v_result;
 return v_result;
end;
$$;
revoke all on function public.get_admin_site_analytics(integer) from public,anon;
grant execute on function public.get_admin_site_analytics(integer) to authenticated;
commit;