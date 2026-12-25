import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getBillingPilot } from "@/lib/renova-billing-pilot";

export const runtime = "nodejs";

function verifyStripeSignature(payload: string, header: string, secret: string) {
  const parts = header.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || !Number.isSafeInteger(Number(timestamp)) || signatures.length === 0 || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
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
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": "2026-12-16.endive" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error?.message || "Stripe API request failed");
  return result;
}

export async function POST(request: Request) {
  const pilot = getBillingPilot(request);
  if (!pilot) return NextResponse.json({ error: "Webhook nije konfiguriran." }, { status: 503 });
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  const { webhookSecret, key: stripeKey, supabaseUrl, serviceKey } = pilot;
  if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Neispravan Stripe potpis." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event?.livemode !== false || typeof event?.id !== "string" || typeof event?.type !== "string") {
      return NextResponse.json({ error: "Očekivan je testni Stripe događaj." }, { status: 400 });
    }
    const handled = ["checkout.session.completed","checkout.session.async_payment_succeeded","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed"];
    if (!handled.includes(event.type)) return NextResponse.json({ received: true, ignored: true });
    const object = event?.data?.object || {};
    let subscriptionId: string | null = null;
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      if (object.mode !== "subscription" || object.payment_status !== "paid") return NextResponse.json({ received: true, ignored: true });
      subscriptionId = typeof object.subscription === "string" ? object.subscription : object.subscription?.id || null;
    } else if (event.type.startsWith("customer.subscription.")) {
      subscriptionId = object.id || null;
    } else if (event.type.startsWith("invoice.")) {
      subscriptionId = typeof object.subscription === "string"
        ? object.subscription
        : object.parent?.subscription_details?.subscription || object.lines?.data?.[0]?.parent?.subscription_item_details?.subscription || null;
    }

    const observedAt = new Date().toISOString();
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (subscriptionId) {
      const subscription = await stripeGet(`/v1/subscriptions/${encodeURIComponent(subscriptionId)}?expand%5B%5D=latest_invoice`, stripeKey);
      const contractorId = subscription?.metadata?.supabase_user_id;
      const plan = subscription?.metadata?.plan;
      const interval = subscription?.metadata?.billing_interval;
      const items = subscription?.items?.data;
      if (subscription?.livemode !== false || !contractorId || plan !== "pro" || interval !== "month" || !Array.isArray(items) || items.length !== 1 || items[0]?.price?.id !== pilot.price) {
        console.error("RENOVA webhook missing or invalid subscription metadata", subscriptionId);
        return NextResponse.json({ error: "Pretplata nema valjane RENOVA metapodatke." }, { status: 400 });
      }
      const rawStatus = String(subscription.status || "incomplete");
      const latestInvoice = subscription.latest_invoice;
      const verifiedPayment = latestInvoice?.livemode === false && latestInvoice?.status === "paid" &&
        latestInvoice?.currency === "eur" && Number.isSafeInteger(latestInvoice.amount_paid) && latestInvoice.amount_paid > 0;
      const status = rawStatus === "active" && !verifiedPayment ? "incomplete" : ["active", "trialing", "past_due", "incomplete", "unpaid", "canceled"].includes(rawStatus) ? rawStatus : "incomplete";
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id || null;
      const start = items[0]?.current_period_start ?? subscription.current_period_start;
      const end = items[0]?.current_period_end ?? subscription.current_period_end;
      const periodStart = Number.isSafeInteger(start) ? new Date(start * 1000).toISOString() : null;
      const periodEnd = Number.isSafeInteger(end) ? new Date(end * 1000).toISOString() : null;
      const { error } = await db.rpc("record_renova_pro_subscription", {
        p_event_id: event.id,
        p_event_type: event.type,
        p_subscription_id: subscription.id,
        p_contractor_id: contractorId,
        p_status: status,
        p_customer_id: customerId,
        p_period_start: periodStart,
        p_period_end: periodEnd,
        p_cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
        p_livemode: false,
        p_observed_at: observedAt,
      });
      if (error) throw error;
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("RENOVA Stripe webhook processing failed");
    return NextResponse.json({ error: "Webhook obrada nije uspjela." }, { status: 500 });
  }
}
