import { NextResponse } from "next/server";
import {
  authenticateRenovaRequest,
  getStripeTestSecret,
  stripeConnectEnabled,
  stripeV1Post,
  StripeRequestError,
} from "@/lib/stripe-connect";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.RENOVA_MARKETPLACE_PAYMENTS_ENABLED !== "true" || !stripeConnectEnabled()) {
    return NextResponse.json({ error: "Marketplace plaćanja nisu aktivirana." }, { status: 503 });
  }

  const stripeKey = getStripeTestSecret();
  if (!stripeKey) {
    return NextResponse.json({ error: "Za testiranje povrata potreban je Stripe testni ključ." }, { status: 503 });
  }

  const context = await authenticateRenovaRequest(request);
  if (!context) return NextResponse.json({ error: "Prijavi se ponovno." }, { status: 401 });

  try {
    const { data: profile, error: profileError } = await context.db
      .from("profiles").select("role").eq("id", context.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "Samo administrator može pokrenuti povrat." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const paymentId = String(body?.paymentId || "");
    const reason = String(body?.reason || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(paymentId) || reason.length < 5 || reason.length > 1000) {
      return NextResponse.json({ error: "Unesi valjanu uplatu i obrazloženje povrata (5–1000 znakova)." }, { status: 400 });
    }

    const { data: payment, error: paymentError } = await context.db
      .from("project_milestone_payments")
      .select("id,milestone_id,project_id,amount_eur,status,payment_intent_id,stripe_refund_id")
      .eq("id", paymentId).maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) return NextResponse.json({ error: "Uplata nije pronađena." }, { status: 404 });
    if (payment.status !== "paid" || payment.stripe_refund_id) {
      return NextResponse.json({ error: "Povrat je moguć samo za plaćenu uplatu bez prethodno pokrenutog povrata." }, { status: 409 });
    }
    if (!payment.payment_intent_id) {
      return NextResponse.json({ error: "Uplata nema Stripe PaymentIntent ID; potreban je ručni pregled." }, { status: 409 });
    }

    const { data: disputes, error: disputeError } = await context.db
      .from("project_milestone_disputes")
      .select("id,status")
      .eq("milestone_id", payment.milestone_id);
    if (disputeError) throw disputeError;
    if ((disputes || []).some((dispute) => dispute.status !== "resolved")) {
      return NextResponse.json({ error: "Prvo riješi otvoreni spor. Povrat kroz ovu akciju nije dostupan dok spor traje." }, { status: 409 });
    }

    const now = new Date().toISOString();
    const { data: locked, error: lockError } = await context.db
      .from("project_milestone_payments")
      .update({
        status: "refund_pending",
        refund_requested_at: now,
        refund_requested_by: context.user.id,
        refund_reason: reason,
        updated_at: now,
        last_error: null,
      })
      .eq("id", payment.id)
      .eq("status", "paid")
      .is("stripe_refund_id", null)
      .select("id")
      .maybeSingle();
    if (lockError) throw lockError;
    if (!locked) {
      return NextResponse.json({ error: "Povrat je već pokrenut ili se status uplate promijenio." }, { status: 409 });
    }

    const form = new URLSearchParams();
    form.set("payment_intent", payment.payment_intent_id);
    form.set("reverse_transfer", "true");
    form.set("refund_application_fee", "true");
    form.set("metadata[renova_payment_id]", payment.id);
    form.set("metadata[renova_requested_by]", context.user.id);

    try {
      const refund = await stripeV1Post(
        "/v1/refunds",
        stripeKey,
        form,
        "renova-full-refund-" + payment.id,
      );
      const refundStatus = String(refund?.status || "");
      if (refundStatus === "failed" || refundStatus === "canceled") {
        const { error } = await context.db.from("project_milestone_payments").update({
          status: "paid",
          stripe_refund_id: null,
          last_error: String(refund?.failure_reason || "Stripe nije izvršio povrat.").slice(0, 500),
          updated_at: new Date().toISOString(),
        }).eq("id", payment.id).eq("status", "refund_pending");
        if (error) throw error;
        return NextResponse.json({ error: "Stripe nije izvršio povrat. Uplata je vraćena u stanje za ručni pregled." }, { status: 502 });
      }

      const completed = refundStatus === "succeeded";
      const { error: saveError } = await context.db.from("project_milestone_payments").update({
        stripe_refund_id: refund.id,
        status: completed ? "refunded" : "refund_pending",
        refunded_at: completed ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
        last_error: null,
      }).eq("id", payment.id).eq("status", "refund_pending");
      if (saveError) throw saveError;

      return NextResponse.json({
        ok: true,
        status: completed ? "refunded" : "refund_pending",
        refundId: refund.id,
        message: completed
          ? "Stripe je potvrdio puni povrat i povrat povezanog transfera i RENOVA provizije."
          : "Stripe je zaprimio povrat. Status ostaje na čekanju do potvrde webhookom.",
      }, { status: completed ? 200 : 202 });
    } catch (error) {
      if (error instanceof StripeRequestError && error.outcomeKnown) {
        const { error: resetError } = await context.db.from("project_milestone_payments").update({
          status: "paid",
          last_error: error.message.slice(0, 500),
          updated_at: new Date().toISOString(),
        }).eq("id", payment.id).eq("status", "refund_pending");
        if (resetError) throw resetError;
        return NextResponse.json({ error: "Stripe je odbio povrat: " + error.message }, { status: 502 });
      }
      // A timeout or 5xx can mean Stripe created the refund but the response was lost.
      // Keep the row locked so an administrator cannot accidentally create a second refund.
      await context.db.from("project_milestone_payments").update({
        last_error: "Stripe odgovor nije sigurno potvrđen; provjeri Stripe Dashboard prije ponovnog pokušaja.",
        updated_at: new Date().toISOString(),
      }).eq("id", payment.id).eq("status", "refund_pending");
      return NextResponse.json({
        error: "Nije moguće potvrditi ishod povrata. Uplata je zaključana radi zaštite od dvostrukog povrata; provjeri Stripe Dashboard.",
      }, { status: 202 });
    }
  } catch (error) {
    console.error("RENOVA Stripe refund failed", error);
    return NextResponse.json({ error: "Povrat nije moguće obraditi." }, { status: 500 });
  }
}
