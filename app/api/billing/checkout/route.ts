import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const PRICE_IDS: Record<string, string> = {
  start_month: "price_1UqKJD01SZhHPYvPUHqxadOI",
  start_year: "price_1UqKJF01SZhHPYvPuoLAGkBw",
  pro_month: "price_1UqKJH01SZhHPYvPP3I6A8DQ",
  pro_year: "price_1UqKJJ01SZhHPYvPZrbI3F8f",
  business_month: "price_1UqKJL01SZhHPYvPcnsP0r40",
  business_year: "price_1UqKJN01SZhHPYvPynuSxCjD",
};

export async function POST(request: Request) {
  try {
    if (process.env.RENOVA_BILLING_ENABLED !== "true" || process.env.STRIPE_BILLING_ENABLED !== "true") {
      return NextResponse.json({ error: "Online naplata još nije aktivirana. RENOVA pretplate su u pripremi." }, { status: 503 });
    }
    const stripeKeyRaw = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY2;
    // Vercel env values may be pasted with surrounding whitespace or quotes.
    const stripeKey = stripeKeyRaw?.trim().replace(/^["']|["']$/g, "");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!stripeKey) {
      console.error("RENOVA billing config: Stripe secret key is missing");
      return NextResponse.json({ error: "Nedostaje Stripe Secret Key u produkcijskim postavkama." }, { status: 503 });
    }
    if (!stripeKey.startsWith("sk_test_") && !stripeKey.startsWith("rk_test_")) {
      const keyKind = stripeKey.startsWith("pk_test_") ? "publishable test" :
        stripeKey.startsWith("sk_live_") || stripeKey.startsWith("rk_live_") ? "live" : "neprepoznat";
      console.error("RENOVA billing config: unsupported Stripe key type", { keyKind });
      return NextResponse.json({ error: keyKind === "publishable test"
        ? "Unesen je javni Stripe ključ (pk_test_). Potreban je tajni testni ključ (sk_test_ ili rk_test_)."
        : "Uneseni Stripe ključ nije prepoznat kao testni tajni ključ (sk_test_ ili rk_test_)." }, { status: 503 });
    }
    if (!supabaseUrl || !publishableKey) {
      console.error("RENOVA billing config: Supabase public configuration is missing", {
        hasUrl: Boolean(supabaseUrl), hasAnonKey: Boolean(publishableKey)
      });
      return NextResponse.json({ error: "Nedostaje javna Supabase konfiguracija u produkciji." }, { status: 503 });
    }

    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Prijavi se prije odabira paketa." }, { status: 401 });

    const db = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

    const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "contractor") return NextResponse.json({ error: "Pretplate su namijenjene izvođačima." }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const key = String(body?.priceKey || "");
    const priceId = Object.hasOwn(PRICE_IDS, key) ? PRICE_IDS[key] : undefined;
    if (!priceId) return NextResponse.json({ error: "Odabrani paket nije valjan." }, { status: 400 });

    const { data: current } = await db.from("contractor_subscriptions")
      .select("status,stripe_customer_id").eq("contractor_id", user.id).maybeSingle();
    if (current?.status === "active" || current?.status === "trialing" || current?.status === "past_due") {
      return NextResponse.json({ error: "Već imaš aktivnu pretplatu. Upravljaj njome preko portala za pretplate." }, { status: 409 });
    }

    const plan = key.split("_")[0];
    const interval = key.endsWith("_year") ? "year" : "month";
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://renova-dom.eu").replace(/\/+$/, "");
    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("line_items[0][price]", priceId);
    form.set("line_items[0][quantity]", "1");
    form.set("success_url", appUrl + "/pretplata?checkout=success&session_id={CHECKOUT_SESSION_ID}");
    form.set("cancel_url", appUrl + "/pretplata?checkout=cancel");
    form.set("client_reference_id", user.id);
    if (user.email) form.set("customer_email", user.email);
    form.set("billing_address_collection", "required");
    form.set("automatic_tax[enabled]", "true");
    form.set("tax_id_collection[enabled]", "true");
    form.set("subscription_data[metadata][supabase_user_id]", user.id);
    form.set("subscription_data[metadata][plan]", plan);
    form.set("subscription_data[metadata][billing_interval]", interval);
    form.set("metadata[supabase_user_id]", user.id);
    form.set("metadata[plan]", plan);
    form.set("metadata[billing_interval]", interval);

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `renova-checkout-${user.id}-${priceId}-${Math.floor(Date.now() / 60000)}`,
      },
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    const session = await stripeResponse.json().catch(() => ({}));
    if (!stripeResponse.ok || typeof session?.url !== "string") {
      console.error("RENOVA Stripe Checkout error", stripeResponse.status, session?.error?.message || "unknown");
      return NextResponse.json({ error: "Stripe trenutačno ne može otvoriti naplatu. Pokušaj ponovno." }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("RENOVA checkout failed", error);
    return NextResponse.json({ error: "Dogodila se greška pri pokretanju naplate." }, { status: 500 });
  }
}
