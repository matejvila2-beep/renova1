import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
const require=createRequire(import.meta.url),{PGlite}=require(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const tables=["contractor_interests","contractor_reviews","external_quotes","market_quote_contributions","price_source_checks","price_sources","project_expenses","project_tasks"];
try{
 await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
 for(const t of tables)await db.exec(`create table public.${t}(id int primary key); alter table public.${t} enable row level security; grant select,insert,update,delete,truncate,trigger,references on public.${t} to anon,authenticated,service_role;`);
 const before=await db.query("select table_name,grantee,privilege_type from information_schema.role_table_grants where grantee in ('anon','authenticated','service_role') order by 1,2,3");
 await db.exec(await readFile(new URL("../../supabase/migrations/20261230025600_restrict_public_maintenance_privileges.sql",import.meta.url),"utf8"));
 const after=await db.query("select table_name,grantee,privilege_type from information_schema.role_table_grants where grantee in ('anon','authenticated','service_role') order by 1,2,3");
 const denied=["TRUNCATE","TRIGGER","REFERENCES"];
 assert.deepEqual(after.rows,before.rows.filter(r=>r.grantee==="service_role"||!denied.includes(r.privilege_type)),"Preserve all ordinary CRUD, remove only maintenance powers for browser roles");
 assert.equal(before.rows.length-after.rows.length,48);
 for(const role of ["anon","authenticated"]){
  const res=await db.query("select has_table_privilege($1,$2,'TRUNCATE') as p",[role,"public.project_tasks"]);assert.equal(res.rows[0].p,false,"TRUNCATE no longer granted");
 }
 console.log("PASS least privilege: 48 unnecessary maintenance grants revoked; normal CRUD and service-role grants unchanged.");
} finally{await db.close();}
