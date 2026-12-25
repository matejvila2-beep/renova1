import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { processStripeConnectEvent } from "@/lib/stripe-connect-webhook";

export const runtime = "nodejs";

function verifyStripeSignature(payload: string, header: string, secret: string) {
  const parts = header.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || signatures.length === 0 || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest("hex");
  return signatures.some((signature) => {
    try {
      const a = Buffer.from(expected, "hex");
      const b = Buffer.from(signature, "hex");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch { return false; }
  });
}

async function stripeGet(path: string, key: string) {
  const response = await fetch("https://api.stripe.com" + path, {
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error?.message || "Stripe API request failed");
  return result;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeKeyRaw = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY2;
  const stripeKey = stripeKeyRaw?.trim().replace(/^["']|["']$/g, "");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!webhookSecret || !stripeKey || !supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "Webhook nije konfiguriran." }, { status: 503 });
  }
  if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Neispravan Stripe potpis." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    const object = event?.data?.object || {};
    const oneOffProduct = object?.metadata?.renova_product === "external_quote_analysis";
    if (oneOffProduct) {
      const purchaseId = String(object?.metadata?.purchase_id || "");
      const quoteId = String(object?.metadata?.quote_id || "");
      const clientId = String(object?.metadata?.user_id || "");
      const eventType = String(event?.type || "");
      if (!/^[0-9a-f-]{36}$/i.test(purchaseId) || !/^[0-9a-f-]{36}$/i.test(quoteId)
        || !/^[0-9a-f-]{36}$/i.test(clientId) || object?.client_reference_id !== clientId) {
        return NextResponse.json({ error: "Jednokratna kupnja nema valjane RENOVA podatke." }, { status: 400 });
      }
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
      if (!serviceKey) return NextResponse.json({ error: "Webhook baza nije konfigurirana." }, { status: 503 });
      const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: purchase, error: purchaseError } = await admin.from("external_quote_analysis_purchases")
        .select("id,client_id,external_quote_id,amount_eur,status")
        .eq("id", purchaseId).eq("client_id", clientId).eq("external_quote_id", quoteId).maybeSingle();
      if (purchaseError) throw purchaseError;
      if (!purchase) return NextResponse.json({ error: "Kupnja nije pronađena." }, { status: 404 });
      if (eventType === "checkout.session.completed" || eventType === "checkout.session.async_payment_succeeded") {
        if (object?.payment_status === "paid") {
          if (Number(object?.amount_total) !== 299 || String(object?.currency || "").toLowerCase() !== "eur") {
            return NextResponse.json({ error: "Iznos jednokratne RENOVA kupnje ne odgovara očekivanoj cijeni." }, { status: 400 });
          }
          const paymentIntent = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id || null;
          if (purchase.status === "pending") {
            const paidAt = new Date().toISOString();
            const { error } = await admin.from("external_quote_analysis_purchases").update({
              status: "paid", stripe_payment_intent_id: paymentIntent, stripe_event_id: String(event.id),
              paid_at: paidAt, updated_at: paidAt,
            }).eq("id", purchaseId).eq("status", "pending");
            if (error) throw error;
          }
          // Record the actual Stripe processing fee from the balance transaction when available.
          // A fee in another settlement currency is deliberately left blank rather than mislabelled as EUR.
          if (paymentIntent) {
            try {
              const intent = await stripeGet("/v1/payment_intents/" + encodeURIComponent(paymentIntent) + "?expand[]=latest_charge.balance_transaction", stripeKey);
              const charge = typeof intent?.latest_charge === "object" ? intent.latest_charge : null;
              const balance = typeof charge?.balance_transaction === "object" ? charge.balance_transaction : null;
              if (balance && String(balance.currency || "").toLowerCase() === "eur" && Number.isFinite(Number(balance.fee)) && Number.isFinite(Number(balance.net))) {
                const feeEur = Number(balance.fee) / 100;
                const netEur = Number(balance.net) / 100;
                const { error: feeError } = await admin.from("external_quote_analysis_purchases").update({
                  stripe_fee_eur: feeEur, stripe_net_after_fee_eur: netEur,
                  stripe_fee_currency: "eur", stripe_fee_recorded_at: new Date().toISOString(),
                }).eq("id", purchaseId);
                if (feeError) throw feeError;
              }
            } catch (feeError) {
              // Payment entitlement must not be withheld because a separate fee lookup is temporarily unavailable.
              console.error("RENOVA could not record Stripe balance fee", feeError);
            }
          }
        }
      } else if (eventType === "checkout.session.async_payment_failed" || eventType === "checkout.session.expired") {
        const { error } = await admin.from("external_quote_analysis_purchases").update({
          status: eventType === "checkout.session.expired" ? "expired" : "failed",
          stripe_event_id: String(event.id), updated_at: new Date().toISOString(),
        }).eq("id", purchaseId).eq("status", "pending");
        if (error) throw error;
      }
      return NextResponse.json({ received: true });
    }
    const hasRenovaPaymentId = typeof object?.metadata?.renova_payment_id === "string"
      && object.metadata.renova_payment_id.length > 0;
    if (event?.type === "charge.refunded" && object?.refunded === true && object?.payment_intent) {
      const intentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (intentId) {
        const intent = await stripeGet("/v1/payment_intents/" + encodeURIComponent(intentId), stripeKey);
        if (intent?.metadata?.renova_product === "external_quote_analysis") {
          const purchaseId = String(intent?.metadata?.purchase_id || "");
          const clientId = String(intent?.metadata?.user_id || "");
          const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
          if (!serviceKey) return NextResponse.json({ error: "Webhook baza nije konfigurirana." }, { status: 503 });
          const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
          const { error } = await admin.from("external_quote_analysis_purchases").update({
            status: "refunded", stripe_event_id: String(event.id), updated_at: new Date().toISOString(),
          }).eq("id", purchaseId).eq("client_id", clientId).in("status", ["paid", "processing", "completed", "analysis_failed"]);
          if (error) throw error;
          return NextResponse.json({ received: true });
        }
      }
    }
    const connectPaymentEventTypes = [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "checkout.session.expired",
      "payment_intent.succeeded",
    ];
    const connectChargeEventTypes = [
      "charge.refunded",
      "refund.created",
      "refund.updated",
      "refund.failed",
      "charge.dispute.created",
      "charge.dispute.closed",
    ];
    // This endpoint also handles RENOVA contractor subscriptions. Never consume a
    // subscription Checkout event as a marketplace payment event.
    if ((connectPaymentEventTypes.includes(String(event?.type || "")) && hasRenovaPaymentId)
      || connectChargeEventTypes.includes(String(event?.type || ""))) {
      await processStripeConnectEvent(event);
      return NextResponse.json({ received: true });
    }
    let subscriptionId: string | null = null;
    if (event.type === "checkout.session.completed") {
      subscriptionId = typeof object.subscription === "string" ? object.subscription : object.subscription?.id || null;
    } else if (event.type.startsWith("customer.subscription.")) {
      subscriptionId = object.id || null;
    } else if (event.type.startsWith("invoice.")) {
      subscriptionId = typeof object.subscription === "string"
        ? object.subscription
        : object.parent?.subscription_details?.subscription || object.lines?.data?.[0]?.parent?.subscription_item_details?.subscription || null;
    }

    const db = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (subscriptionId) {
      const subscription = await stripeGet(`/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, stripeKey);
      const contractorId = subscription?.metadata?.supabase_user_id;
      const plan = subscription?.metadata?.plan;
      const interval = subscription?.metadata?.billing_interval;
      if (!contractorId || !["start", "pro", "business"].includes(plan) || !["month", "year"].includes(interval)) {
        console.error("RENOVA webhook missing or invalid subscription metadata", subscriptionId);
        return NextResponse.json({ error: "Pretplata nema valjane RENOVA metapodatke." }, { status: 400 });
      }
      const rawStatus = String(subscription.status || "incomplete");
      const status = ["active", "trialing", "past_due", "incomplete", "unpaid", "canceled"].includes(rawStatus) ? rawStatus : "incomplete";
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id || null;
      const periodStart = subscription.current_period_start ? new Date(subscription.current_period_start * 1000).toISOString() : null;
      const periodEnd = subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null;
      const { error } = await db.rpc("process_renova_stripe_event", {
        p_webhook_secret: webhookSecret,
        p_event_id: String(event.id),
        p_event_type: String(event.type || "unknown"),
        p_subscription_id: subscription.id,
        p_contractor_id: contractorId,
        p_plan: plan,
        p_interval: interval,
        p_status: status,
        p_customer_id: customerId,
        p_period_start: periodStart,
        p_period_end: periodEnd,
        p_cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      });
      if (error) throw error;
    } else {
      const { error } = await db.rpc("process_renova_stripe_event", {
        p_webhook_secret: webhookSecret,
        p_event_id: String(event.id),
        p_event_type: String(event.type || "unknown"),
        p_subscription_id: null,
        p_contractor_id: null,
        p_plan: null,
        p_interval: null,
        p_status: null,
        p_customer_id: null,
        p_period_start: null,
        p_period_end: null,
        p_cancel_at_period_end: false,
      });
      if (error) throw error;
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("RENOVA Stripe webhook processing failed", error);
    return NextResponse.json({ error: "Webhook obrada nije uspjela." }, { status: 500 });
  }
}
