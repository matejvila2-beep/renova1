-- Privacy-conscious first-party pageview analytics for the RENOVA admin dashboard.
begin;

create table if not exists public.site_pageviews (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  path text not null check (length(path) between 1 and 200 and left(path, 1) = '/' and position('?' in path) = 0),
  referrer_host text,
  device_type text not null default 'unknown' check (device_type in ('mobile','tablet','desktop','unknown')),
  created_at timestamptz not null default now()
);

create index if not exists site_pageviews_created_at_idx on public.site_pageviews (created_at desc);
create index if not exists site_pageviews_session_created_idx on public.site_pageviews (session_id, created_at desc);
create index if not exists site_pageviews_path_created_idx on public.site_pageviews (path, created_at desc);

alter table public.site_pageviews enable row level security;
revoke all on public.site_pageviews from public, anon, authenticated;
grant insert on public.site_pageviews to anon, authenticated;
grant usage, select on sequence public.site_pageviews_id_seq to anon, authenticated;

drop policy if exists "Public can record anonymous pageviews" on public.site_pageviews;
create policy "Public can record anonymous pageviews"
on public.site_pageviews for insert to anon, authenticated
with check (
  session_id is not null
  and length(path) between 1 and 200
  and left(path, 1) = '/'
  and position('?' in path) = 0
  and device_type in ('mobile','tablet','desktop','unknown')
  and (referrer_host is null or length(referrer_host) <= 255)
);

create or replace function public.get_admin_site_analytics(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 90));
  v_since timestamptz;
  v_result jsonb;
begin
  if private.current_profile_role() is distinct from 'admin'::public.user_role then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  v_since := now() - make_interval(days => v_days);

  select jsonb_build_object(
    'days', v_days,
    'pageviews', (select count(*) from public.site_pageviews where created_at >= v_since),
    'visitors', (select count(distinct session_id) from public.site_pageviews where created_at >= v_since),
    'today_pageviews', (select count(*) from public.site_pageviews where created_at >= date_trunc('day', now())),
    'today_visitors', (select count(distinct session_id) from public.site_pageviews where created_at >= date_trunc('day', now())),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'pageviews', d.pageviews, 'visitors', d.visitors) order by d.day)
      from (
        select created_at::date as day, count(*) as pageviews, count(distinct session_id) as visitors
        from public.site_pageviews
        where created_at >= v_since
        group by created_at::date
      ) d
    ), '[]'::jsonb),
    'top_pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', p.path, 'views', p.views) order by p.views desc)
      from (
        select path, count(*) as views from public.site_pageviews
        where created_at >= v_since group by path order by count(*) desc limit 10
      ) p
    ), '[]'::jsonb),
    'top_referrers', coalesce((
      select jsonb_agg(jsonb_build_object('host', r.host, 'visits', r.visits) order by r.visits desc)
      from (
        select referrer_host as host, count(*) as visits from public.site_pageviews
        where created_at >= v_since and referrer_host is not null and referrer_host <> ''
        group by referrer_host order by count(*) desc limit 10
      ) r
    ), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object('device', d.device_type, 'views', d.views) order by d.views desc)
      from (
        select device_type, count(*) as views from public.site_pageviews
        where created_at >= v_since group by device_type order by count(*) desc
      ) d
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_admin_site_analytics(integer) from public, anon;
grant execute on function public.get_admin_site_analytics(integer) to authenticated;

commit;