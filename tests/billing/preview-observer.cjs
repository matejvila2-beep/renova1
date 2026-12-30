const assert=require("node:assert/strict"),{stripTypeScriptTypes}=require("node:module"),fs=require("node:fs");
const code=stripTypeScriptTypes(fs.readFileSync("lib/renova-billing-observer.ts","utf8")).replace(/^export /gm,"");
const inspect=new Function(code+"\nreturn inspectBillingTest;")();
const test={livemode:false};
const one=o=>({has_more:false,data:[o]});
const C="cus_QA",I="in_QA",S="sub_QA",P="price_QA",PI="pi_QA",H="ch_QA",CS="cs_test_QA";
async function exercise(role,plan,interval,amount){
 const meta={supabase_user_id:"32500000-5b13-4029-a65c-1234fedcba91",renova_binding_id:"32500000-3b21-4ffd-bcde-1234fedcba91",role,plan,billing_interval:interval};
 const price={...test,id:P,metadata:{...meta,scope:"renova_324_test"},unit_amount:amount,currency:"eur",lookup_key:"renova_324_"+plan+"_"+interval+"_eur",type:"recurring",recurring:{interval,interval_count:1,usage_type:"licensed"}};
 const period={start:Math.floor(Date.now()/1000)-10,end:Math.floor(Date.now()/1000)+3600};
 const inv={...test,id:I,currency:"eur",status:"paid",amount_paid:amount,amount_remaining:0,amount_due:amount,total:amount,parent:{subscription_details:{subscription:S}},customer:C,lines:one({quantity:1,amount,currency:"eur",period,pricing:{price_details:{price:P}}})};
 const sub={...test,id:S,status:"active",metadata:meta,customer:C,items:one({price,current_period_start:period.start,current_period_end:period.end,quantity:1}),latest_invoice:inv};
 const cs={...test,id:CS,mode:"subscription",payment_status:"paid",status:"complete",currency:"eur",subscription:S,customer:C,client_reference_id:meta.supabase_user_id,metadata:meta,amount_total:amount};
 const charge={...test,id:H,customer:C,amount,currency:"eur",amount_captured:amount,amount_refunded:0,payment_intent:PI,status:"succeeded",paid:true,captured:true};
 const results={
  ["/v1/checkout/sessions/"+CS]:cs,
  ["/v1/invoice_payments?invoice="+I+"&status=paid&limit=2"]:one({...test,invoice:I,payment:{payment_intent:PI},amount_paid:amount,currency:"eur",status:"paid"}),
  ["/v1/payment_intents/"+PI]:{...test,id:PI,status:"succeeded",currency:"eur",customer:C,latest_charge:H,amount_received:amount},
  ["/v1/charges/"+H]:charge
 };
 const go=(type="checkout.session.completed",obj=cs)=>inspect({...test,id:"evt_QA",type,data:{object:obj}},sub,async path=>{assert.ok(results[path]);return results[path]});
 const original=meta.supabase_user_id;meta.supabase_user_id="ffffffff-5b13-4029-a65c-1234fedcba91";await assert.rejects(go(),/Unrecognized sandbox binding/);meta.supabase_user_id=original;
 assert.equal((await go()).outcome,"paid");
 assert.equal((await go("invoice.paid",inv)).outcome,"paid");
 sub.cancel_at_period_end=true;assert.equal((await go()).outcome,"paid_until_end");
 charge.amount_refunded=amount;assert.equal((await go("charge.refunded",charge)).outcome,"reversed");
 charge.amount_refunded=0;charge.livemode=true;await assert.rejects(go());charge.livemode=false;
 inv.amount_paid=0;assert.equal((await go()).outcome,"not_confirmed");inv.amount_paid=amount;
 price.unit_amount++;await assert.rejects(go());price.unit_amount--;
 cs.client_reference_id="another";await assert.rejects(go());cs.client_reference_id=meta.supabase_user_id;
 sub.status="canceled";assert.equal((await go("customer.subscription.deleted",sub)).outcome,"ended");
 delete price.metadata.scope;assert.equal(await go(),null);
}
(async()=>{for(const t of [["client","premium","month",999],["client","premium","year",7999],["contractor","pro","month",1999],["contractor","pro","year",19990]])await exercise(...t);console.log("PASS isolated 4-price test receipt lifecycle; no writes.");})().catch(err=>{console.error(err);process.exitCode=1;});
