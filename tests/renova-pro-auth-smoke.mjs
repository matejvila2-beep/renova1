import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const localApi = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SERVICE_ROLE_KEY;
const origin = "http://localhost:3100";
const dbContainer = "supabase_db_renova-pro-auth-smoke";
const verifyLocal = () => {
 assert.ok(localApi && ["127.0.0.1", "localhost"].includes(new URL(localApi).hostname), "Supabase endpoint must be loopback");
 assert.equal(process.env.RENOVA_TEST_DB, dbContainer);
 assert.ok(anon && service, "Missing local-only credentials");
};
verifyLocal();
const sql = input => execFileSync("docker", ["exec", "-i", dbContainer, "psql", "-X", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], { input, stdio: ["pipe", "ignore", "inherit"] });
const baseline = `
create table public.profiles(id uuid primary key references auth.users(id), role text not null);
create table public.contractor_subscriptions(
 contractor_id uuid primary key references auth.users(id), plan text, status text,
 current_period_end timestamptz, stripe_subscription_id text unique, stripe_livemode boolean,
 billing_interval text, stripe_customer_id text, current_period_start timestamptz,
 cancel_at_period_end boolean, updated_at timestamptz);
create table public.stripe_webhook_events(id text primary key,event_type text,stripe_subscription_id text,processed_at timestamptz);
grant select on public.profiles to service_role;
grant select,insert,update on public.contractor_subscriptions to service_role;
grant select,insert on public.stripe_webhook_events to service_role;
alter table public.profiles enable row level security;
alter table public.contractor_subscriptions enable row level security;
`;
sql(baseline + readFileSync(process.env.RENOVA_TEST_ENTITLEMENT, "utf8") + "\n" + readFileSync(process.env.RENOVA_TEST_LIFECYCLE, "utf8") + "\n" + readFileSync(process.env.RENOVA_TEST_RISK, "utf8") + "\n" + readFileSync(process.env.RENOVA_TEST_TEMPLATES, "utf8") + "\nnotify pgrst, 'reload schema';");
const operator = createClient(localApi, service, { auth: { persistSession: false, autoRefreshToken: false } });
const labels = ["owner", "other", "free", "expired", "client", "risk"];
const users = {};
for (const label of labels) {
 const email = label+"@renova.invalid", password = randomUUID();
 const { data, error } = await operator.auth.admin.createUser({ email, password, email_confirm: true });
 assert.ok(!error && data.user, "Local Auth user creation failed: "+label);
 const id = data.user.id;
 assert.match(id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
 const role = label === "client" ? "client" : "contractor";
 sql(`insert into public.profiles values ('${id}', '${role}');`);
 const jar = new Map();
 const db = createServerClient(localApi, anon, {
  cookies: {
   getAll: () => [...jar].map(([name,value]) => ({ name,value })),
   setAll: (all) => all.forEach(({name,value,options})=>options?.maxAge===0?jar.delete(name):jar.set(name,value)),
  },
 });
 const { error: signinError } = await db.auth.signInWithPassword({ email, password });
 assert.ok(!signinError && jar.size>0, "Local password sign-in / SSR cookies failed: "+label);
 users[label] = { id, db, cookie: [...jar].map(([name,value])=>name+"="+encodeURIComponent(value)).join("; ") };
}
sql(`insert into renova_private.billing_entitlement_environment (livemode) values (false);
${["owner","other","expired","client"].map(label=>`insert into public.contractor_subscriptions (contractor_id,plan,status,current_period_end,stripe_subscription_id,stripe_livemode) values ('${users[label].id}','pro','active',now()+interval '${label==="expired"?"-1 day":"1 day"}','sub_${label}',false);`).join("\n")}`);
const example={name:"Keramika",quantity:"1,125",unit:"m2",unitPrice:"0,10",category:"Keramika",vatRate:"25",priceIncludesVat:false};
for (const label of ["owner", "other"]) {
 const { error } = await users[label].db.from("contractor_quote_templates").insert({ title:"Template_"+label, items:[example] });
 assert.ok(!error, "Owner template insert failed: "+label);
}
for (const label of labels) {
 const { data: ent, error: entError } = await users[label].db.rpc("has_contractor_pro");
 const paid = label === "owner" || label === "other";
 assert.ok(!entError && ent === paid, "RPC entitlement mismatch: "+label);
 const { data: templates, error: templatesError } = await users[label].db.from("contractor_quote_templates").select("title");
 assert.ok(!templatesError, "RLS template read failed: "+label);
 assert.deepEqual(templates.map(row=>row.title), paid?["Template_"+label]:[], "Template ownership mismatch: "+label);
 if (!paid) {
  const { error: insertError } = await users[label].db.from("contractor_quote_templates").insert({title:"Denied",items:[example]});
  assert.ok(insertError, "Non-entitled account was allowed to write templates: "+label);
 }
}
for (let i=0;i<60;i++) {
 try { const r=await fetch(origin+"/ponude-radionica"); if(r.ok)break; } catch {}
 if(i===59)throw Error("Next app did not become ready.");
 await new Promise(resolve=>setTimeout(resolve,500));
}
const quote=JSON.stringify({title:"Offline <script> test",issuer:"Radionica",client:"Sintetički klijent",items:[example]});
const post=(cookie="",requestOrigin=origin)=>fetch(origin+"/api/pro/quote-print",{
 method:"POST",headers:{cookie,origin:requestOrigin},body:new URLSearchParams({quote}),redirect:"manual",
});
assert.equal((await post()).status,401,"Anonymous print gate");
assert.equal((await post(users.owner.cookie,"http://localhost:9999")).status,403,"Cross-origin print gate");
for (const label of labels) {
 const paid=label==="owner"||label==="other", cookie=users[label].cookie;
 const page=await fetch(origin+"/ponude-radionica",{headers:{cookie},redirect:"manual"});
 assert.equal(page.status,200,"Page response: "+label);
 const html=await page.text();
 assert.equal(html.includes("Prikaz za ispis"),paid,"Authenticated page gate: "+label);
 const print=await post(cookie);
 assert.equal(print.status,paid?200:403,"Authenticated print gate: "+label);
 assert.match(print.headers.get("cache-control")||"",/no-store/);
 if(paid){
  const rendered=await print.text();
  assert.match(rendered,/0,14 €/);
  assert.match(rendered,/&lt;script&gt;/);
  assert.doesNotMatch(rendered,/<script>/);
 }
}
console.log("Passed local Supabase Auth + RLS and Next HTTP smoke for paid, other paid, free, expired, client and anonymous.");

const transition=users.free;
const stamp=Date.now();
const event={
 p_event_id:"evt_LocalAuthActivation",
 p_event_type:"invoice.paid",
 p_subscription_id:"sub_LocalAuthTransition",
 p_contractor_id:transition.id,
 p_status:"active",
 p_customer_id:"cus_LocalAuthTransition",
 p_period_start:new Date(stamp-3600000).toISOString(),
 p_period_end:new Date(stamp+86400000).toISOString(),
 p_cancel_at_period_end:false,
 p_livemode:false,
 p_observed_at:new Date(stamp-1000).toISOString(),
};
const clientAttempt=await transition.db.rpc("record_renova_pro_subscription",event);
assert.ok(clientAttempt.error,"Authenticated contractor cannot change subscription state");
assert.equal((await post(transition.cookie)).status,403,"Print stays gated after unprivileged activation attempt");
const activate=await operator.rpc("record_renova_pro_subscription",event);
assert.ok(!activate.error&&activate.data===true,"Service activation snapshot applied");
assert.equal((await post(transition.cookie)).status,200,"Existing session can print after service activation");
let page=await fetch(origin+"/ponude-radionica",{headers:{cookie:transition.cookie}});
assert.ok(page.ok&&(await page.text()).includes("Prikaz za ispis"),"Existing session sees paid workbench");
const created=await transition.db.from("contractor_quote_templates").insert({title:"Transition_Own",items:[example]});
assert.ok(!created.error,"Activated contractor can create their own template");
const activeList=await transition.db.from("contractor_quote_templates").select("title");
assert.ok(!activeList.error,"Activated contractor can read templates");
assert.deepEqual(activeList.data.map(row=>row.title),["Transition_Own"],"Activation cannot expose other owners' templates");
const cancel=await operator.rpc("record_renova_pro_subscription",{
 ...event,p_event_id:"evt_LocalAuthCancellation",p_event_type:"customer.subscription.deleted",
 p_status:"canceled",p_observed_at:new Date(stamp).toISOString(),
});
assert.ok(!cancel.error&&cancel.data===true,"Service cancellation snapshot applied");
assert.equal((await post(transition.cookie)).status,403,"Same ongoing session loses print entitlement after cancellation");
page=await fetch(origin+"/ponude-radionica",{headers:{cookie:transition.cookie}});
assert.ok(page.ok&&!(await page.text()).includes("Prikaz za ispis"),"Same session loses workbench after cancellation");
const canceledList=await transition.db.from("contractor_quote_templates").select("title");
assert.ok(!canceledList.error&&canceledList.data.length===0,"Canceled contractor cannot read even their own template");
const canceledWrite=await transition.db.from("contractor_quote_templates").insert({title:"Denied_after_cancel",items:[example]});
assert.ok(canceledWrite.error,"Canceled contractor cannot write templates");
assert.equal((await post(users.other.cookie)).status,200,"Other paid account remains active after somebody else's cancellation");
console.log("Passed service-only activation then cancellation against one unchanged real Auth session, template RLS and Next HTTP: 403 → 200 → 403.");

const risk=users.risk;
const riskEvent={...event,p_event_id:"evt_LocalAuthRiskActivation",p_contractor_id:risk.id,p_customer_id:"cus_LocalAuthRisk",p_subscription_id:"sub_LocalAuthRisk"};
const riskActivation=await operator.rpc("record_renova_pro_subscription",riskEvent);
assert.ok(!riskActivation.error&&riskActivation.data===true,"Risk fixture active paid period");
assert.equal((await post(risk.cookie)).status,200,"Active Pro can print before the hold");
const hold={p_event_id:"evt_LocalAuthRiskHold",p_livemode:false,p_contractor_id:risk.id,p_customer_id:riskEvent.p_customer_id,p_subscription_id:riskEvent.p_subscription_id,p_invoice_id:"in_LocalAuthRisk",p_charge_id:"ch_LocalAuthRisk",p_period_start:riskEvent.p_period_start,p_period_end:riskEvent.p_period_end,p_reason:"chargeback"};
const attemptedHold=await risk.db.rpc("record_renova_pro_risk_hold",hold);
assert.ok(attemptedHold.error,"Contractor cannot write risk state");
const holdResult=await operator.rpc("record_renova_pro_risk_hold",hold);
assert.ok(!holdResult.error&&holdResult.data===true,"Trusted risk hold recorded");
assert.equal((await post(risk.cookie)).status,403,"Held account cannot print in the same authenticated session");
const latePaid=await operator.rpc("record_renova_pro_subscription",{...riskEvent,p_event_id:"evt_LocalAuthRiskLatePaid",p_observed_at:new Date(stamp).toISOString()});
assert.ok(!latePaid.error,"Late paid snapshot processed");
assert.equal((await post(risk.cookie)).status,403,"Late payment snapshot does not erase the hold");
assert.equal((await post(users.other.cookie)).status,200,"Risk hold did not affect another contractor");
console.log("Passed synthetic service-side risk hold and late paid snapshot with a real Supabase session and HTTP print gate.");
