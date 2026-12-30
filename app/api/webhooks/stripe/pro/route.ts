import {receiveTest} from "@/lib/renova-test-receiver";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { inspectBillingTest } from "@/lib/renova-billing-observer";
import { RISK_EVENTS, resolveProRisk } from "@/lib/renova-pro-billing-risk";
import { createClient } from "@supabase/supabase-js";
import { getBillingPilot } from "@/lib/renova-billing-pilot";

export const runtime = "nodejs";

const maxWebhookBytes = 1_048_576;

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
  const observed = Date.now();
  const signature = request.headers.get("stripe-signature");
  const { webhookSecret, key: stripeKey, supabaseUrl, serviceKey } = pilot;
  if (!signature) return NextResponse.json({ error: "Nedostaje Stripe potpis." }, { status: 400 });
  if (Number(request.headers.get("content-length")) > maxWebhookBytes) return NextResponse.json({ error: "Stripe zahtjev je prevelik." }, { status: 413 });

  let event: Stripe.Event;
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    if (rawBody.byteLength > maxWebhookBytes) return NextResponse.json({ error: "Stripe zahtjev je prevelik." }, { status: 413 });
    event = new Stripe(stripeKey, { apiVersion: "2026-12-16.endive" }).webhooks.constructEvent(rawBody, signature, webhookSecret, 300);
  } catch {
    return NextResponse.json({ error: "Neispravan Stripe potpis ili sadržaj zahtjeva." }, { status: 400 });
  }

  try {
    if (event?.livemode !== false || typeof event?.id !== "string" || typeof event?.type !== "string") {
      return NextResponse.json({ error: "Očekivan je testni Stripe događaj." }, { status: 400 });
    }
    if ((RISK_EVENTS as readonly string[]).includes(event.type)) {
      const resolved = await resolveProRisk(event.type, event.data?.object, pilot.price, path => stripeGet(path, stripeKey));
      if (resolved.kind !== "hold") {
        // For a new, tagged test charge use a read-only reconciliation.
        if (event.type === "charge.refunded" && /^ch_[a-zA-Z0-9]+$/.test(event.data.object.id)) {
          const read = (path: string) => stripeGet(path, stripeKey);
          const charge = await read("/v1/charges/" + event.data.object.id);
          const intent = charge?.payment_intent;
          if (charge?.livemode === false && charge.id === event.data.object.id &&
              typeof intent === "string" && /^pi_[a-zA-Z0-9]+$/.test(intent)) {
            const params = new URLSearchParams({"payment[type]":"payment_intent", "payment[payment_intent]":intent, status:"paid",limit:"2"});
            const list = await read("/v1/invoice_payments?" + params);
            const ref = list?.data?.[0];
            if (list?.has_more === false && list.data.length === 1 && ref?.livemode === false &&
                ref?.payment?.payment_intent === intent && /^in_[a-zA-Z0-9]+$/.test(ref.invoice)) {
              const inv = await read("/v1/invoices/" + ref.invoice);
              const sid = inv?.parent?.subscription_details?.subscription;
              if (inv?.id === ref.invoice && inv?.livemode === false && typeof sid === "string" && /^sub_[a-zA-Z0-9]+$/.test(sid)) {
                const sub = await read("/v1/subscriptions/" + sid + "?expand%5B%5D=latest_invoice");
                if (sub?.id === sid && sub.latest_invoice?.id === inv.id &&
                    sub.items?.data?.[0]?.price?.metadata?.scope === "renova_324_test") {
                  const receipt = await inspectBillingTest(event, sub, read);
                  if (!receipt) throw new Error("Missing test receipt");
                  await receiveTest(pilot,event,sub,receipt,observed);
                  console.info("RENOVA QA receipt", event.type, receipt.plan, receipt.interval, receipt.outcome);
                  return NextResponse.json({ received: true, sandboxOnly: true });
                }
              }
            }
          }
        }
        console.warn("RENOVA Pro risk needs review", { eventId: event.id, type: event.type, reason: resolved.reason });
        return NextResponse.json({ received: true, review: true });
      }
      const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await db.rpc("record_renova_pro_risk_hold", {
        p_event_id: event.id, p_livemode: false, p_contractor_id: resolved.contractorId,
        p_customer_id: resolved.customerId, p_subscription_id: resolved.subscriptionId,
        p_invoice_id: resolved.invoiceId, p_charge_id: resolved.chargeId,
        p_period_start: resolved.periodStart, p_period_end: resolved.periodEnd, p_reason: resolved.reason,
      });
      if (error) throw error;
      return NextResponse.json({ received: true });
    }
    const handled = ["checkout.session.completed","checkout.session.async_payment_succeeded","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed"];
    if (!handled.includes(event.type)) return NextResponse.json({ received: true, ignored: true });
    const object = (event.data?.object ?? {}) as {
      id?: string;
      mode?: string;
      payment_status?: string;
      subscription?: string | { id?: string };
      parent?: { subscription_details?: { subscription?: string } };
      lines?: { data?: { parent?: { subscription_item_details?: { subscription?: string } } }[] };
    };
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
      if (subscription?.items?.data?.some((i: any) => i.price?.metadata?.scope === "renova_324_test")) {
        // Only this sandbox preview can reach this point. Do not mix the
        // new synthetic catalog with the older Pro-only subscription table.
        if (subscription.id !== subscriptionId) throw new Error("Unexpected subscription");
        const inspection = await inspectBillingTest(event, subscription, path => stripeGet(path, stripeKey));
        if (!inspection) throw new Error("Missing test price");
        await receiveTest(pilot,event,subscription,inspection,observed);
        console.info("RENOVA QA receipt", event.type, inspection.plan, inspection.interval, inspection.outcome);
        return NextResponse.json({ received: true, sandboxOnly: true });
      }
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
        // Flexible Stripe subscriptions can schedule portal cancellations using cancel_at only.
        p_cancel_at_period_end: subscription.cancel_at_period_end === true ||
          (Number.isSafeInteger(end) && end > 0 && subscription.cancel_at === end),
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
