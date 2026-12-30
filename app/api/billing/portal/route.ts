import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (process.env.RENOVA_BILLING_ENABLED !== "true" || process.env.STRIPE_BILLING_ENABLED !== "true") {
      return NextResponse.json({ error: "Upravljanje pretplatom bit će dostupno nakon aktivacije naplate." }, { status: 503 });
    }
    const stripeKeyRaw = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY2;
    const stripeKey = stripeKeyRaw?.trim().replace(/^["']|["']$/g, "");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!stripeKey || (!stripeKey.startsWith("sk_test_") && !stripeKey.startsWith("rk_test_")) || !supabaseUrl || !publishableKey) {
      return NextResponse.json({ error: "Za testni Stripe portal potreban je tajni testni ključ (sk_test_ ili rk_test_)." }, { status: 503 });
    }
    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Prijavi se za upravljanje pretplatom." }, { status: 401 });
    const db = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla." }, { status: 401 });
    const { data: sub, error } = await db.from("contractor_subscriptions")
      .select("stripe_customer_id").eq("contractor_id", user.id).maybeSingle();
    if (error || !sub?.stripe_customer_id) {
      return NextResponse.json({ error: "Za ovaj račun još nema Stripe pretplate." }, { status: 404 });
    }
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://renova-dom.eu").replace(/\/+$/, "");
    const form = new URLSearchParams({ customer: sub.stripe_customer_id, return_url: appUrl + "/dashboard" });
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result?.url !== "string") {
      console.error("RENOVA Stripe portal error", response.status, result?.error?.message || "unknown");
      return NextResponse.json({ error: "Portal za pretplate trenutačno nije dostupan." }, { status: 502 });
    }
    return NextResponse.json({ url: result.url });
  } catch (error) {
    console.error("RENOVA billing portal failed", error);
    return NextResponse.json({ error: "Dogodila se greška pri otvaranju portala." }, { status: 500 });
  }
}
