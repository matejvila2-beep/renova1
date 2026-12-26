-- Owner aggregate only. Legacy telemetry can include private routes; match exact public paths.
create or replace function public.get_owner_public_traffic_totals()
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $totals$
declare
  v_now timestamptz := statement_timestamp();
begin
  if private.current_profile_role() is distinct from 'admin'::public.user_role then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'recent_views', count(*) filter (where v.created_at >= v_now - interval '168 hours'),
      'prior_views', count(*) filter (where v.created_at < v_now - interval '168 hours'),
      'recent_sessions', count(distinct v.session_id) filter (where v.created_at >= v_now - interval '168 hours'),
      'prior_sessions', count(distinct v.session_id) filter (where v.created_at < v_now - interval '168 hours')
    )
    from public.site_pageviews v
    where v.created_at >= v_now - interval '336 hours'
      and v.created_at < v_now
      and v.path in (
        '/', '/inspiracija', '/kalkulator', '/izvodaci', '/izvodac/profil',
        '/o-nama', '/pretplata', '/ai', '/pilot/osijek-kupaonica',
        '/pilot/osijek-kupaonica/budzet', '/pilot/osijek-kupaonica/usporedba'
      )
  );
end;
$totals$;
revoke all on function public.get_owner_public_traffic_totals() from public, anon, authenticated;
grant execute on function public.get_owner_public_traffic_totals() to authenticated;
