const assert = require("node:assert/strict"); const {stripTypeScriptTypes}=require("node:module"); const Stripe=require("stripe");
const {readFileSync}=require("node:fs");
const configSrc=readFileSync("lib/renova-billing-pilot.ts","utf8");
const webSrc=readFileSync("app/api/webhooks/stripe/pro/route.ts","utf8");
const cfg=new Function(stripTypeScriptTypes(configSrc).replace(/^export /gm,"")+"\nreturn getBillingPilot;")();
const env={VERCEL_ENV:"preview",RENOVA_BILLING_ENABLED:"true",STRIPE_BILLING_ENABLED:"true",RENOVA_BILLING_TEST_READY:"true", STRIPE_SECRET_KEY:"rk_test_example",RENOVA_STRIPE_TEST_PRO_PRICE_ID:"price_testABC",NEXT_PUBLIC_SUPABASE_URL:"https://isolated.supabase.co",RENOVA_BILLING_TEST_SUPABASE_URL:"https://isolated.supabase.co",RENOVA_BILLING_LIVE_SUPABASE_URL:"https://other.supabase.co",NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-anon",RENOVA_BILLING_TEST_SUPABASE_SERVICE_KEY:"fixture-server",STRIPE_WEBHOOK_SECRET:"whsec_fixture",RENOVA_BILLING_TEST_ORIGIN:"https://preview.example"};
Object.assign(process.env,env);
const target="https://preview.example/api/webhooks/stripe";
assert(cfg(new Request(target)));
for(const [k,v] of Object.entries({VERCEL_ENV:"production",STRIPE_SECRET_KEY:"rk_live_example",NEXT_PUBLIC_SUPABASE_URL:env.RENOVA_BILLING_LIVE_SUPABASE_URL,RENOVA_BILLING_TEST_SUPABASE_URL:env.RENOVA_BILLING_LIVE_SUPABASE_URL,RENOVA_BILLING_TEST_SUPABASE_SERVICE_KEY:""})){process.env[k]=v;assert.equal(cfg(new Request(target)),null,k);process.env[k]=env[k];}
assert.equal(cfg(new Request("https://renova-dom.eu/api/webhooks/stripe")),null);
let calls=[]; let apiCalls=[]; let sub;
const response=(body,opts)=>new Response(JSON.stringify(body),{status:opts?.status||200});
const db=(url,key)=>{assert.equal(key,"fixture-server"); return {rpc:async (name,args)=>{calls.push({name,args});return {error:null};}}};
const mockFetch=async url=>{apiCalls.push(url);return response(sub);};
const src=stripTypeScriptTypes(webSrc).replace(/^import .*$/gm,"").replace(/^export /gm,"");
const riskSrc=stripTypeScriptTypes(readFileSync("lib/renova-pro-billing-risk.ts","utf8")).replace(/^export /gm,"");
const {RISK_EVENTS,resolveProRisk}=new Function(riskSrc+"\nreturn {RISK_EVENTS,resolveProRisk};")();
const post=new Function("NextResponse","Stripe","createClient","getBillingPilot","fetch","RISK_EVENTS","resolveProRisk",src+"\nreturn POST;")({json:response},Stripe,db,cfg,mockFetch,RISK_EVENTS,resolveProRisk);
const event=(type,object,mode=false)=>({id:"evt_test",type,livemode:mode,data:{object}});
const testWebhooks=new Stripe(env.STRIPE_SECRET_KEY).webhooks;
const call=async (data,opts={})=>{
 const payload=JSON.stringify(data);
 const t=opts.stale?1:Math.floor(Date.now()/1000);
 const signature=opts.invalid?"bad":testWebhooks.generateTestHeaderString({payload,secret:env.STRIPE_WEBHOOK_SECRET,timestamp:t});
 return post(new Request(target,{method:"POST",body:opts.tampered?payload+" ":payload,headers:{"stripe-signature":signature}}));
};
async function checkoutTests(){
 const checkoutSrc=stripTypeScriptTypes(readFileSync("app/api/billing/checkout/route.ts","utf8")).replace(/^import .*$/gm,"").replace(/^export /gm,"");
 let role="contractor", validPrice=true; let reserved=0; const requests=[];
 const db=(url,key)=>key==="fixture-server"?{rpc:(name,args)=>({maybeSingle:async()=>{assert.equal(name,"reserve_renova_pro_checkout");assert.equal(args.p_livemode,false);reserved++;return {data:{attempt_id:"fixed-test-attempt",expires_epoch:1800000000}};}})}:{
  auth:{getUser:async()=>({data:{user:{id:"uid",email:"sample@example.org"}}})},
  from:table=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:table==="profiles"?{role}:null})})})})
 };
 const provider=async (url,ops)=>url.includes("/prices/")?response({active:true,id:"price_testABC",livemode:false,currency:"eur",lookup_key:"renova_pro_month_eur",unit_amount:validPrice?999:1000,recurring:{interval:"month",interval_count:1}}):(requests.push(ops),response({status:"open",livemode:false,url:"https://checkout.stripe.com/c/pay/mock"}));
 const api=new Function("NextResponse","createClient","getBillingPilot","PRO_PRICE_KEY","PRO_PRICE_LOOKUP","PRO_UNIT_AMOUNT","fetch",checkoutSrc+"\nreturn { GET, POST };")({json:response},db,cfg,"pro_month","renova_pro_month_eur",999,provider);
 process.env.RENOVA_BILLING_TEST_ROUND="unit";
 const url="https://preview.example/api/billing/checkout";
 const postRequest=()=>new Request(url,{method:"POST",headers:{authorization:"Bearer fixture"},body:JSON.stringify({priceKey:"pro_month"})});
 let out=await (await api.GET(new Request(url+"?checkout=success"))).json();
 assert.deepEqual(out,{mode:"test",testCheckout:true,offer:{amountMinor:999,currency:"EUR",interval:"month",taxTreatment:"test"}});
 validPrice=false;out=await (await api.GET(new Request(url))).json();
 assert.deepEqual(out,{mode:"test",testCheckout:false,offer:null});assert.equal((await api.POST(postRequest())).status,503);assert.equal(reserved,0);
 validPrice=true;role="client";assert.equal((await api.POST(postRequest())).status,403);assert.equal(reserved,0);role="contractor";
 process.env.VERCEL_ENV="production";out=await (await api.GET(new Request(url+"?checkout=success"))).json();
 assert.deepEqual(out,{mode:"disabled",testCheckout:false,offer:null});process.env.VERCEL_ENV="preview";
 const replies=await Promise.all([api.POST(postRequest()),api.POST(postRequest())]);
 assert(replies.every(x=>x.status===200));assert.equal(requests.length,2);
 assert.equal(requests[0].headers["Idempotency-Key"],requests[1].headers["Idempotency-Key"]);assert.equal(requests[0].body.toString(),requests[1].body.toString());
 assert.equal(requests[0].body.get("expires_at"),"1800000000");assert.equal(reserved,2);
}
(async()=>{await checkoutTests();sub={id:"sub_test",livemode:false,metadata:{supabase_user_id:"uid",plan:"pro",billing_interval:"month"},items:{data:[{price:{id:"price_testABC"},current_period_start:1780000000,current_period_end:1800000000}]},status:"active",customer:"cus_test",latest_invoice:{status:"paid",currency:"eur",amount_paid:999,livemode:false}};
const i=event("invoice.paid",{parent:{subscription_details:{subscription:"sub_test"}}});
assert.equal((await call(i,{invalid:true})).status,400);
assert.equal((await call(i,{stale:true})).status,400);
assert.equal((await call(i,{tampered:true})).status,400);
assert.equal((await post(new Request(target,{method:"POST",body:"{}",headers:{"stripe-signature":"fixture","content-length":"1048577"}}))).status,413);
assert.equal((await call({...i,livemode:true})).status,400);
assert.equal((await call(event("checkout.session.completed",{subscription:"sub_test",mode:"subscription",payment_status:"unpaid"}))).status,200);
assert.equal(calls.length,0); assert.equal(apiCalls.length,0);
assert.equal((await call(i)).status,200);assert.equal(calls.at(-1).name,"record_renova_pro_subscription");assert.equal(calls.at(-1).args.p_status,"active");
assert.match(apiCalls.at(-1),/latest_invoice/);
const update=event("customer.subscription.updated",{id:"sub_test"});
sub.cancel_at_period_end=false;sub.cancel_at=1800000000;
assert.equal((await call(update)).status,200);
assert.equal(calls.at(-1).args.p_cancel_at_period_end,true);
assert.equal(calls.at(-1).args.p_status,"active");
sub.cancel_at=1802592000;assert.equal((await call(update)).status,200);
assert.equal(calls.at(-1).args.p_cancel_at_period_end,false);
sub.cancel_at=null;sub.cancel_at_period_end=true;assert.equal((await call(update)).status,200);
assert.equal(calls.at(-1).args.p_cancel_at_period_end,true);
sub.cancel_at_period_end=false;assert.equal((await call(update)).status,200);
assert.equal(calls.at(-1).args.p_cancel_at_period_end,false);
sub.latest_invoice.amount_paid=0;assert.equal((await call(i)).status,200);assert.equal(calls.at(-1).args.p_status,"incomplete");
sub.status="past_due";assert.equal((await call(event("invoice.payment_failed",{subscription:"sub_test"}))).status,200);assert.equal(calls.at(-1).args.p_status,"past_due");
sub.status="canceled";assert.equal((await call(event("customer.subscription.deleted",{id:"sub_test"}))).status,200);assert.equal(calls.at(-1).args.p_status,"canceled");
console.log("Isolation, offer, concurrent checkout retry and signed route checks passed");})().catch(err=>{console.error(err);process.exitCode=1;});
