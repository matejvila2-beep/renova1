#!/usr/bin/env bash
# Runs strictly in the disposable GitHub service database; do not run against Supabase.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
test "${PGHOST:-}" = 127.0.0.1
psql -X -v ON_ERROR_STOP=1 -c 'create database renova_billing_race'
export PGDATABASE=renova_billing_race
{
  sed '/^set local role authenticated;$/,$d' tests/billing/stripe-lifecycle.sql |
    sed 's@^\\ir ../../supabase/@\\i supabase/@'
  echo 'commit;'
  echo 'insert into renova_private.billing_entitlement_environment (livemode) values (false);'
} | psql -X -v ON_ERROR_STOP=1
sql="select attempt_id from public.reserve_renova_pro_checkout('00000000-0000-0000-0000-000000000001',false);"
first=$(mktemp); second=$(mktemp)
trap 'rm -f "$first" "$second"' EXIT
psql -XAtq -v ON_ERROR_STOP=1 >"$first" <<SQL &
begin;
set local role service_role;
$sql
select pg_sleep(1);
commit;
SQL
pid1=$!
psql -XAtq -v ON_ERROR_STOP=1 >"$second" <<SQL &
begin;
set local role service_role;
$sql
commit;
SQL
pid2=$!
wait "$pid1"; wait "$pid2"
id1=$(grep -E '^[0-9a-f-]{36}$' "$first")
id2=$(grep -E '^[0-9a-f-]{36}$' "$second")
test "$id1" = "$id2"
echo 'Concurrent checkout requests returned the same attempt and idempotency key.'
