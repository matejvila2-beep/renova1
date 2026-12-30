import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
const require=createRequire(import.meta.url),{PGlite}=require(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const sql=path=>readFile(new URL("../../"+path,import.meta.url),"utf8");
const actor=async(id,role="authenticated")=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id??""]);await db.exec("set role "+role);};
const id=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const client=id(1),contractorA=id(2),contractorB=id(3),other=id(4),owner=id(5),project=id(6),session=id(7);
try{
 await db.exec(`
 create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create schema storage;
 grant usage on schema auth,storage to anon,authenticated,service_role;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create function storage.foldername(name text) returns text[] language sql immutable as $$select string_to_array(name,'/')$$;
 `);
 // Use repository metadata fixtures, not a reconstruction of application tables.
 for(const path of ["tests/free-project/schema.sql","tests/free-project/actions-schema.sql","supabase/migrations/20261225180000_site_pageview_analytics.sql","supabase/migrations/20261225181000_harden_site_analytics_rpc.sql","supabase/migrations/20261226004937_restrict_pageview_routes.sql","supabase/migrations/20261226005443_owner_public_traffic_totals.sql","supabase/migrations/20261226010422_owner_public_traffic_daily.sql"])await db.exec(await sql(path));
 // Three relations are not in the pinned marketplace fixture. Create
 // metadata-only test tables for the privilege migration; all other rows
 // and relationships come from the actual pinned repository schema.
 for(const t of ["contractor_interests","price_source_checks","price_sources"])await db.exec("create table public."+t+"(id int primary key); alter table public."+t+" enable row level security;");
 const maintenanceTables=["contractor_interests","contractor_reviews","external_quotes","market_quote_contributions","price_source_checks","price_sources","project_expenses","project_tasks"];
 for(const t of maintenanceTables)await db.exec("grant truncate, trigger, references on public."+t+" to anon,authenticated,service_role;");
 const fksBefore=(await db.query("select count(*)::int as n from pg_constraint where contype='f'")).rows[0].n;
 for(const [person,role] of [[client,"client"],[contractorA,"contractor"],[contractorB,"contractor"],[other,"client"],[owner,"client"]])await db.query("insert into auth.users(id,raw_user_meta_data) values($1,$2)",[person,JSON.stringify({role,city:"Osijek",full_name:"Synthetic User",company_name:"Synthetic Company",services:["Keramika"],service_areas:["Osijek"]})]);
 await db.query("update public.profiles set role='admin' where id=$1",[owner]);
 await db.query("insert into public.site_pageviews(session_id,path) values($1,'/')",[session]);
 await actor(client);
 await db.query("insert into public.projects(id,client_id,title,property_type,city,area_m2,status) values($1,$2,'Synthetic','Kupaonica','Osijek',5,'open')",[project,client]);
 await db.exec("reset role");
 for(const worker of [contractorA,contractorB])await db.query("insert into public.project_members(project_id,user_id,member_role) values($1,$2,'contractor')",[project,worker]);
 await db.query("insert into public.project_messages(project_id,sender_id,body) values($1,$2,'legacy')",[project,client]);
 await db.query("insert into public.external_quotes(project_id,client_id,file_path,file_name,mime_type,total_eur) values($1,$2,$3,'old.pdf','application/pdf',150)",[project,client,client+"/"+project+"/old.pdf"]);
 for(const m of ["20261230024142_restrict_contractor_verification_and_analytics_writes.sql","20261230025417_private_project_conversations.sql","20261230025500_external_quote_path_ownership.sql","20261230025600_restrict_public_maintenance_privileges.sql"])await db.exec(await sql("supabase/migrations/"+m));
 assert.equal((await db.query("select count(*)::int as n from pg_constraint where contype='f'")).rows[0].n,fksBefore+1,"Conversation recipient FK only; existing FKs survive removal of browser REFERENCES privilege");
 await actor(client);
 await db.query("insert into public.project_tasks(project_id,phase,title) values($1,'Ostalo','Synthetic task')",[project]);
 await db.query("update public.project_tasks set is_completed=true where project_id=$1",[project]);
 await assert.rejects(db.exec("truncate public.project_tasks"),e=>e.code==="42501","Maintenance grant denied even on owned project table");
 await actor(contractorA);
 await db.query("update public.contractor_profiles set description='Synthetic update' where user_id=$1",[contractorA]);
 await db.query("insert into public.contractor_profiles(user_id,company_name,services,service_areas) values($1,'Updated company',array['Keramika'],array['Osijek']) on conflict(user_id) do update set user_id=excluded.user_id,company_name=excluded.company_name,services=excluded.services,service_areas=excluded.service_areas",[contractorA]);
 await assert.rejects(db.query("update public.contractor_profiles set verified_at=now() where user_id=$1",[contractorA]),e=>e.code==="42501");
 await assert.rejects(db.query("update public.profiles set role='admin' where id=$1",[contractorA]),e=>e.code==="42501");
 await db.query("insert into public.project_messages(project_id,sender_id,recipient_id,body) values($1,$2,$3,'private A')",[project,contractorA,client]);
 await actor(contractorB);
 assert.deepEqual((await db.query("select body from public.project_messages")).rows,[]);
 await db.query("insert into public.project_messages(project_id,sender_id,recipient_id,body) values($1,$2,$3,'private B')",[project,contractorB,client]);
 await actor(client);
 assert.deepEqual((await db.query("select body from public.project_messages order by body")).rows,[{body:"private A"},{body:"private B"}]);
 await db.query("insert into public.external_quotes(project_id,client_id,file_path,file_name,mime_type,total_eur) values($1,$2,$3,'new.pdf','application/pdf',170)",[project,client,client+"/"+project+"/new.pdf"]);
 await assert.rejects(db.query("insert into public.external_quotes(project_id,client_id,file_path,file_name,mime_type,total_eur) values($1,$2,$3,'new.pdf','application/pdf',170)",[project,client,other+"/"+project+"/bad.pdf"]),e=>e.code==="23514");
 await assert.rejects(db.query("insert into public.site_pageviews(session_id,path) values($1,'/')",[session]),e=>e.code==="42501");
 await assert.rejects(db.query("select public.get_owner_public_traffic_totals()"),e=>e.code==="42501");
 await actor(null,"anon");await assert.rejects(db.query("insert into public.site_pageviews(session_id,path) values($1,'/')",[session]),e=>e.code==="42501");
 await actor(owner);assert.deepEqual((await db.query("select body from public.project_messages")).rows,[]);
 const totals=(await db.query("select public.get_owner_public_traffic_totals() as t")).rows[0].t;assert.equal(totals.recent_views,1);
 const daily=(await db.query("select count(*)::int as n from public.get_owner_public_traffic_daily()")).rows[0].n;assert.equal(daily,14);
 await db.exec("reset role");assert.equal((await db.query("select count(*)::int as n from public.project_messages where recipient_id is null")).rows[0].n,1);
 console.log("PASS repository schema compatibility: legal profile upsert, protected fields, pair-isolated chat, owner-only historical analytics, quote path ownership, retained legacy row, normal task CRUD and existing FKs after maintenance revocation.");
}catch(error){console.error(error.code??"",error.message??error);process.exitCode=1;}finally{await db.close();}
