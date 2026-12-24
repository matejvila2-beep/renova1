import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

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
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!webhookSecret || !stripeKey || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Webhook nije konfiguriran." }, { status: 503 });
  }
  if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Neispravan Stripe potpis." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    const object = event?.data?.object || {};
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

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (subscriptionId) {
      const subscription = await stripeGet(`/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, stripeKey);
      const contractorId = subscription?.metadata?.supabase_user_id;
      const planValue = subscription?.metadata?.plan;
      const intervalValue = subscription?.metadata?.billing_interval;
      if (!contractorId || !["start", "pro", "business"].includes(planValue) || !["month", "year"].includes(intervalValue)) {
        console.error("RENOVA webhook missing or invalid subscription metadata", subscriptionId);
        return NextResponse.json({ error: "Pretplata nema valjane RENOVA metapodatke." }, { status: 400 });
      }
      const status = String(subscription.status || "incomplete");
      const paidState = ["active", "trialing", "past_due"].includes(status);
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id || null;
      const periodStart = subscription.current_period_start ? new Date(subscription.current_period_start * 1000).toISOString() : null;
      const periodEnd = subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null;
      const row = {
        contractor_id: contractorId,
        plan: paidState ? planValue : "free",
        billing_interval: paidState ? intervalValue : null,
        status: ["active", "trialing", "past_due", "incomplete", "unpaid", "canceled"].includes(status) ? status : "incomplete",
        stripe_customer_id: customerId,
        stripe_subscription_id: paidState ? subscription.id : null,
        current_period_start: periodStart,
        current_period_end: periodEnd,
        cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
        updated_at: new Date().toISOString(),
      };
      const { error } = await admin.from("contractor_subscriptions").upsert(row, { onConflict: "contractor_id" });
      if (error) throw error;
    }

    const { error: eventError } = await admin.from("stripe_webhook_events").upsert({
      id: String(event.id),
      event_type: String(event.type || "unknown"),
      stripe_subscription_id: subscriptionId,
      processed_at: new Date().toISOString(),
    }, { onConflict: "id", ignoreDuplicates: true });
    if (eventError) throw eventError;
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("RENOVA Stripe webhook processing failed", error);
    return NextResponse.json({ error: "Webhook obrada nije uspjela." }, { status: 500 });
  }
}
