import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyStripeSignature } from "@/lib/stripe-connect";

export const runtime = "nodejs";

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY3 || process.env.SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase webhook service configuration is missing.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function paymentStatusFromAccount(account: any) {
  const transfer = String(account?.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status || "");
  const payouts = String(account?.configuration?.recipient?.capabilities?.stripe_balance?.payouts?.status || "");
  const requirements = Array.isArray(account?.requirements?.entries)
    ? account.requirements.entries.filter((entry: any) => entry?.status === "currently_due").map((entry: any) => String(entry?.name || "Dodatni podatak"))
    : [];
  return {
    onboarding_status: transfer === "active" ? "enabled" : transfer === "inactive" ? "restricted" : "pending",
    transfer_capability_status: transfer === "active" ? "active" : transfer === "inactive" ? "inactive" : "pending",
    payouts_enabled: payouts === "active",
    details_submitted: requirements.length === 0 && Boolean(account?.identity?.entity_type),
    requirements_due: requirements,
    last_synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  if (!webhookSecret) return NextResponse.json({ error: "Stripe Connect webhook nije konfiguriran." }, { status: 503 });
  if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Neispravan Stripe potpis." }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Neispravan webhook sadržaj." }, { status: 400 });
  }
  if (typeof event?.id !== "string" || typeof event?.type !== "string") {
    return NextResponse.json({ error: "Stripe događaj nema valjani ID ili tip." }, { status: 400 });
  }

  const db = serviceClient();
  const { error: insertError } = await db.from("stripe_connect_webhook_events")
    .insert({ id: event.id, event_type: event.type });
  if (insertError?.code === "23505") return NextResponse.json({ received: true, duplicate: true });
  if (insertError) {
    console.error("RENOVA Connect webhook could not record event", insertError);
    return NextResponse.json({ error: "Ne mogu evidentirati Stripe događaj." }, { status: 500 });
  }

  try {
    const object = event?.data?.object || {};
    const metadataPaymentId = object?.metadata?.renova_payment_id || object?.payment_intent_data?.metadata?.renova_payment_id;
    const now = new Date().toISOString();

    if (event.type === "checkout.session.completed" ||
        event.type === "checkout.session.async_payment_succeeded" ||
        event.type === "checkout.session.async_payment_failed" ||
        event.type === "checkout.session.expired") {
      const paymentId = String(metadataPaymentId || "");
      if (paymentId) {
        const status = event.type === "checkout.session.expired" ? "expired"
          : event.type === "checkout.session.async_payment_failed" ? "failed"
          : event.type === "checkout.session.completed" && object.payment_status !== "paid" ? "processing"
          : "paid";
        const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id || null;
        const { error } = await db.from("project_milestone_payments").update({
          status,
          checkout_session_id: object.id || null,
          payment_intent_id: paymentIntentId,
          paid_at: status === "paid" ? now : null,
          updated_at: now,
        }).eq("id", paymentId);
        if (error) throw error;
      }
    } else if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
      const paymentId = String(object?.metadata?.renova_payment_id || "");
      if (paymentId) {
        const status = event.type === "payment_intent.succeeded" ? "paid" : "failed";
        const { error } = await db.from("project_milestone_payments").update({
          status,
          payment_intent_id: object.id || null,
          paid_at: status === "paid" ? now : null,
          updated_at: now,
        }).eq("id", paymentId);
        if (error) throw error;
      }
    } else if (event.type === "charge.refunded") {
      const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (paymentIntentId) {
        const fullyRefunded = Number(object.amount_refunded || 0) >= Number(object.amount || 0);
        const { error } = await db.from("project_milestone_payments").update({
          status: fullyRefunded ? "refunded" : "partially_refunded",
          updated_at: now,
        }).eq("payment_intent_id", paymentIntentId);
        if (error) throw error;
      }
    } else if (event.type === "charge.dispute.created") {
      const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (paymentIntentId) {
        const { error } = await db.from("project_milestone_payments").update({
          status: "disputed",
          updated_at: now,
        }).eq("payment_intent_id", paymentIntentId);
        if (error) throw error;
      }
    } else if (event.type === "v2.core.account.updated" || event.type === "account.updated") {
      const accountId = String(object?.id || event?.related_object?.id || "");
      if (accountId.startsWith("acct_")) {
        const { error } = await db.from("contractor_stripe_accounts")
          .update(paymentStatusFromAccount(object))
          .eq("stripe_account_id", accountId);
        if (error) throw error;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    await db.from("stripe_connect_webhook_events").delete().eq("id", event.id);
    console.error("RENOVA Connect webhook processing failed", event.id, error);
    return NextResponse.json({ error: "Obrada Stripe događaja nije uspjela." }, { status: 500 });
  }
}
