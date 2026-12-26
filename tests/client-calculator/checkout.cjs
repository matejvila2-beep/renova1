const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const Stripe=require("stripe");
const stripeSdk=new Stripe("rk_test_isolatedSynthetic");
const read=path=>stripTypeScriptTypes(readFileSync(path,"utf8")).replace(/^import.*$/gm,"").replace(/^export /gm,"");
const base="http://127.0.0.1:3000",database="http://127.0.0.1:54321";
const signedRoute=base+"/api/webhooks/stripe-calculator-test";
const signatureSecret="whsec_syntheticSecret";
const env={VERCEL_ENV:"development",RENOVA_CLIENT_CALCULATOR_TEST_READY:"true",RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_READY:"true",
  RENOVA_CLIENT_CALCULATOR_TEST_ORIGIN:base,RENOVA_CLIENT_CALCULATOR_TEST_DATABASE_URL:database,NEXT_PUBLIC_SUPABASE_URL:database,
  RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY:"rk_test_synthetic",RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_WEBHOOK_SECRET:signatureSecret,
  RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_PRICE:"price_fixture",RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_PRODUCT:"prod_fixture",
  RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_ACCOUNT:"acct_fixture",RENOVA_CLIENT_CALCULATOR_TEST_SERVICE_KEY:"fixture_service",NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture_anon"};
const M=new Function("process",read("lib/client-calculator-checkout.server.ts")+"\nreturn {calculatorBillingConfig,verifiedCalculatorPrice,createCalculatorTestSession,reconcileCalculatorTestEvent,calculatorPaymentHeaders};")({env});
const id="00000000-0000-0000-0000-000000000001",user="00000000-0000-0000-0000-000000000002";
const metadata={flow:"renova_calculator_preview_v1",order:id};
const price={id:"price_fixture",product:"prod_fixture",livemode:false,active:true,type:"one_time",currency:"eur",billing_scheme:"per_unit",unit_amount:990};
const session={id:"cs_test_fixture",livemode:false,mode:"payment",client_reference_id:id,metadata,currency:"eur",amount_total:990,amount_subtotal:990,status:"complete",payment_status:"paid",payment_intent:"pi_fixture"};
const charge={id:"ch_fixture",livemode:false,paid:true,captured:true,currency:"eur",amount_captured:990,payment_intent:"pi_fixture",amount_refunded:0,disputed:false,refunded:false};
const intent={id:"pi_fixture",livemode:false,metadata,status:"succeeded",currency:"eur",amount_received:990,latest_charge:charge};
let returnedSession={...session},returnedPrice={...price}, returnedCharge={...charge}, stripeAccount="acct_fixture", createCalls=[], stored=[], ownerCalls=0, providerCalls=0;
const stripe={...stripeSdk,webhooks:stripeSdk.webhooks,rawRequest:async(...a)=>{assert.deepEqual(a,["GET","/v1/account"]);providerCalls++;return {id:stripeAccount};},
  prices:{retrieve:async()=>returnedPrice}, checkout:{sessions:{
    retrieve:async()=>returnedSession,list:async()=>({data:[returnedSession],has_more:false}),
    create:async(a,b)=>{createCalls.push([a,b]);return {...session,status:"open",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"};},
    listLineItems:async()=>({has_more:false,data:[{quantity:1,currency:"eur",amount_total:990,price:returnedPrice}]}),
  }}, paymentIntents:{retrieve:async()=>({...intent,latest_charge:returnedCharge})}};
let dbFailure=false;
const db={rpc:async(name,command)=>{
  if(name==="lookup_client_calculator_test_order"){ownerCalls++;return {data:command.p_order===id?user:null};}
  assert.equal(name,"apply_client_calculator_test_checkout_event");stored.push(command);return dbFailure?{error:{}}:{data:true};
}};
const route=new Function("NextResponse",...Object.keys(M),"calculatorBillingClients",read("app/api/webhooks/stripe-calculator-test/route.ts")+"\nreturn {POST};")({json:Response.json.bind(Response)},...Object.values(M),()=>({stripe,db}));
const packet=(type,object,base={})=>({id:"evt_fixture",api_version:"2026-12-16.endive",livemode:false,type,data:{object},...base});
const send=(event,broken=false)=>{
 const payload=JSON.stringify(event);
 const signature=stripeSdk.webhooks.generateTestHeaderString({payload:broken?payload+" ":payload,secret:signatureSecret});
 return route.POST(new Request(signedRoute,{method:"POST",headers:{"stripe-signature":signature},body:payload}));
};
(async()=>{
 assert.ok(M.calculatorBillingConfig(new Request(signedRoute)));
 const config=M.calculatorBillingConfig(new Request(signedRoute));
 env.VERCEL_ENV="production";assert.equal((await send(packet("checkout.session.completed",session))).status,404);
 env.VERCEL_ENV="development";
 env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY="rk_live_wrong";assert.equal(M.calculatorBillingConfig(new Request(signedRoute)),null);
 env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY=config.stripeKey;
 assert.equal(await M.verifiedCalculatorPrice(stripe,config),990);
 stripeAccount="acct_wrong";await assert.rejects(M.verifiedCalculatorPrice(stripe,config),/account/);stripeAccount="acct_fixture";
 returnedPrice={...price,type:"recurring"};await assert.rejects(M.verifiedCalculatorPrice(stripe,config),/price/);returnedPrice={...price};
 const order={id,createdAt:new Date().toISOString()};
 assert.match((await M.createCalculatorTestSession(stripe,config,order,user)).url,/^https:\/\/checkout.stripe.com/);
 await M.createCalculatorTestSession(stripe,config,order,user);
 returnedSession={...session,status:"open",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"};
 assert.equal((await M.createCalculatorTestSession(stripe,config,{...order,sessionId:session.id},user)).id,session.id);
 returnedSession={...session};
 assert.equal(createCalls.length,2);
 assert.deepEqual(createCalls[0],createCalls[1]);assert.equal(createCalls[0][0].mode,"payment");
 assert.deepEqual(createCalls[0][0].adaptive_pricing,{enabled:false});assert.equal(createCalls[0][0].client_reference_id,id);assert.deepEqual(createCalls[0][0].line_items,[{price:price.id,quantity:1}]);
 assert.equal(createCalls[0][0].success_url,base+"/kalkulator");
 let count=providerCalls;
 assert.equal((await send(packet("checkout.session.completed",session),true)).status,400);
 assert.equal((await send(packet("checkout.session.completed",session,{livemode:true}))).status,200);
 assert.equal((await send(packet("checkout.session.completed",session,{api_version:"2024-06-20"}))).status,503);
 assert.equal(providerCalls,count);
 returnedSession={...session,payment_status:"unpaid"};
 assert.equal((await send(packet("checkout.session.completed",session))).status,200);assert.equal(stored.length,0);
 returnedSession={...session,presentment_details:{presentment_currency:"usd",presentment_amount:1100}};
 assert.equal((await send(packet("checkout.session.completed",session))).status,200);assert.equal(stored.length,0);
 returnedSession={...session};returnedPrice={...price,id:"price_other"};
 assert.equal((await send(packet("checkout.session.async_payment_succeeded",session))).status,200);assert.equal(stored.length,0);
 returnedPrice={...price};
 assert.equal((await send(packet("checkout.session.async_payment_succeeded",session))).status,200);
 assert.equal(stored.at(-1).p_action,"paid");assert.equal(stored.at(-1).p_user,user);assert.equal(stored.at(-1).p_amount,990);
 assert.equal((await send(packet("checkout.session.completed",session))).status,200);assert.deepEqual(stored.at(-1),stored.at(-2));
 const old=stored.length;
 assert.equal((await send(packet("charge.refunded",{...charge,id:"ch_other",amount_refunded:1}))).status,200);assert.equal(stored.length,old);
 assert.equal((await send(packet("charge.refunded",{...charge,amount_refunded:1},{id:"evt_refund"}))).status,200);
 assert.equal(stored.at(-1).p_action,"held");assert.equal(stored.at(-1).p_payment,"pi_fixture");
 assert.equal((await send(packet("charge.dispute.created",{charge:charge.id,payment_intent:intent.id},{id:"evt_dispute"}))).status,200);
 assert.equal(stored.at(-1).p_action,"held");
 returnedCharge={...charge,amount_refunded:1};
 assert.equal((await send(packet("checkout.session.completed",session,{id:"evt_delayed"}))).status,200);
 assert.equal(stored.at(-1).p_action,"held");assert.ok(ownerCalls>0);
 dbFailure=true;
 assert.equal((await send(packet("checkout.session.completed",session,{id:"evt_retry"}))).status,503);
 console.log("Stripe SDK verified real-local signatures; no unsigned/live/unpaid/wrong-SKU grant; exact refund/dispute identity, stable Checkout retry, durable DB error retries.");
})().catch(err=>{console.error(err);process.exitCode=1;});
