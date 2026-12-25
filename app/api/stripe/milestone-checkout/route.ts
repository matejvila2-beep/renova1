import { NextResponse } from "next/server";
import {
  authenticateRenovaRequest,
  getStripeConnectAppUrl,
  getStripeTestSecret,
  stripeConnectEnabled,
  stripeV1Post,
  stripeV1Get,
  StripeRequestError,
} from "@/lib/stripe-connect";

export const runtime = "nodejs";

const activeStatuses = ["creating", "pending", "processing", "paid", "disputed", "refunded", "partially_refunded"];

export async function POST(request: Request) {
  if (process.env.RENOVA_MARKETPLACE_PAYMENTS_ENABLED !== "true" || !stripeConnectEnabled()) {
    return NextResponse.json({ error: "Online plaćanje faza radova još nije aktivirano." }, { status: 503 });
  }
  if (process.env.RENOVA_MARKETPLACE_TAX_READY !== "true") {
    return NextResponse.json({ error: "Prije aktivacije naplate potrebno je potvrditi i konfigurirati porezni tretman RENOVA transakcija." }, { status: 503 });
  }

  const stripeKey = getStripeTestSecret();
  if (!stripeKey) return NextResponse.json({ error: "Za testiranje naplate potreban je Stripe testni tajni ključ." }, { status: 503 });
  const feeBps = Number(process.env.RENOVA_PLATFORM_FEE_BPS);
  if (!Number.isInteger(feeBps) || feeBps < 1 || feeBps > 5000) {
    return NextResponse.json({ error: "RENOVA provizija nije ispravno konfigurirana. Postavi RENOVA_PLATFORM_FEE_BPS (1–5000)." }, { status: 503 });
  }

  const context = await authenticateRenovaRequest(request);
  if (!context) return NextResponse.json({ error: "Prijavi se ponovno prije plaćanja." }, { status: 401 });

  let createdPaymentId: string | null = null;
  let stripeRequestStarted = false;
  try {
    const body = await request.json().catch(() => ({}));
    const milestoneId = String(body?.milestoneId || "");
    if (!/^[0-9a-f-]{36}$/i.test(milestoneId)) {
      return NextResponse.json({ error: "Neispravna faza projekta." }, { status: 400 });
    }

    const { data: milestone, error: milestoneError } = await context.db
      .from("project_payment_milestones")
      .select("id,project_id,quote_id,contractor_id,title,amount_eur,status,sort_order")
      .eq("id", milestoneId).maybeSingle();
    if (milestoneError) throw milestoneError;
    if (!milestone) return NextResponse.json({ error: "Faza projekta nije pronađena." }, { status: 404 });
    if (milestone.status !== "approved") {
      return NextResponse.json({ error: "Klijent prvo mora potvrditi završetak ove faze." }, { status: 409 });
    }

    const [{ data: project, error: projectError }, { data: quote, error: quoteError }] = await Promise.all([
      context.db.from("projects").select("id,client_id,title").eq("id", milestone.project_id).maybeSingle(),
      context.db.from("quotes").select("id,status,total_eur").eq("id", milestone.quote_id).maybeSingle(),
    ]);
    if (projectError) throw projectError;
    if (quoteError) throw quoteError;
    if (!project || project.client_id !== context.user.id) {
      return NextResponse.json({ error: "Samo klijent projekta može platiti ovu fazu." }, { status: 403 });
    }
    if (!quote || quote.status !== "accepted") {
      return NextResponse.json({ error: "Plaćanje je moguće samo za fazu prihvaćene ponude." }, { status: 409 });
    }

    const { data: disputes, error: disputeError } = await context.db
      .from("project_milestone_disputes").select("id,status").eq("milestone_id", milestone.id);
    if (disputeError) throw disputeError;
    if ((disputes || []).some((dispute) => dispute.status !== "resolved")) {
      return NextResponse.json({ error: "Plaćanje je zaustavljeno dok je prijava neslaganja otvorena." }, { status: 409 });
    }

    const { data: connected, error: connectedError } = await context.db
      .from("contractor_stripe_accounts")
      .select("stripe_account_id,onboarding_status,transfer_capability_status,payouts_enabled")
      .eq("contractor_id", milestone.contractor_id).maybeSingle();
    if (connectedError) throw connectedError;
    if (!connected || connected.onboarding_status !== "enabled" || connected.transfer_capability_status !== "active" || connected.payouts_enabled !== true) {
      return NextResponse.json({ error: "Izvođač još nije dovršio Stripe verifikaciju za primanje uplata." }, { status: 409 });
    }

    const amountCents = Math.round(Number(milestone.amount_eur) * 100);
    const feeCents = Math.round(amountCents * feeBps / 10000);
    if (!Number.isSafeInteger(amountCents) || amountCents < 50 || feeCents >= amountCents) {
      return NextResponse.json({ error: "Iznos faze nije valjan za Stripe naplatu." }, { status: 400 });
    }

    const { data: previousAttempts, error: attemptsError } = await context.db
      .from("project_milestone_payments")
      .select("attempt_number,status,checkout_session_id")
      .eq("milestone_id", milestone.id)
      .order("attempt_number", { ascending: false })
      .limit(1);
    if (attemptsError) throw attemptsError;
    const previous = previousAttempts?.[0];
    if (previous && activeStatuses.includes(previous.status)) {
      if (previous.status === "pending" && previous.checkout_session_id) {
        const existingSession = await stripeV1Get(
          "/v1/checkout/sessions/" + encodeURIComponent(previous.checkout_session_id),
          stripeKey,
        );
        if (existingSession?.metadata?.renova_payment_id === (await context.db
          .from("project_milestone_payments").select("id").eq("milestone_id", milestone.id)
          .eq("attempt_number", previous.attempt_number).maybeSingle()).data?.id
          && existingSession?.status === "open" && typeof existingSession?.url === "string") {
          return NextResponse.json({ url: existingSession.url, resumed: true });
        }
      }
      return NextResponse.json({ error: previous.status === "paid"
        ? "Ova faza već je plaćena."
        : previous.status === "pending"
          ? "Postojeća Stripe sesija više nije otvorena. Pričekaj sinkronizaciju statusa."
          : "Za ovu fazu već postoji aktivna ili neriješena Stripe uplata." }, { status: 409 });
    }

    const attemptNumber = Number(previous?.attempt_number || 0) + 1;
    const { data: payment, error: paymentError } = await context.db
      .from("project_milestone_payments")
      .insert({
        milestone_id: milestone.id,
        attempt_number: attemptNumber,
        project_id: project.id,
        quote_id: quote.id,
        client_id: context.user.id,
        contractor_id: milestone.contractor_id,
        amount_eur: (amountCents / 100).toFixed(2),
        platform_fee_eur: (feeCents / 100).toFixed(2),
        currency: "eur",
        stripe_account_id: connected.stripe_account_id,
        status: "creating",
      })
      .select("id").single();
    if (paymentError) {
      if (paymentError.code === "23505") {
        return NextResponse.json({ error: "Plaćanje ove faze već se pokreće. Pričekaj trenutak i osvježi stranicu." }, { status: 409 });
      }
      throw paymentError;
    }

    createdPaymentId = payment.id;

    const taxMode = process.env.RENOVA_MARKETPLACE_TAX_MODE;
    if (taxMode !== "automatic" && taxMode !== "manual") {
      await context.db.from("project_milestone_payments").update({
        status: "failed", last_error: "Tax mode is not configured.", updated_at: new Date().toISOString(),
      }).eq("id", payment.id).eq("status", "creating");
      return NextResponse.json({ error: "Porezni način naplate nije konfiguriran." }, { status: 503 });
    }

    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("locale", "hr");
    // Start with cards only; async bank-debit methods need extra transfer-reversal handling.
    form.set("payment_method_types[0]", "card");
    form.set("billing_address_collection", "required");
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "eur");
    form.set("line_items[0][price_data][unit_amount]", String(amountCents));
    form.set("line_items[0][price_data][product_data][name]", ("RENOVA – " + milestone.title).slice(0, 120));
    form.set("line_items[0][price_data][product_data][description]", ("Projekt: " + project.title + " · Faza " + milestone.sort_order).slice(0, 250));
    if (taxMode === "automatic") {
      form.set("automatic_tax[enabled]", "true");
      form.set("tax_id_collection[enabled]", "true");
    } else {
      const taxRateId = process.env.RENOVA_MARKETPLACE_TAX_RATE_ID;
      if (!taxRateId?.startsWith("txr_")) {
        await context.db.from("project_milestone_payments").update({
          status: "failed", last_error: "Manual Stripe Tax Rate is not configured.", updated_at: new Date().toISOString(),
        }).eq("id", payment.id);
        return NextResponse.json({ error: "Nedostaje Stripe porezna stopa za ručni porezni način." }, { status: 503 });
      }
      form.set("line_items[0][tax_rates][0]", taxRateId);
    }
    form.set("payment_intent_data[transfer_data][destination]", connected.stripe_account_id);
    form.set("payment_intent_data[application_fee_amount]", String(feeCents));
    form.set("payment_intent_data[metadata][renova_payment_id]", payment.id);
    form.set("payment_intent_data[metadata][milestone_id]", milestone.id);
    form.set("payment_intent_data[metadata][project_id]", project.id);
    form.set("payment_intent_data[metadata][contractor_id]", milestone.contractor_id);
    form.set("metadata[renova_payment_id]", payment.id);
    form.set("metadata[milestone_id]", milestone.id);
    form.set("metadata[project_id]", project.id);
    form.set("client_reference_id", context.user.id);

    const appUrl = getStripeConnectAppUrl();
    form.set("success_url", appUrl + "/projekt/" + project.id + "?payment=success&session_id={CHECKOUT_SESSION_ID}");
    form.set("cancel_url", appUrl + "/projekt/" + project.id + "?payment=cancel");

    stripeRequestStarted = true;
    const session = await stripeV1Post(
      "/v1/checkout/sessions",
      stripeKey,
      form,
      "renova-milestone-" + payment.id,
    );
    if (typeof session?.url !== "string" || typeof session?.id !== "string") {
      throw new Error("Stripe nije vratio valjanu Checkout sesiju.");
    }

    const { error: updateError } = await context.db.from("project_milestone_payments").update({
      checkout_session_id: session.id,
      status: "pending",
      updated_at: new Date().toISOString(),
    }).eq("id", payment.id);
    if (updateError) throw updateError;

    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (createdPaymentId && (!stripeRequestStarted || (error instanceof StripeRequestError && error.outcomeKnown))) {
      await context.db.from("project_milestone_payments").update({
        status: "failed", last_error: error instanceof Error ? error.message.slice(0, 500) : "Stripe Checkout failed.", updated_at: new Date().toISOString(),
      }).eq("id", createdPaymentId).in("status", ["creating", "pending"]);
    }
    console.error("RENOVA milestone Checkout failed", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Ne mogu pokrenuti plaćanje faze.",
    }, { status: 502 });
  }
}
