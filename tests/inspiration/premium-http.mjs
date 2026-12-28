import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
assert.equal(api.hostname,"127.0.0.1");assert.equal(app.origin,"http://127.0.0.1:3000");assert.equal(process.env.GITHUB_ACTIONS,"true");
const db="supabase_db_renova-inspiration-plan";
const ops=createClient(api.origin,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const sql=input=>execFileSync("docker",["exec","-i",db,"psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input});
function ok(r){assert.ok(!r.error,r.error?.message);return r.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid",password=randomUUID(),jar=new Map();
 ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic inspiration fixture",
   ...(role==="contractor"?{company_name:"Synthetic trade",services:["Keramika"],service_areas:["Osijek"]}:{})}}));
 const auth=createServerClient(api.origin,process.env.ANON_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>jar.set(name,value))}});
 const {user}=ok(await auth.auth.signInWithPassword({email,password}));
 assert.match(user.id,/^[a-f0-9-]{36}$/);
 return {id:user.id,auth,cookie:[...jar].map(([n,v])=>n+"="+encodeURIComponent(v)).join("; ")};
}
const [owner, calculatorOnly,free,trade]=await Promise.all([account("client"),account("client"),account("client"),account("contractor")]);
sql(`insert into renova_private.inspiration_plan_test_environment default values;
insert into renova_private.inspiration_plan_test_entitlements(user_id,status,valid_from,valid_until) values
 ('${owner.id}','active',now()-interval '1 hour',now()+interval '1 hour'),
 ('${trade.id}','active',now()-interval '1 hour',now()+interval '1 hour');
insert into renova_private.client_calculator_environment(livemode) values(false);
insert into renova_private.client_calculator_entitlements(user_id,livemode,provider_payment_id,status,valid_from,valid_until)
 values ('${calculatorOnly.id}',false,'synthetic_calculator_only','active',now()-interval '1 hour',now()+interval '1 hour');`);
assert.equal(ok(await calculatorOnly.auth.rpc("has_client_calculator_premium",{p_livemode:false})),true);
assert.equal(ok(await calculatorOnly.auth.rpc("has_inspiration_plan_premium",{p_livemode:false})),false);
assert.equal(ok(await owner.auth.rpc("has_client_calculator_premium",{p_livemode:false})),false);
assert.equal(ok(await owner.auth.rpc("has_inspiration_plan_premium",{p_livemode:true})),false);
const target=new URL("/api/inspiration/premium/plan",app);
const request=(account,method="GET",input={room:"bathroom",scope:"renovation"},origin=app.origin)=>fetch(target,{
 method,headers:{...(account&&{cookie:account.cookie}),...(method==="POST"&&{origin,"content-type":"application/json"})},
 ...(method==="POST"&&{body:JSON.stringify(input)})
});
for(const [who,status,code] of [[null,"guest",401],[calculatorOnly,"locked",403],[free,"locked",403],[trade,"locked",403]]){
 const check=await request(who);
 assert.deepEqual(await check.json(),{status});
 const denied=await request(who,"POST");
 assert.equal(denied.status,code);assert.deepEqual(await denied.json(),{status});assert.match(denied.headers.get("cache-control"),/private, no-store/);
}
assert.deepEqual(await(await request(owner)).json(),{status:"ready"});
const plan=await request(owner,"POST");
assert.equal(plan.status,200);assert.match(plan.headers.get("cache-control"),/private, no-store/);
const output=await plan.json();assert.equal(output.room,"bathroom");assert.equal(output.phases.length,3);assert.ok(output.phases.some(p=>p.title==="Dogovori pregled prije oblaganja"));
assert.equal((await request(owner,"POST",{room:"kitchen",scope:"renovation",details:"unrequested"})).status,400);
assert.equal((await request(owner,"POST",{room:"kitchen",scope:"renovation"},"https://other.invalid")).status,403);
sql(`update renova_private.inspiration_plan_test_entitlements set status='revoked' where user_id='${owner.id}';`);
const denied=await request(owner,"POST");assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{status:"locked"});
console.log("PASS genuine Next HTTP + GoTrue + PostgreSQL: own Inspiration plan only, calculator-only client and contractor denied, no payload after revocation.");
