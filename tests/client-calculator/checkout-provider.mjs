// Minimal Stripe protocol fixture, localhost only. No account credentials or connectivity.
import {createServer} from "node:http";
import assert from "node:assert/strict";
assert.equal(process.env.GITHUB_ACTIONS,"true");
const price={id:"price_fixture",object:"price",product:"prod_fixture",livemode:false,active:true,type:"one_time",
 billing_scheme:"per_unit",currency:"eur",unit_amount:990};
const sessions=new Map(),idempotency=new Map();
const intentId="pi_fixture",chargeId="ch_fixture",sessionId="cs_test_fixture";
let status="open",amountRefunded=0;
createServer(async(req,res)=>{
 const send=(code,payload)=>{res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(payload));};
 const url=new URL(req.url,"http://127.0.0.1:18765");
 try{
  if(url.pathname==="/ready")return send(200,{ok:true});
  if(url.pathname==="/fixture"&&req.method==="POST"){
   status=url.searchParams.get("state");
   amountRefunded=status==="refund"?100:0;
   return send(200,{ok:true,creates:idempotency.size});
  }
  assert.equal(req.headers.authorization,"Bearer rk_test_fixture");
  if(url.pathname==="/v1/account")return send(200,{object:"account",id:"acct_fixture"});
  if(url.pathname==="/v1/prices/price_fixture")return send(200,price);
  const known=sessions.get(sessionId);
  const publicSession=()=>{
   if(!known)return null;
   const complete=status!=="open";
   return {...known, status:complete?"complete":"open",payment_status:["paid","refund"].includes(status)?"paid":"unpaid",
    payment_intent:complete?intentId:null,url:complete?null:known.url};
  };
  if(url.pathname==="/v1/checkout/sessions"&&req.method==="POST"){
   let body="";for await(const chunk of req)body+=chunk;
   const p=new URLSearchParams(body);
   const id=p.get("client_reference_id"),key=req.headers["idempotency-key"];
   assert.equal(key,"renova-calculator-sandbox:"+id);
   if(idempotency.has(key))return send(200,idempotency.get(key));
   assert.match(id,/^[a-f0-9-]{36}$/);
   assert.equal(p.get("mode"),"payment");assert.equal(p.get("adaptive_pricing[enabled]"),"false");assert.equal(p.get("line_items[0][price]"),price.id);
   assert.equal(p.get("line_items[0][quantity]"),"1");assert.equal(p.get("success_url"),"http://127.0.0.1:3000/kalkulator");
   const metadata={flow:p.get("metadata[flow]"),order:p.get("metadata[order]")};
   assert.equal(metadata.flow,"renova_calculator_preview_v1");assert.equal(metadata.order,id);
   assert.equal(p.get("payment_intent_data[metadata][order]"),id);
   assert.ok(p.get("customer")==null&&p.get("customer_email")==null);
   const created={id:sessionId,object:"checkout.session",livemode:false,mode:"payment",client_reference_id:id,metadata,
    amount_total:990,amount_subtotal:990,currency:"eur",status:"open",payment_status:"unpaid",payment_intent:null,
    url:"https://checkout.stripe.com/c/pay/cs_test_fixture"};
   idempotency.set(key,created);sessions.set(sessionId,created);
   return send(200,created);
  }
  if(url.pathname==="/v1/checkout/sessions"&&url.searchParams.get("payment_intent")===intentId){
   return send(200,{object:"list",has_more:false,data:known?[publicSession()]:[]});
  }
  if(url.pathname==="/v1/checkout/sessions/"+sessionId&&known)return send(200,publicSession());
  if(url.pathname==="/v1/checkout/sessions/"+sessionId+"/line_items"&&known){
   return send(200,{object:"list",has_more:false,data:[{quantity:1,currency:"eur",amount_total:990,price}]});
  }
  if(url.pathname==="/v1/payment_intents/"+intentId&&known){
   return send(200,{id:intentId,object:"payment_intent",livemode:false,status:"succeeded",metadata:known.metadata,currency:"eur",
    amount_received:990,latest_charge:{id:chargeId,object:"charge",livemode:false,paid:true,captured:true,
     amount_captured:990,currency:"eur",payment_intent:intentId,amount_refunded:amountRefunded,disputed:false,refunded:false}});
  }
  return send(404,{error:{type:"invalid_request_error",message:"Unsupported synthetic route"}});
 }catch(err){
  console.error("Synthetic Stripe request did not match contract",err.message);
  return send(500,{error:{type:"api_error",message:"Unexpected synthetic request"}});
 }
}).listen(18765,"127.0.0.1");
