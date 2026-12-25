import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const PRICE_CENTS = 299;

export async function POST(request: Request) {
  if (process.env.RENOVA_ONE_OFF_ANALYSIS_ENABLED !== "true") {
    return NextResponse.json({ error: "Jednokratna AI analiza još nije aktivirana." }, { status: 503 });
  }
  if (process.env.RENOVA_ONE_OFF_TAX_READY !== "true") {
    return NextResponse.json({ error: "Prije naplate potrebno je potvrditi PDV tretman i registracije za digitalnu uslugu." }, { status: 503 });
  }

  const stripeRaw = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY2;
  const stripeKey = stripeRaw?.trim().replace(/^["']|["']$/g, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
  if (!stripeKey || (!stripeKey.startsWith("sk_test_") && !stripeKey.startsWith("rk_test_"))) {
    return NextResponse.json({ error: "Jednokratna analiza trenutačno zahtijeva konfiguriran Stripe testni tajni ključ." }, { status: 503 });
  }
  if (!url || !anonKey || !serviceKey) return NextResponse.json({ error: "Naplata nije potpuno konfigurirana." }, { status: 503 });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!token) return NextResponse.json({ error: "Prijavi se prije kupnje analize." }, { status: 401 });

  const userDb = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const { data: { user }, error: authError } = await userDb.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const quoteId = typeof body?.quoteId === "string" ? body.quoteId : "";
  if (!/^[0-9a-f-]{36}$/i.test(quoteId)) return NextResponse.json({ error: "Odaberi spremljenu ponudu." }, { status: 400 });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: quote, error: quoteError }, { data: profile, error: profileError }] = await Promise.all([
    admin.from("external_quotes").select("id,project_id,client_id,file_name,total_eur").eq("id", quoteId).maybeSingle(),
    admin.from("profiles").select("id,role").eq("id", user.id).maybeSingle(),
  ]);
  if (quoteError) throw quoteError;
  if (profileError) throw profileError;
  if (!quote || quote.client_id !== user.id || profile?.role !== "client") {
    return NextResponse.json({ error: "Samo vlasnik ponude s klijentskim računom može kupiti analizu." }, { status: 403 });
  }

  const { data: project, error: projectError } = await admin.from("projects")
    .select("id,client_id,title,city,property_type").eq("id", quote.project_id).maybeSingle();
  if (projectError) throw projectError;
  if (!project || project.client_id !== user.id) return NextResponse.json({ error: "Projekt nije dostupan." }, { status: 403 });

  const { data: existingEntitlement } = await admin.from("external_quote_analysis_purchases")
    .select("id,status").eq("client_id", user.id).eq("external_quote_id", quote.id)
    .in("status", ["paid", "processing", "completed", "analysis_failed"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existingEntitlement) {
    return NextResponse.json({ error: existingEntitlement.status === "completed"
      ? "Detaljna analiza za ovu ponudu već je kupljena i dostupna u projektu."
      : "Za ovu ponudu već postoji plaćena analiza. Otvori projekt i dovrši izvještaj bez nove naplate." }, { status: 409 });
  }

  const recentCutoff = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const { data: recent } = await admin.from("external_quote_analysis_purchases")
    .select("id,stripe_checkout_session_id,status,created_at")
    .eq("client_id", user.id).eq("external_quote_id", quote.id).eq("status", "pending")
    .gte("created_at", recentCutoff).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (recent?.stripe_checkout_session_id) {
    const existing = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(recent.stripe_checkout_session_id), {
      headers: { Authorization: "Bearer " + stripeKey }, cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    const existingSession = await existing.json().catch(() => ({}));
    if (existing.ok && existingSession?.status === "open" && typeof existingSession?.url === "string") {
      return NextResponse.json({ url: existingSession.url, resumed: true });
    }
    await admin.from("external_quote_analysis_purchases").update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("id", recent.id).eq("status", "pending");
  }
  const { data: purchase, error: purchaseError } = await admin.from("external_quote_analysis_purchases")
    .insert({ client_id: user.id, project_id: project.id, external_quote_id: quote.id, amount_eur: 2.99, currency: "eur", status: "pending" })
    .select("id").single();
  if (purchaseError) throw purchaseError;

  try {
    const taxMode = process.env.RENOVA_ONE_OFF_TAX_MODE;
    if (taxMode !== "automatic" && taxMode !== "manual") throw new Error("Nije konfiguriran porezni način jednokratne analize.");
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://renova-dom.eu").replace(/\/+$/, "");
    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("locale", "hr");
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "eur");
    form.set("line_items[0][price_data][unit_amount]", String(PRICE_CENTS));
    form.set("line_items[0][price_data][tax_behavior]", "inclusive");
    form.set("line_items[0][price_data][product_data][name]", "RENOVA – detaljna analiza ponude");
    form.set("line_items[0][price_data][product_data][description]", "Jednokratna AI analiza jedne renovacijske ponude");
    form.set("billing_address_collection", "required");
    if (taxMode === "automatic") {
      form.set("automatic_tax[enabled]", "true");
      form.set("tax_id_collection[enabled]", "true");
    } else {
      const rateId = process.env.RENOVA_ONE_OFF_TAX_RATE_ID;
      if (!rateId?.startsWith("txr_")) throw new Error("Nedostaje Stripe porezna stopa za ručni porezni način.");
      form.set("line_items[0][tax_rates][0]", rateId);
    }
    form.set("client_reference_id", user.id);
    if (user.email) form.set("customer_email", user.email);
    form.set("metadata[renova_product]", "external_quote_analysis");
    form.set("metadata[purchase_id]", purchase.id);
    form.set("metadata[quote_id]", quote.id);
    form.set("metadata[user_id]", user.id);
    form.set("payment_intent_data[metadata][renova_product]", "external_quote_analysis");
    form.set("payment_intent_data[metadata][purchase_id]", purchase.id);
    form.set("payment_intent_data[metadata][quote_id]", quote.id);
    form.set("payment_intent_data[metadata][user_id]", user.id);
    form.set("success_url", appUrl + "/projekt/" + project.id + "?analysis=success&purchase_id=" + purchase.id);
    form.set("cancel_url", appUrl + "/projekt/" + project.id + "?analysis=cancel");
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + stripeKey,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": "renova-one-off-analysis-" + purchase.id,
      },
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    const session = await response.json().catch(() => ({}));
    if (!response.ok || typeof session?.url !== "string" || typeof session?.id !== "string") {
      console.error("RENOVA one-off Stripe Checkout failed", response.status, session?.error?.message || "unknown");
      throw new Error("Stripe trenutačno ne može otvoriti naplatu.");
    }
    const { error: updateError } = await admin.from("external_quote_analysis_purchases")
      .update({ stripe_checkout_session_id: session.id, updated_at: new Date().toISOString() }).eq("id", purchase.id);
    if (updateError) throw updateError;
    return NextResponse.json({ url: session.url });
  } catch (error) {
    await admin.from("external_quote_analysis_purchases").update({
      status: "failed",
      last_error: error instanceof Error ? error.message.slice(0, 400) : "Checkout failed",
      updated_at: new Date().toISOString(),
    }).eq("id", purchase.id).eq("status", "pending");
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ne mogu pokrenuti naplatu." }, { status: 502 });
  }
}
