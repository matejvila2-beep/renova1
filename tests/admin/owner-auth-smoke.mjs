import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync,spawn} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import {chromium} from "playwright";

const local=process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.ok(local && ["127.0.0.1","localhost"].includes(new URL(local).hostname),"Only disposable local Supabase is allowed");
assert.equal(process.env.RENOVA_ADMIN_EMAIL,"owner@renova.invalid","Only synthetic owner is allowed");
const context="supabase_db_renova-admin-auth-smoke";
const sql=statement=>execFileSync("docker",["exec","-i",context,"psql","-X","-q","-U","postgres","-v","ON_ERROR_STOP=1"],{input:statement,stdio:["pipe","ignore","inherit"]});
const ops=createClient(local,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function account(label,role){
 const email=label+"@renova.invalid", password=randomUUID();
 const {data,error}=await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:"Synthetic Private Name "+label,role:role==="contractor"?"contractor":"client",city:"Osijek",company_name:"Synthetic Company "+label,services:["Keramika"],service_areas:["Osijek"]}});
 assert.ok(!error&&data.user,"Create local synthetic account: "+label);
 const id=data.user.id;
 assert.match(id,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
 if(role==="admin")sql(`update public.profiles set role='admin' where id='${id}';`);
 const jar=new Map();
 const db=createServerClient(local,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{cookies:{
  getAll:()=>[...jar].map(([name,value])=>({name,value})),
  setAll:all=>all.forEach(({name,value,options})=>options?.maxAge===0?jar.delete(name):jar.set(name,value)),
 }});
 const auth=await db.auth.signInWithPassword({email,password});
 assert.ok(!auth.error&&jar.size,"Real local sign-in and SSR cookies: "+label);
 return {id,email,db, cookie:[...jar].map(([name,value])=>name+"="+encodeURIComponent(value)).join("; ")};
}
const owner=await account("owner","admin");
const otherAdmin=await account("wrong-owner-admin","admin");
const client=await account("client","client");
const contractor=await account("contractor","contractor");
const otherClient=await account("other-client","client");
const localServer=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","localhost","--port","3100"],{env:{...process.env,RENOVA_ADMIN_USER_ID:owner.id},stdio:"ignore"});
process.on("exit",()=>localServer.kill());
process.on("SIGTERM",()=>process.exit(1));
const privateTitle="Synthetic Private Owner Test Job "+randomUUID();
const project=await client.db.from("projects").insert({client_id:client.id,title:privateTitle,property_type:"Kupaonica",city:"Osijek",area_m2:7,status:"open"}).select("id").single();
assert.ok(!project.error&&project.data);
const sessionA=randomUUID(),sessionB=randomUUID(),sessionC=randomUUID(),privatePath="/projekt/"+randomUUID();
sql(`insert into public.site_pageviews(session_id,path,referrer_host,created_at) values
 ('${sessionA}','/','synthetic-referrer.invalid',((((now() at time zone 'Europe/Zagreb')::date - 2)::timestamp + interval '12 hours') at time zone 'Europe/Zagreb')),
 ('${sessionA}','/izvodac/profil',null,((((now() at time zone 'Europe/Zagreb')::date - 2)::timestamp + interval '13 hours') at time zone 'Europe/Zagreb')),
 ('${sessionB}','/ai',null,((((now() at time zone 'Europe/Zagreb')::date - 2)::timestamp + interval '14 hours') at time zone 'Europe/Zagreb')),
 ('${sessionC}','/inspiracija',null,now()-interval '8 days'),
 ('${sessionC}','${privatePath}',null,now()-interval '1 day'),
 ('${sessionB}','/admin/pregled',null,now()-interval '1 day'),
 ('${sessionA}','/kalkulator',null,now()-interval '16 days');`);
const aggregate=await owner.db.rpc("get_owner_public_traffic_totals");
assert.ok(!aggregate.error,"Owner aggregate RPC");
assert.deepEqual(aggregate.data,{recent_views:3,prior_views:1,recent_sessions:2,prior_sessions:1},"Public aggregate, historical private paths and older dates excluded");
assert.ok((await client.db.rpc("get_owner_public_traffic_totals")).error,"Client cannot read traffic aggregate");
const dailyTraffic=await owner.db.rpc("get_owner_public_traffic_daily");
assert.ok(!dailyTraffic.error,"Owner daily traffic RPC: "+(dailyTraffic.error?.message??""));
assert.equal(dailyTraffic.data.length,14,"Exactly fourteen calendar dates including today");
for(const row of dailyTraffic.data)assert.deepEqual(Object.keys(row).sort(),["day","pageviews","sessions"]);
assert.equal(dailyTraffic.data.reduce((sum,row)=>sum+row.pageviews,0),4,"Private paths and older samples excluded");
assert.equal(dailyTraffic.data[11].pageviews,3,"Three public hits grouped on the same local calendar day");
assert.equal(dailyTraffic.data[11].sessions,2,"Repeat session deduplicated within that day");
assert.equal(dailyTraffic.data.filter(row=>row.pageviews===0&&row.sessions===0).length,12,"No-data calendar days filled with genuine zeros");
assert.ok((await client.db.rpc("get_owner_public_traffic_daily")).error,"Client cannot read daily owner series");
const origin="http://localhost:3100", path="/admin/pregled";
const get=(target,cookie="")=>fetch(origin+target,{headers:{cookie},redirect:"manual"});
for(let i=0;i<60;i++){
 try{const r=await get(path); if(r.status===307||r.status===308)break;}catch{}
 if(i===59)throw Error("Next app did not become ready.");
 await new Promise(resolve=>setTimeout(resolve,500));
}
const guest=await get(path);
assert.ok([307,308].includes(guest.status),"Anonymous is redirected before render");
const signInUrl=new URL(guest.headers.get("location")??"",origin);
 assert.equal(signInUrl.pathname,"/prijava");
 assert.equal(signInUrl.searchParams.get("mode"),"login");
 assert.equal(signInUrl.searchParams.get("next"),path);
 const browser=await chromium.launch();
 try{
  const fresh=await browser.newPage();
  await fresh.goto(origin+path);
  await fresh.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
  assert.equal(await fresh.locator("#signup-name").count(),0,"Admin redirect lands on existing-account sign-in, not registration");
  console.log("Passed Croatian signed-out owner redirect in Chromium.");
 }finally{await browser.close();}
const page=await get(path,owner.cookie);
assert.equal(page.status,200,"Verified configured owner with admin role can render the page");
const html=await page.text();
const protectedPaths=["/admin","/admin/pregled","/admin/cijene","/admin/operativa","/admin/preview?mode=client-premium","/admin/korisnik/"+client.id];
for(const target of protectedPaths){
 assert.ok([307,308].includes((await get(target)).status),"Guest blocked "+target);
 for(const person of [otherAdmin,client,contractor,otherClient]) assert.equal((await get(target,person.cookie)).status,404,"Unauthorized route "+target);
 assert.equal((await get(target,owner.cookie)).status,200,"Owner allowed "+target);
}
for(const mode of ["client-free","client-premium","contractor-free","contractor-pro"])assert.equal((await get("/admin/preview?mode="+mode,owner.cookie)).status,200);
const clientDirectory=await (await get("/admin?view=clients&city=Osijek",owner.cookie)).text();
assert.match(clientDirectory,/Synthetic Private Name other-client/);
const contractorDirectory=await (await get("/admin?view=contractors&company=Synthetic&plan=free",owner.cookie)).text();
assert.match(contractorDirectory,/Synthetic Company contractor/);
assert.match(contractorDirectory,/Free/);
const ordinaryRows=await client.db.from("profiles").select("id");
assert.deepEqual(ordinaryRows.data,[{id:client.id}],"RLS limits ordinary client profile reads");
const contractorRows=await contractor.db.from("profiles").select("id");
assert.deepEqual(contractorRows.data,[{id:contractor.id}],"RLS limits ordinary contractor profile reads");
const attemptedEscalation=await client.db.from("profiles").update({role:"admin"}).eq("id",client.id);
assert.ok(attemptedEscalation.error,"RLS blocks role escalation");
assert.equal((await get("/admin",client.cookie)).status,404);
const cross=await otherClient.db.from("projects").select("id").eq("id",project.data.id);
assert.deepEqual(cross.data,[],"RLS rejects unrelated project reads");
console.log("Passed genuine Auth + real RLS six-route authorization, four previews, directory filters, cross-user denial.");
assert.match(html,/<h1[^>]*>Vlasnički pregled RENOVA<\/h1>/);
assert.match(html,/Otvoreni projekti<\/dt><dd[^>]*>1<\/dd>/,"Owner sees actual aggregate count");
assert.doesNotMatch(html,/<form[\s>]/i);
assert.match(html,/Pregledi: <strong>3<\/strong>/);
assert.match(html,/Pregledi i jedinstvene sesije po danu<\/caption>/,"Accessible daily totals table in actual owner view");
assert.equal((html.match(/<tbody>.*?<\/tbody>/s)?.[0].match(/<time datetime=/gi)??[]).length,14,"SSR shows 14 dates without client scripts");
assert.match(html,/Jedinstvene sesije: <strong>2<\/strong>/);
assert.match(html,/Pregledi: <strong>1<\/strong>/);
for(const value of [sessionA,sessionB,sessionC,privatePath,"synthetic-referrer.invalid",privateTitle,client.email,owner.email,client.id,project.data.id,"Synthetic Private Name"])assert.ok(!html.includes(value),"No individual records or owner email in rendered dashboard");
for (const person of [otherAdmin,client]) for(const target of [path,"/admin","/admin/cijene"]){
 const r=await get(target,person.cookie);
 assert.equal(r.status,404,"Unapproved account blocked at "+target);
 assert.ok(!(await r.text()).includes("<h1>Vlasnički pregled RENOVA</h1>"));
}
function highlight(body){
 return body.match(/<p class="notice"[^>]*><strong>Najviše pregleda[\s\S]*?<\/p>/)?.[0]??"";
}
const peak=highlight(html);
assert.match(peak,/Najviše pregleda u završenom danu/);
assert.match(peak,new RegExp(dailyTraffic.data[11].day));
sql(`insert into public.site_pageviews(session_id,path,created_at)
 select '${sessionA}','/',now() from generate_series(1,5);
 insert into public.site_pageviews(session_id,path,created_at)
 select '${sessionB}','/',(((now() at time zone 'Europe/Zagreb')::date - 3)::timestamp + interval '12 hours') at time zone 'Europe/Zagreb' from generate_series(1,3);`);
const tied=highlight(await (await get(path,owner.cookie)).text());
assert.match(tied,/izjednačeni završeni dani/);
assert.ok(tied.includes(dailyTraffic.data[10].day)&&tied.includes(dailyTraffic.data[11].day));
assert.ok(!tied.includes(dailyTraffic.data[13].day),"Incomplete today excluded even when it has more views");
sql("truncate public.site_pageviews;");
const empty=await (await get(path,owner.cookie)).text();
assert.match(empty,/U tih 14 dana nema zabilježenih pregleda/);
assert.equal(highlight(empty),"");
sql(`insert into public.site_pageviews(session_id,path) values ('${sessionA}','/');`);
const todayOnly=await (await get(path,owner.cookie)).text();
assert.match(todayOnly,/Pregledi su zasad zabilježeni samo danas/);
assert.equal(highlight(todayOnly),"");
console.log("Passed busiest completed day, tie, today exclusion, and zero traffic card.");
sql(`update public.profiles set role='client' where id='${owner.id}';`);
assert.equal((await get(path,owner.cookie)).status,404,"Same confirmed owner cookie loses access if DB role is removed");
console.log("Passed genuine Auth/Next owner-only aggregate dashboard, empty private row disclosure, checked legacy route gate, and immediate database role removal.");

localServer.kill();
