#!/usr/bin/env bash
set -euo pipefail
db=supabase_db_renova-entitlement-isolation
pool=$(mktemp -d)
trap 'rm -rf "$pool"' EXIT
docker exec -i "$db" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/renova-plan-isolation/concurrency-setup.sql
send() {
  local ix="$1"
  docker exec -i "$db" psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1 <<SQL
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000044',true);
insert into public.quotes(project_id,contractor_id,total_eur) values(md5('quota-race-$ix')::uuid,auth.uid(),10);
select pg_sleep(0.7);
commit;
SQL
}
send 3 >"$pool/3.log" 2>&1 & first=$!
send 4 >"$pool/4.log" 2>&1 & second=$!
exit1=0;exit2=0
wait "$first" || exit1=$?
wait "$second" || exit2=$?
if (( (exit1==0)+(exit2==0) != 1 )); then cat "$pool/"*.log; exit 1; fi
if ! grep -q RENOVA_QUOTE_MONTHLY_LIMIT "$pool/"*.log; then cat "$pool/"*.log; exit 1; fi
count=$(docker exec -i "$db" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 -c "select count(*) from public.quotes where contractor_id='00000000-0000-4000-8000-000000000044';")
test "$count" = 3
echo "One of two concurrent requests got the final Free quote slot; exactly three remain."
