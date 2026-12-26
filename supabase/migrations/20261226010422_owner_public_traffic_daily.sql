-- Read-only public daily totals. Keep the public path list aligned with get_owner_public_traffic_totals.
create or replace function public.get_owner_public_traffic_daily()
returns table(day date, pageviews bigint, sessions bigint)
language plpgsql stable security invoker
set search_path = ''
as $daily$
declare
  v_now timestamptz := statement_timestamp();
  v_today date := (v_now at time zone 'Europe/Zagreb')::date;
begin
  if private.current_profile_role() is distinct from 'admin'::public.user_role then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query
    with totals as (
      select (v.created_at at time zone 'Europe/Zagreb')::date as local_day,
             count(*) as views, count(distinct v.session_id) as distinct_sessions
      from public.site_pageviews v
      where v.created_at >= ((v_today - 13)::timestamp at time zone 'Europe/Zagreb')
        and v.created_at < v_now
        and v.path in (
        '/', '/inspiracija', '/kalkulator', '/izvodaci', '/izvodac/profil',
        '/o-nama', '/pretplata', '/ai', '/pilot/osijek-kupaonica',
        '/pilot/osijek-kupaonica/budzet', '/pilot/osijek-kupaonica/usporedba'
        )
      group by 1
    )
    select v_today - 13 + n.value, coalesce(t.views, 0), coalesce(t.distinct_sessions, 0)
    from pg_catalog.generate_series(0,13) as n(value)
    left join totals t on t.local_day = v_today - 13 + n.value
    order by 1;
end;
$daily$;
revoke all on function public.get_owner_public_traffic_daily() from public, anon, authenticated;
grant execute on function public.get_owner_public_traffic_daily() to authenticated;
