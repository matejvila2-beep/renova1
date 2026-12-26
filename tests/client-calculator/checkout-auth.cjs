const assert=require("node:assert/strict");const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const source=readFileSync("app/api/calculator/premium/checkout/route.ts","utf8");
const mod=stripTypeScriptTypes(source).replace(/^import\s[\s\S]*?from "[^"]+";\n/gm,"").replace(/^export /gm,"");
const base="http://127.0.0.1:3000", url=base+"/api/calculator/premium/checkout";
const user="00000000-0000-0000-0000-000000000001";
const order="00000000-0000-0000-0000-000000000002";
let enabled=true, guest=false, role="client", active=false, verified=true, bind=true, provider=0;
const auth={auth:{getUser:async()=>({data:{user:guest?null:{id:user}}})},
 from:()=>({select:()=>({eq:(name,id)=>{assert.equal(name,"id");assert.equal(id,user);return {maybeSingle:async()=>({data:{role}})};}})}),
 rpc:async(name,params)=>{assert.equal(name,"has_client_calculator_premium");assert.equal(params.p_livemode,false);return {data:active};}};
const db={rpc:async(name,params)=>{
 if(name==="reserve_client_calculator_test_order"){
   assert.deepEqual(params,{p_user:user,p_price:"price_fixture",p_amount:990});return {data:{status:"open",id:order}};
 }
 assert.equal(name,"bind_client_calculator_test_session");assert.deepEqual(params,{p_order:order,p_user:user,p_session:"cs_test_fixture"});return {data:bind};
}};
const config={origin:base,database:"http://127.0.0.1:54321",anonKey:"fixture_anon",priceId:"price_fixture"};
const {GET,POST}=new Function("NextResponse","cookies","createServerClient","calculatorBillingConfig","calculatorBillingClients","calculatorPaymentHeaders","verifiedCalculatorPrice","createCalculatorTestSession",mod+"\nreturn {GET,POST};")(
 {json:Response.json.bind(Response)},async()=>({getAll:()=>[],set:()=>{}}),()=>auth,()=>enabled?config:null,()=>({stripe:{},db}),{"Cache-Control":"private, no-store"},
 async()=>{provider++;if(!verified)throw Error();return 990;},async(_,c,o,u)=>{
   provider++;assert.equal(c.priceId,"price_fixture");assert.equal(o.id,order);assert.equal(u,user);
   return {id:"cs_test_fixture",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"};
 });
const get=()=>GET(new Request(url));
const post=(origin=base,body)=>POST(new Request(url,{method:"POST",headers:{origin},body}));
const adaptedPost=()=>POST(new Request(url,{method:"POST",headers:{origin:base,"content-length":"0"},duplex:"half",
  body:new ReadableStream({start(controller){controller.close();}})}));
(async()=>{
 enabled=false;assert.equal((await post()).status,503);assert.deepEqual(await(await get()).json(),{status:"unavailable"});assert.equal(provider,0);
 enabled=true;guest=true;assert.equal((await post()).status,401);assert.equal(provider,0);
 guest=false;role="contractor";assert.deepEqual(await(await get()).json(),{status:"unavailable"});assert.equal((await post()).status,503);assert.equal(provider,0);
 role="client";active=true;assert.equal((await post()).status,409);assert.equal(provider,0);
 active=false;assert.equal((await post("https://else.invalid")).status,403);assert.equal((await post(base,JSON.stringify({price:"price_forged",amount:1,user:"other"}))).status,403);assert.equal(provider,0);
 verified=false;assert.deepEqual(await(await get()).json(),{status:"unavailable"});
 verified=true;const offer=await get();assert.equal(offer.headers.get("cache-control"),"private, no-store");
 assert.deepEqual(await offer.json(),{status:"test",offer:{amountMinor:990,currency:"EUR",accessDays:30}});
 bind=false;assert.equal((await post()).status,409);
 bind=true;const expected={status:"test",url:"https://checkout.stripe.com/c/pay/cs_test_fixture"};
 assert.deepEqual(await(await post()).json(),expected);
 assert.deepEqual(await(await adaptedPost()).json(),expected);
 console.log("Checkout route denies guest/contractor/cross-origin/body override; verifies offer, binds trusted user and reservation before redirect.");
})().catch(err=>{console.error(err);process.exitCode=1;});
