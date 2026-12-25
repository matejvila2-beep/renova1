// Resolve the Endive charge -> PaymentIntent -> paid InvoicePayment -> invoice -> subscription chain.
// Reject ambiguous or unsupported shapes for operator review rather than touching any entitlement.
type StripeRead = (path: string) => Promise<any>;
const id = (value: any, prefix: string) => {
  const clean = typeof value === "string" ? value : value?.id;
  return typeof clean === "string" && new RegExp("^" + prefix + "_[A-Za-z0-9]+$").test(clean) ? clean : null;
};
export const RISK_EVENTS = ["charge.refunded","charge.dispute.created","radar.early_fraud_warning.created"] as const;

export async function resolveProRisk(eventType: string, object: any, expectedPrice: string, read: StripeRead) {
  const noHold = (reason: string) => ({ kind: "review", reason } as const);
  // A fraud warning is not a chargeback. Partial refunds also require a policy/operator decision.
  if (eventType === "radar.early_fraud_warning.created") return noHold("fraud_warning");
  const isRefund = eventType === "charge.refunded";
  if (!isRefund && eventType !== "charge.dispute.created") return noHold("unsupported_event");
  const chargeId = id(isRefund ? object?.id : object?.charge, "ch");
  if (!chargeId) return noHold("charge_id_missing");
  if (!isRefund) {
    const disputeId = id(object?.id,"dp");
    if (!disputeId) return noHold("dispute_id_missing");
    const dispute = await read("/v1/disputes/" + disputeId);
    if (dispute?.id !== disputeId || dispute.livemode !== false || id(dispute.charge,"ch") !== chargeId ||
        !["needs_response","under_review","lost"].includes(dispute.status) ||
        !Number.isSafeInteger(dispute.amount) || dispute.amount <= 0 || dispute.currency !== "eur")
      return noHold("dispute_not_chargeback");
  }
  const charge = await read("/v1/charges/" + chargeId);
  if (charge?.id !== chargeId || charge.livemode !== false || charge.paid !== true ||
      charge.currency !== "eur" || !Number.isSafeInteger(charge.amount) || charge.amount <= 0)
    return noHold("charge_not_paid");
  if (isRefund && (charge.refunded !== true || charge.amount_refunded !== charge.amount))
    return noHold("partial_or_pending_refund");
  const customerId = id(charge.customer,"cus"), paymentIntent = id(charge.payment_intent,"pi");
  if (!customerId || !paymentIntent ||
      (object?.payment_intent != null && id(object.payment_intent,"pi") !== paymentIntent))
    return noHold("payment_identity_mismatch");
  const params = new URLSearchParams({"payment[type]":"payment_intent", "payment[payment_intent]":paymentIntent, status:"paid",limit:"2"});
  const payments = await read("/v1/invoice_payments?" + params.toString());
  // Shared PaymentIntents and truncated results are routed to review: never guess which invoice to hold.
  if (payments?.has_more !== false || !Array.isArray(payments.data) || payments.data.length !== 1)
    return noHold("unmapped_or_ambiguous_payment");
  const payment = payments.data[0], invoiceId = id(payment?.invoice,"in");
  if (!invoiceId || payment.livemode !== false || payment.status !== "paid" || payment.currency !== "eur" ||
      payment.payment?.type !== "payment_intent" || id(payment.payment.payment_intent,"pi") !== paymentIntent ||
      payment.amount_paid !== charge.amount) return noHold("invoice_payment_mismatch");
  const invoice = await read("/v1/invoices/" + invoiceId);
  const subscriptionId = id(invoice?.parent?.subscription_details?.subscription,"sub");
  if (invoice?.id !== invoiceId || invoice.livemode !== false || invoice.status !== "paid" ||
      invoice.currency !== "eur" || invoice.amount_paid !== payment.amount_paid || id(invoice.customer,"cus") !== customerId ||
      invoice.parent?.type !== "subscription_details" || !subscriptionId) return noHold("not_pro_subscription_invoice");
  const subscription = await read("/v1/subscriptions/" + subscriptionId);
  const item = subscription?.items?.data?.[0], itemId = id(item?.id,"si"), contractorId = subscription?.metadata?.supabase_user_id;
  if (subscription?.id !== subscriptionId || subscription.livemode !== false ||
      id(subscription.latest_invoice,"in") !== invoiceId || id(subscription.customer,"cus") !== customerId ||
      subscription.metadata?.plan !== "pro" || subscription.metadata?.billing_interval !== "month" ||
      typeof contractorId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(contractorId) ||
      subscription.items?.has_more !== false || subscription.items?.data?.length !== 1 ||
      !itemId || id(item.price,"price") !== expectedPrice)
    return noHold("not_current_pro_subscription");
  const start = item.current_period_start, end = item.current_period_end;
  const lines = invoice.lines?.data, line = lines?.[0];
  const details = line?.parent?.subscription_item_details;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start <= 0 || end <= start || end <= Date.now()/1000 ||
      invoice.lines?.has_more !== false || !Array.isArray(lines) || lines.length !== 1 ||
      line.parent?.type !== "subscription_item_details" || id(details?.subscription_item,"si") !== itemId ||
      details?.proration !== false || id(line.pricing?.price_details?.price,"price") !== expectedPrice ||
      line.period?.start !== start || line.period?.end !== end) return noHold("period_or_invoice_lines_mismatch");
  return { kind:"hold", contractorId, customerId, subscriptionId, invoiceId, chargeId,
    periodStart:new Date(start*1000).toISOString(), periodEnd:new Date(end*1000).toISOString(),
    reason:isRefund?"full_refund":"chargeback" } as const;
}
