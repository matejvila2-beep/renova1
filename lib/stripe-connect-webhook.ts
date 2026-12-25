import { createClient } from "@supabase/supabase-js";

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY3 || process.env.SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase webhook service configuration is missing.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function accountStatus(account: any) {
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

export async function processStripeConnectEvent(event: any): Promise<{ duplicate: boolean }> {
  if (typeof event?.id !== "string" || typeof event?.type !== "string") {
    throw new Error("Stripe event ID or type is invalid.");
  }
  const db = serviceClient();

  try {
    const object = event?.data?.object || {};
    const paymentId = String(object?.metadata?.renova_payment_id || "");
    const now = new Date().toISOString();

    if (event.type === "checkout.session.completed" ||
        event.type === "checkout.session.async_payment_succeeded" ||
        event.type === "checkout.session.async_payment_failed" ||
        event.type === "checkout.session.expired") {
      if (paymentId) {
        const status = event.type === "checkout.session.expired" ? "expired"
          : event.type === "checkout.session.async_payment_failed" ? "failed"
          : event.type === "checkout.session.completed" && object.payment_status !== "paid" ? "processing"
          : "paid";
        const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id || null;
        let query = db.from("project_milestone_payments").update({
          status,
          checkout_session_id: object.id || null,
          payment_intent_id: paymentIntentId,
          paid_at: status === "paid" ? now : null,
          updated_at: now,
        }).eq("id", paymentId);
        if (status === "paid") query = query.not("status", "in", "(disputed,refunded,partially_refunded,refund_pending)");
        else query = query.in("status", ["creating", "pending", "processing"]);
        const { error } = await query;
        if (error) throw error;
      }
    } else if (event.type === "payment_intent.succeeded") {
      if (paymentId) {
        const { error } = await db.from("project_milestone_payments").update({
          status: "paid",
          payment_intent_id: object.id || null,
          paid_at: now,
          updated_at: now,
        }).eq("id", paymentId).not("status", "in", "(disputed,refunded,partially_refunded,refund_pending)");
        if (error) throw error;
      }
    } else if (event.type === "refund.created" || event.type === "refund.updated" || event.type === "refund.failed") {
      const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (paymentIntentId) {
        const refundStatus = String(object.status || "");
        if (refundStatus === "succeeded") {
          const { error } = await db.from("project_milestone_payments").update({
            status: "refunded",
            stripe_refund_id: object.id || null,
            refunded_at: now,
            last_error: null,
            updated_at: now,
          }).eq("payment_intent_id", paymentIntentId).in("status", ["paid", "refund_pending", "disputed", "partially_refunded", "refunded"]);
          if (error) throw error;
        } else if (refundStatus === "failed" || refundStatus === "canceled") {
          const { error } = await db.from("project_milestone_payments").update({
            status: "paid",
            stripe_refund_id: null,
            refunded_at: null,
            last_error: String(object.failure_reason || "Stripe refund failed").slice(0, 500),
            updated_at: now,
          }).eq("payment_intent_id", paymentIntentId).eq("status", "refund_pending");
          if (error) throw error;
        } else {
          const { error } = await db.from("project_milestone_payments").update({
            stripe_refund_id: object.id || null,
            updated_at: now,
          }).eq("payment_intent_id", paymentIntentId).eq("status", "refund_pending");
          if (error) throw error;
        }
      }
    } else if (event.type === "charge.refunded") {
      const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (paymentIntentId) {
        const fullyRefunded = Number(object.amount_refunded || 0) >= Number(object.amount || 0);
        let query = db.from("project_milestone_payments").update({
          status: fullyRefunded ? "refunded" : "partially_refunded",
          updated_at: now,
        }).eq("payment_intent_id", paymentIntentId);
        if (!fullyRefunded) query = query.not("status", "in", "(disputed,refund_pending,refunded)");
        const { error } = await query;
        if (error) throw error;
      }
    } else if (event.type === "charge.dispute.created" || event.type === "charge.dispute.closed") {
      const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
      if (paymentIntentId) {
        const created = event.type === "charge.dispute.created";
        const { error: disputeError } = await db.from("project_milestone_payments").update({
          stripe_dispute_id: object.id || null,
          stripe_dispute_status: String(object.status || (created ? "needs_response" : "unknown")),
          disputed_at: created ? now : null,
          updated_at: now,
        }).eq("payment_intent_id", paymentIntentId);
        if (disputeError) throw disputeError;

        if (created) {
          const { error } = await db.from("project_milestone_payments").update({
            status: "disputed",
            updated_at: now,
          }).eq("payment_intent_id", paymentIntentId)
            .not("status", "in", "(refund_pending,refunded,partially_refunded)");
          if (error) throw error;
        } else if (object.status === "won") {
          const { error } = await db.from("project_milestone_payments").update({
            status: "paid",
            paid_at: now,
            updated_at: now,
          }).eq("payment_intent_id", paymentIntentId).eq("status", "disputed");
          if (error) throw error;
        }
      }
    } else if (event.type === "v2.core.account.updated") {
      const accountId = String(object?.id || event?.related_object?.id || "");
      if (accountId.startsWith("acct_")) {
        const { error } = await db.from("contractor_stripe_accounts")
          .update(accountStatus(object))
          .eq("stripe_account_id", accountId);
        if (error) throw error;
      }
    }

    // Persist only after the state changes succeed. If the function
    // crashes mid-processing, Stripe can safely retry the same event.
    const { error: insertError } = await db.from("stripe_connect_webhook_events")
      .insert({ id: event.id, event_type: event.type });
    if (insertError?.code === "23505") return { duplicate: true };
    if (insertError) throw insertError;
    return { duplicate: false };
  } catch (error) {
    throw error;
  }
}
