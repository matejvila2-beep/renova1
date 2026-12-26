import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import Stripe from "stripe";
const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
assert.equal(api.hostname,"127.0.0.1");assert.equal(app.origin,"http://127.0.0.1:3000");
assert.equal(process.env.GITHUB_ACTIONS,"true");assert.equal(process.env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY,"rk_test_fixture");
const sdk=new Stripe("rk_test_fixture");
const ops=createClient(api.origin,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
function ok(r){assert.ok(!r.error,r.error?.message);return r.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid",password=randomUUID(),jar=new Map();
 ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic Stripe checkout user",
  ...(role==="contractor"?{company_name:"Synthetic trade",services:["Keramika"],service_areas:["Osijek"]}:{})}}));
 const auth=createServerClient(api.origin,process.env.ANON_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>jar.set(name,value))}});
 const {user}=ok(await auth.auth.signInWithPassword({email,password}));
 return {id:user.id,auth,cookie:[...jar].map(([n,v])=>n+"="+encodeURIComponent(v)).join("; "),jar};
}
const checkout=new URL("/api/calculator/premium/checkout",app);
const report=new URL("/api/calculator/premium",app);
const webhook=new URL("/api/webhooks/stripe-calculator-test",app);
const premium=(user)=>fetch(report,{method:"POST",headers:{origin:app.origin,cookie:user.cookie,"content-type":"application/json"},body:JSON.stringify({preset:"bath-standard",areaM2:5})});
const submit=(user)=>fetch(checkout,{method:"POST",headers:{origin:app.origin,...(user&&{cookie:user.cookie})}});
const setProvider=(state)=>fetch("http://127.0.0.1:18765/fixture?state="+state,{method:"POST"}).then(r=>r.json());
const send=async(type,data,id,valid=true)=>{
 const body=JSON.stringify({id,api_version:"2026-12-16.endive",object:"event",type,data:{object:data},livemode:false});
 const header=sdk.webhooks.generateTestHeaderString({payload:valid?body:body+" ",secret:process.env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_WEBHOOK_SECRET});
 return fetch(webhook,{method:"POST",headers:{"stripe-signature":header,"content-type":"application/json"},body});
};
const [owner,other,contractor]=await Promise.all([account("client"),account("client"),account("contractor")]);
assert.equal((await submit(null)).status,401);
assert.equal((await submit(contractor)).status,503);
assert.equal((await premium(owner)).status,403);
const offer=await fetch(checkout,{headers:{cookie:owner.cookie}});assert.equal(offer.status,200);
assert.deepEqual(await offer.json(),{status:"test",offer:{amountMinor:990,currency:"EUR",accessDays:30}});
const [one,two]=await Promise.all([submit(owner),submit(owner)]);
for(const r of [one,two]){
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:"test",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"});
}
const order=ok(await ops.rpc("reserve_client_calculator_test_order",{p_user:owner.id,p_price:"price_fixture",p_amount:990}));
assert.equal(order.sessionId,"cs_test_fixture");
const eventSession={id:order.sessionId,metadata:{flow:"renova_calculator_preview_v1",order:order.id}};
assert.equal((await setProvider("unpaid")).creates,1);
assert.equal((await send("checkout.session.completed",eventSession,"evt_unpaid")).status,200);
assert.equal((await premium(owner)).status,403);
await setProvider("paid");
assert.equal((await send("checkout.session.async_payment_succeeded",eventSession,"evt_paid",false)).status,400);
assert.equal((await premium(owner)).status,403);
const completions=await Promise.all([
 send("checkout.session.async_payment_succeeded",eventSession,"evt_paid"),
 send("checkout.session.async_payment_succeeded",eventSession,"evt_paid"),
]);
assert.deepEqual(completions.map(r=>r.status),[200,200]);
assert.equal((await premium(owner)).status,200);
assert.equal((await premium(other)).status,403);
assert.equal((await submit(owner)).status,409);
assert.equal(ok(await owner.auth.rpc("has_client_calculator_premium",{p_livemode:true})),false);
if(process.env.CHECK_CALC_BROWSER==="true"){
 const {chromium,expect}=await import("@playwright/test");
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:393,height:852}});
  await c.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await c.addCookies([...other.jar].map(([name,value])=>({name,value,url:app.origin})));
  const page=await c.newPage();await page.goto(new URL("/kalkulator",app).href);
  await expect(page.getByRole("button",{name:"Otvori probnu naplatu",exact:true})).toBeEnabled();
  await expect(page.getByText("Prava naplata neće se provesti.",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Prikaži detaljni plan",exact:true})).toHaveCount(0);
  await c.close();
 }finally{await browser.close();}
}
await setProvider("refund");
assert.equal((await send("charge.refunded",{id:"ch_fixture",payment_intent:"pi_fixture",amount_refunded:100},"evt_refunded")).status,200);
assert.equal((await premium(owner)).status,403);
assert.equal((await send("checkout.session.completed",eventSession,"evt_late")).status,200);
assert.equal((await premium(owner)).status,403);
console.log("PASS genuine Next HTTP + GoTrue + PostgreSQL + Stripe SDK wire fixture: one synthetic Checkout, no grant before signed paid, own report after, hold after partial refund and late event, mobile test CTA.");
