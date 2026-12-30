// Isolated preview only: verifies signed deliveries for the new synthetic
// catalog. No database or entitlement writes. Never grant from metadata.
type Read = (path: string) => Promise<any>;
const plans = {
  premium: { role: "client", month: 999, year: 7999 },
  pro: { role: "contractor", month: 1999, year: 19990 },
} as const;
const objectId = (v: any) => typeof v === "string" ? v : v?.id;
const testObject = (o: any, id?: string) => o?.livemode === false && (!id || id === o.id);
const single = (xs: any) => xs?.has_more === false && xs?.data?.length === 1 ? xs.data[0] : null;
const sandboxId = (v: unknown) => typeof v === "string" && /^32[45]00000-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);

export async function inspectBillingTest(
 event: {id:string;type:string;data:{object:unknown};livemode:boolean},
 sub:any, read:Read
){
 const item=single(sub?.items), price=item?.price, meta=sub?.metadata;
 if(price?.metadata?.scope!=="renova_324_test")return null;
 const plan=meta?.plan, interval=meta?.billing_interval;
 if(event.livemode!==false || !testObject(sub) || !testObject(price) ||
    !sandboxId(meta?.supabase_user_id)||!sandboxId(meta?.renova_binding_id)||
    (plan!=="premium"&&plan!=="pro") || (interval!=="month"&&interval!=="year"))
   throw new Error("Unrecognized sandbox binding");
 const spec=plans[plan as keyof typeof plans], amount=spec[interval as "month"|"year"];
 if(meta.role!==spec.role || price.metadata.role!==spec.role || price.metadata.plan!==plan ||
    price.metadata.billing_interval!==interval || item.quantity!==1 || price.type!=="recurring" ||
    price.lookup_key!=="renova_324_"+plan+"_"+interval+"_eur" ||
    price.currency!=="eur" || price.unit_amount!==amount || price.recurring?.interval!==interval ||
    price.recurring?.interval_count!==1 || price.recurring?.usage_type!=="licensed")
   throw new Error("Catalog mismatch");
 const invoice=sub.latest_invoice, customer=objectId(sub.customer);
 if(!customer || !testObject(invoice) || invoice.currency!=="eur" ||
    objectId(invoice.customer)!==customer || objectId(invoice.parent?.subscription_details?.subscription)!==sub.id)
   throw new Error("Invoice mismatch");
 const obj=event.data.object as any;
 if(!testObject(obj)) throw new Error("Not a test event object");
 if(event.type.startsWith("checkout.session.")){
   if(!/^cs_test_[a-zA-Z0-9_]+$/.test(obj.id))throw new Error("Missing test checkout");
   const cs=await read("/v1/checkout/sessions/"+obj.id);
   if(!testObject(cs,obj.id)||cs.client_reference_id!==meta.supabase_user_id||objectId(cs.subscription)!==sub.id||
     objectId(cs.customer)!==customer||cs.status!=="complete"||cs.payment_status!=="paid"||
     cs.currency!=="eur"||cs.amount_total!==amount||cs.mode!=="subscription"||
     ["plan","role","supabase_user_id","billing_interval","renova_binding_id"].some(k=>cs.metadata?.[k]!==meta[k]))
     throw new Error("Unverified checkout");
 }else if(event.type.startsWith("invoice.")&&invoice.id!==obj.id)return {outcome:"stale",plan,interval};
 else if(event.type.startsWith("customer.subscription.")&&obj.id!==sub.id)throw new Error("Subscription mismatch");
 if(["canceled","incomplete_expired"].includes(sub.status))return {outcome:"ended",plan,interval};
 const line=single(invoice.lines);
 const paid=sub.status==="active"&&invoice.status==="paid"&&invoice.amount_paid===amount&&
    invoice.total===amount&&invoice.amount_due===amount&&invoice.amount_remaining===0&&
    line?.quantity===1&&line.amount===amount&&line.currency==="eur"&&line.period?.start===item.current_period_start&&
    line.period?.end===item.current_period_end&&item.current_period_start<=Date.now()/1000&&
    item.current_period_end>Date.now()/1000&&objectId(line.pricing?.price_details?.price)===price.id;
 if(!paid)return {outcome:"not_confirmed",plan,interval};
 // Paid invoice alone cannot establish that its card payment wasn't refunded.
 const payment=single(await read("/v1/invoice_payments?invoice="+encodeURIComponent(invoice.id)+"&status=paid&limit=2"));
 const intentId=objectId(payment?.payment?.payment_intent);
 if(!testObject(payment)||payment.status!=="paid"||payment.amount_paid!==amount||payment.currency!=="eur"||
    objectId(payment.invoice)!==invoice.id||!/^pi_[a-zA-Z0-9]+$/.test(intentId))throw new Error("Unverified payment");
 const pi=await read("/v1/payment_intents/"+intentId), chargeId=objectId(pi.latest_charge);
 if(!testObject(pi,intentId)||pi.status!=="succeeded"||pi.currency!=="eur"||
    pi.amount_received!==amount||objectId(pi.customer)!==customer||!/^ch_[a-zA-Z0-9]+$/.test(chargeId))
   throw new Error("Unverified payment intent");
 const charge=await read("/v1/charges/"+chargeId);
 if(!testObject(charge,chargeId)||!charge.paid||!charge.captured||charge.status!=="succeeded"||
    charge.amount!==amount||charge.amount_captured!==amount||charge.currency!=="eur"||
    objectId(charge.customer)!==customer||objectId(charge.payment_intent)!==intentId||
    !Number.isInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>amount)
   throw new Error("Unverified charge");
 if(event.type==="charge.refunded"&&chargeId!==obj.id)throw new Error("Different charge");
 const outcome=charge.disputed||charge.refunded||charge.amount_refunded===amount?"reversed":
   sub.cancel_at_period_end||sub.cancel_at===item.current_period_end?"paid_until_end":"paid";
 return {outcome,plan,interval};
}
