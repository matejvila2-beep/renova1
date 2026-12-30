import {createClient} from "@supabase/supabase-js";
import {getBillingPilot} from "./renova-billing-pilot";
type Pilot=NonNullable<ReturnType<typeof getBillingPilot>>;
type Assessment={outcome:string;plan:"pro"|"premium";interval:"year"|"month"};

// Only called *after* verifying Stripe's signature, fetching and cross-checking
// current test subscription, invoice, payment and charge via inspectBillingTest.
// No user-controlled callback or generic write; RPC only addresses the short-lived
// dummy namespace with a pre-bound Checkout. No ordinary accounts are eligible.
export async function receiveTest(pilot:Pilot,event:any,sub:any,check:Assessment,observed:number){
 if(sub?.metadata?.renova_qa_probe!=="bound_test_326")return;
 if(process.env.VERCEL_ENV!=="preview"||!pilot.key.match(/^(sk|rk)_test_/)||
    event.livemode!==false||sub.livemode!==false||event.data.object.livemode!==false||
    sub.items?.data?.length!==1||!Number.isSafeInteger(event.created))throw Error("Not sandbox");
 if(check.outcome==="stale")return;
 const obj=event.data.object,m=sub.metadata,item=sub.items.data[0],inv=sub.latest_invoice;
 const checkout=event.type==="checkout.session.completed";
 if(!["checkout.session.completed","customer.subscription.deleted","customer.subscription.updated","customer.subscription.created","charge.refunded","invoice.paid","invoice.payment_failed"].includes(event.type))return;
 if(checkout&&(!obj.id.startsWith("cs_test_")||obj.payment_status!=="paid"||obj.mode!=="subscription"||obj.client_reference_id!==m.supabase_user_id))throw Error("Not paid Checkout");
 if(!["paid","paid_until_end","reversed","ended","not_confirmed"].includes(check.outcome))throw Error("Unknown state");
 const paid=["paid","paid_until_end","reversed"].includes(check.outcome);
 if(inv?.livemode!==false||item.price?.livemode!==false||typeof sub.customer!=="string"||
   !Number.isSafeInteger(item.current_period_start)||!Number.isSafeInteger(item.current_period_end)||
   (paid && (inv.amount_paid!==item.price.unit_amount||inv.status!=="paid")))throw Error("Test mismatch");
 const db=createClient(pilot.supabaseUrl,pilot.serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error,data}=await db.rpc("renovaqa326_receive",{p:{
   provenance:"signed_provider_event",event_type:event.type,livemode:false,event_id:event.id,event_created:event.created,
   observed_ms:observed,binding_id:m.renova_binding_id,user_id:m.supabase_user_id,role:m.role,plan:check.plan,
   billing_interval:check.interval,price_id:item.price.id,currency:inv.currency,amount_cents:item.price.unit_amount,
   session_id:checkout?obj.id:null,subscription_id:sub.id,customer_id:sub.customer,invoice_id:inv.id,status:sub.status,
   checkout_paid:checkout,invoice_paid:paid,invoice_amount_paid:inv.amount_paid,
   period_start:new Date(item.current_period_start*1000).toISOString(),period_end:new Date(item.current_period_end*1000).toISOString(),
   full_refund:check.outcome==="reversed",disputed:false,cancel_at_period_end:check.outcome==="paid_until_end"
 }});
 if(error||!data?.outcome){console.warn("RENOVA linked QA RPC",/^[A-Z0-9]{4,12}$/.test(error?.code||"")?error?.code:"unknown");throw Error("Test reconciliation failed");}
 console.info("RENOVA linked QA",check.plan,check.interval,event.type,data.outcome);
}
