import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {PGlite}=require(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const ids=Object.fromEntries(["client","workerA","workerB","outside","otherClient","admin","project","secondProject","thirdProject"].map((k,i)=>[k,`00000000-0000-4000-8000-${String(i+1).padStart(12,"0")}`]));
const {client,workerA,workerB,outside,otherClient,admin,project,secondProject,thirdProject}=ids;
const actor=async(id,role="authenticated")=>{
 await db.exec("RESET ROLE");
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id??""]);
 await db.exec("SET ROLE "+role);
};
const write=(pid,sender,recipient,body)=>db.query("INSERT INTO public.project_messages(project_id,sender_id,recipient_id,body) VALUES($1,$2,$3,$4)",[pid,sender,recipient,body]);
const read=async(pid)=> (await db.query("SELECT body FROM public.project_messages WHERE project_id=$1 ORDER BY body",[pid])).rows.map(r=>r.body);
const deny=async(fn,label)=>assert.rejects(fn,e=>e.code==="42501",label);
try{
 // Minimal production-shape fixture: these project/membership RLS rules and
 // helper function mirror the live metadata, without copying private data.
 await db.exec(`
 create role anon;
 create role authenticated;
 create role service_role bypassrls;
 create schema auth;
 create schema private;
 grant usage on schema auth,public to anon,authenticated,service_role;
 grant usage on schema private to authenticated;
 create function auth.uid() returns uuid language sql stable as $$
   select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
 $$;
 create table public.profiles(id uuid primary key, role text not null);
 create table public.projects(id uuid primary key, client_id uuid not null references public.profiles(id),status text not null);
 create table public.project_members(project_id uuid not null references public.projects(id),user_id uuid not null references public.profiles(id),member_role text not null check(member_role in ('client','contractor')),primary key(project_id,user_id));
 create table public.project_messages(id uuid default gen_random_uuid() primary key,project_id uuid not null references public.projects(id),sender_id uuid not null references public.profiles(id),body text not null check(char_length(btrim(body)) between 1 and 5000),created_at timestamptz not null default now());
 create function private.current_profile_role() returns text language sql stable security definer set search_path='' as $$
   select role from public.profiles where id=(select auth.uid())
 $$;
 create function private.is_project_member(pid uuid) returns boolean language sql stable security definer set search_path='' as $$
   select exists(select 1 from public.project_members m where m.project_id=pid and m.user_id=(select auth.uid()))
   or exists(select 1 from public.projects p where p.id=pid and p.client_id=(select auth.uid()))
 $$;
 alter table public.profiles enable row level security;
 alter table public.projects enable row level security;
 alter table public.project_members enable row level security;
 alter table public.project_messages enable row level security;
 grant select on public.profiles,public.projects,public.project_members,public.project_messages to authenticated;
 grant insert on public.project_messages to authenticated;
 grant all on public.project_messages,public.project_members to service_role;
 create policy "Users read own profile" on public.profiles for select to authenticated using (id=(select auth.uid()) or (select private.current_profile_role())='admin');
 create policy "Projects visible to participants and contractors" on public.projects for select to authenticated using (client_id=(select auth.uid()) or (select private.is_project_member(projects.id)) or (status='open' and (select private.current_profile_role())='contractor') or (select private.current_profile_role())='admin');
 create policy "Members see project membership" on public.project_members for select to authenticated using (user_id=(select auth.uid()) or (select private.is_project_member(project_members.project_id)));
 create policy "Project members read messages" on public.project_messages for select to authenticated using ((select private.is_project_member(project_messages.project_id)));
 create policy "Project members send messages" on public.project_messages for insert to authenticated with check (sender_id=(select auth.uid()) and (select private.is_project_member(project_messages.project_id)));
 `);
 for(const [id,role] of [[client,"client"],[workerA,"contractor"],[workerB,"contractor"],[outside,"contractor"],[otherClient,"client"],[admin,"admin"]])await db.query("INSERT INTO public.profiles VALUES($1,$2)",[id,role]);
 for(const [pid,owner] of [[project,client],[secondProject,client],[thirdProject,otherClient]])await db.query("INSERT INTO public.projects VALUES($1,$2,'open')",[pid,owner]);
 // No owner membership row on project 1, to exercise existing owner fallback.
 for(const [pid,worker] of [[project,workerA],[project,workerB],[secondProject,workerA],[thirdProject,workerB]])await db.query("INSERT INTO public.project_members VALUES($1,$2,'contractor')",[pid,worker]);
 await db.query("INSERT INTO public.project_messages(project_id,sender_id,body) VALUES($1,$2,'legacy marker')",[project,client]);
 await actor(workerA);
 assert.deepEqual(await read(project),["legacy marker"],"Pre-migration fixture has shared project chat");
 await db.exec("RESET ROLE");
 await db.exec(await readFile(new URL("../../supabase/migrations/20261230025417_private_project_conversations.sql",import.meta.url),"utf8"));
 for(const [sender,recipient,body] of [[client,workerA,"A owner"],[workerA,client,"A worker"],[client,workerB,"B owner"],[workerB,client,"B worker"]]){
   await actor(sender);await write(project,sender,recipient,body);
 }
 await actor(client);
 assert.deepEqual(await read(project),["A owner","A worker","B owner","B worker"]);
 await actor(workerA);
 assert.deepEqual(await read(project),["A owner","A worker"]);
 await actor(workerB);
 assert.deepEqual(await read(project),["B owner","B worker"]);
 for(const id of [outside,otherClient,admin,null]){
   await actor(id);
   assert.deepEqual(await read(project),[],`Nonparticipant ${id} cannot read`);
 }
 await actor(null,"anon");await deny(()=>read(project),"Anonymous lacks SELECT");await deny(()=>write(project,client,workerA,"anon write"),"Anonymous lacks INSERT");
 await actor(workerA);
 for(const [pid,sender,recipient,label] of [
  [project,workerA,null,"Missing recipient"],
  [project,workerA,workerA,"Self message"],
  [project,workerA,workerB,"Contractor to contractor"],
  [project,client,workerA,"Forged sender"],
  [project,workerA,otherClient,"Wrong owner"],
  [thirdProject,workerA,otherClient,"Not invited on this project"],
 ])await deny(()=>write(pid,sender,recipient,label),label);
 await deny(()=>db.query("UPDATE public.project_messages SET body='tampered' WHERE sender_id=$1",[workerA]),"No message updates");
 await deny(()=>db.query("DELETE FROM public.project_messages WHERE sender_id=$1",[workerA]),"No message deletion");
 await deny(()=>db.query("INSERT INTO public.project_messages(project_id,sender_id,recipient_id,body,created_at) VALUES($1,$2,$3,'backdated',now()-interval '5 days')",[project,workerA,client]),"No forged send timestamp");
 await deny(()=>db.query("INSERT INTO public.project_messages(id,project_id,sender_id,recipient_id,body) VALUES(gen_random_uuid(),$1,$2,$3,'forged id')",[project,workerA,client]),"No supplied message ID");
 await actor(workerB);await deny(()=>write(secondProject,workerB,client,"not invited other project"),"Cross-project recipient not enough");
 await actor(client);await deny(()=>write(secondProject,client,workerB,"not invited on other project"),"Owner cannot contact unconnected contractor");
 await actor(outside);await deny(()=>write(project,outside,client,"outside post"),"Not connected");
 await actor(admin);await deny(()=>write(project,admin,client,"admin post"),"Admin not a participant");
 await actor(otherClient);await deny(()=>write(project,otherClient,workerA,"other client post"),"Nonowner client");
 await actor(client);await write(secondProject,client,workerA,"second project A");
 await actor(workerA);assert.deepEqual(await read(secondProject),["second project A"]);
 await actor(workerB);assert.deepEqual(await read(secondProject),[]);
 // Defense in depth: even accidental future permissive policies do not
 // make the exact-pair restriction optional.
 await db.exec("RESET ROLE");
 await db.exec("CREATE POLICY synthetic_broad_select ON public.project_messages FOR SELECT TO authenticated USING(true); CREATE POLICY synthetic_broad_insert ON public.project_messages FOR INSERT TO authenticated WITH CHECK(true)");
 await actor(workerB);assert.deepEqual(await read(project),["B owner","B worker"]);
 await deny(()=>write(project,workerB,workerA,"broad policy test"),"Restrictive rule remains mandatory");
 // Membership revocation never makes historical content public.
 await db.exec("RESET ROLE");
 await db.query("DELETE FROM public.project_members WHERE project_id=$1 AND user_id=$2",[project,workerB]);
 await actor(workerB);assert.deepEqual(await read(project),[]);
 await deny(()=>write(project,workerB,client,"revoked"),"Revoked worker cannot write");
 await actor(client);assert.deepEqual(await read(project),["A owner","A worker"]);
 await db.exec("RESET ROLE");
 assert.equal((await db.query("SELECT count(*)::int AS n FROM public.project_messages WHERE body='legacy marker'")).rows[0].n,1);
 assert.equal((await db.query("SELECT count(*)::int AS n FROM public.project_messages WHERE project_id=$1",[project])).rows[0].n,5);
 console.log("PASS PostgreSQL: exact pairs before acceptance, legacy retained/hidden, outsiders/anon/admin denied, forged sender and recipient, cross-project and revoked membership denied, no history edits, restrictive RLS survives extra permissive policy.");
}finally{await db.close();}
