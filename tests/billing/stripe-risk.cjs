const assert=require("node:assert/strict");const {readFileSync}=require("node:fs");const {stripTypeScriptTypes}=require("node:module");
const src=stripTypeScriptTypes(readFileSync("lib/renova-pro-billing-risk.ts","utf8")).replace(/^export /gm,"");
const resolve=new Function(src+"\nreturn resolveProRisk;")();
const start=Math.floor(Date.now()/1000)-60,end=start+3600;
const charge={id:"ch_example",livemode:false,paid:true,currency:"eur",amount:999,refunded:true,amount_refunded:999,customer:"cus_example",payment_intent:"pi_example"};
const dispute={id:"dp_example",livemode:false,charge:charge.id,status:"needs_response",amount:999,currency:"eur"};
const payment={invoice:"in_example",livemode:false,status:"paid",currency:"eur",amount_paid:999,payment:{type:"payment_intent",payment_intent:"pi_example"}};
const line={parent:{type:"subscription_item_details",subscription_item_details:{subscription_item:"si_example",proration:false}},pricing:{price_details:{price:"price_pro"}},period:{start,end}};
const invoice={id:"in_example",livemode:false,status:"paid",currency:"eur",amount_paid:999,customer:"cus_example",parent:{type:"subscription_details",subscription_details:{subscription:"sub_example"}},lines:{has_more:false,data:[line]}};
const sub={id:"sub_example",livemode:false,customer:"cus_example",latest_invoice:"in_example",metadata:{supabase_user_id:"00000000-0000-0000-0000-000000000001",plan:"pro",billing_interval:"month"},items:{has_more:false,data:[{id:"si_example",price:{id:"price_pro"},current_period_start:start,current_period_end:end}]}};
const verify=(type,obj,patch={})=>resolve(type,obj,"price_pro",async path=>{
 if(path==="/v1/charges/ch_example")return patch.charge??charge;
 if(path==="/v1/disputes/dp_example")return patch.dispute??dispute;
 if(path==="/v1/invoices/in_example")return patch.invoice??invoice;
 if(path==="/v1/subscriptions/sub_example")return patch.sub??sub;
 if(path.startsWith("/v1/invoice_payments?")){const p=new URLSearchParams(path.split("?")[1]);assert.equal(p.get("payment[payment_intent]"),"pi_example");assert.equal(p.get("status"),"paid");return patch.payments??{has_more:false,data:[payment]};}
 throw Error(path);
});
(async()=>{
 assert.equal((await verify("charge.refunded",charge)).reason,"full_refund");
 assert.equal((await verify("charge.dispute.created",dispute)).reason,"chargeback");
 assert.equal((await verify("radar.early_fraud_warning.created",{})).kind,"review");
 for(const patch of [
  {charge:{...charge,livemode:true}},{charge:{...charge,amount_refunded:200}},
  {payments:{has_more:true,data:[payment]}},{payments:{has_more:false,data:[payment,payment]}},
  {payments:{has_more:false,data:[]}},{invoice:{...invoice,customer:"cus_other"}},
  {invoice:{...invoice,parent:{type:"quote_details"}}},{invoice:{...invoice,lines:{has_more:false,data:[{...line,period:{start:start-50,end}}]}}},
  {sub:{...sub,latest_invoice:"in_new"}},{sub:{...sub,metadata:{...sub.metadata,plan:"other"}}}])
   assert.equal((await verify("charge.refunded",charge,patch)).kind,"review");
 assert.equal((await verify("charge.dispute.created",dispute,{dispute:{...dispute,status:"won"}})).kind,"review");
 console.log("Risk identity tests passed: verified full refund and dispute only; cross-mode, shared, partial, unrelated and old invoice ignored for holds.");
})().catch(err=>{console.error(err);process.exitCode=1;});
