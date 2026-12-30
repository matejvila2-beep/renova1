import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { PGlite } = require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db = new PGlite();
const sql = (s) => db.exec(s);
const own = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
const session = '00000000-0000-0000-0000-000000000003';
await sql(`
create role anon; create role authenticated; create role service_role bypassrls;
create table public.contractor_profiles(
 user_id uuid primary key, company_name text not null, description text, services text[] default '{}',
 service_areas text[] default '{}', website text, verified_at timestamptz, created_at timestamptz default now(),
 logo_path text, portfolio_paths text[] default '{}');
alter table public.contractor_profiles enable row level security;
create policy public_read on public.contractor_profiles for select using(true);
create policy owner_insert on public.contractor_profiles for insert to authenticated with check(user_id=current_setting('app.actor')::uuid);
create policy owner_update on public.contractor_profiles for update to authenticated using(user_id=current_setting('app.actor')::uuid) with check(user_id=current_setting('app.actor')::uuid);
grant select on public.contractor_profiles to anon,authenticated;
grant insert,update on public.contractor_profiles to authenticated;
grant all on public.contractor_profiles to service_role;
create table public.site_pageviews (id bigint generated always as identity primary key,session_id uuid not null,path text not null,referrer_host text,device_type text default 'unknown',created_at timestamptz default now());
alter table public.site_pageviews enable row level security;
grant insert on public.site_pageviews to anon,authenticated;
grant usage,select on sequence public.site_pageviews_id_seq to anon,authenticated;
grant all on public.site_pageviews to service_role;
create policy permissible on public.site_pageviews for insert to anon,authenticated with check(session_id is not null);
create policy routes on public.site_pageviews as restrictive for insert to anon,authenticated with check(path in ('/','/kalkulator'));
`);
await sql(`insert into public.site_pageviews(session_id,path) values ('${session}','/kalkulator');`);
await sql(await fs.readFile(new URL('../../supabase/migrations/20261230024142_restrict_contractor_verification_and_analytics_writes.sql', import.meta.url), 'utf8'));
await sql(`select set_config('app.actor','${own}',false); set role authenticated;`);
const accepted=[];
const rejected=[];
async function allow(name, statement) {await sql(statement);accepted.push(name);}
async function deny(name, statement) {await assert.rejects(sql(statement));rejected.push(name);}
await deny('self-verify on insert',`insert into public.contractor_profiles(user_id,company_name,verified_at) values ('${own}','Synthetic',now())`);
await deny('fake creation time',`insert into public.contractor_profiles(user_id,company_name,created_at) values ('${own}','Synthetic',now())`);
await allow('legitimate contractor insert',`insert into public.contractor_profiles(user_id,company_name,description,services,service_areas,website,logo_path,portfolio_paths) values ('${own}','Synthetic',null,array['Tile'],array['City'],null,null,array[]::text[])`);
await allow('legitimate contractor upsert',`insert into public.contractor_profiles(user_id,company_name,description) values ('${own}','Synthetic changed',null) on conflict (user_id) do update set user_id=excluded.user_id, company_name=excluded.company_name,description=excluded.description`);
await deny('self-verify on update',`update public.contractor_profiles set verified_at=now() where user_id='${own}'`);
await deny('cross owner insert',`insert into public.contractor_profiles(user_id,company_name) values ('${other}','Synthetic')`);
await deny('move ownership',`update public.contractor_profiles set user_id='${other}' where user_id='${own}'`);
await sql('reset role; set role anon;');
await deny('anonymous analytics disabled',`insert into public.site_pageviews(session_id,path,referrer_host,device_type) values ('${session}','/kalkulator',null,'mobile')`);
await deny('fake pageview timestamp',`insert into public.site_pageviews(session_id,path,created_at) values ('${session}','/', '2000-01-01')`);
await deny('fake pageview ID',`insert into public.site_pageviews(id,session_id,path) overriding system value values (100,'${session}','/')`);
await deny('private route bucket',`insert into public.site_pageviews(session_id,path) values ('${session}','/admin')`);
await sql('reset role; set role authenticated;');
await deny('authenticated analytics disabled',`insert into public.site_pageviews(session_id,path) values ('${session}','/')`);
await sql('reset role; set role service_role;');
await allow('privileged verification remains possible',`update public.contractor_profiles set verified_at=now() where user_id='${own}'`);
await sql('reset role;');
const {rows}=await db.query('select verified_at is not null as verified from public.contractor_profiles');
assert.ok(rows[0].verified);
assert.equal((await db.query('select count(*)::int as n from public.site_pageviews')).rows[0].n,1,'Retain historic analytics records');
console.log(JSON.stringify({accepted,rejected},null,2));
await db.close();
