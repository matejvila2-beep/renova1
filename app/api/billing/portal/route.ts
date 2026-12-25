import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getBillingPilot } from "@/lib/renova-billing-pilot";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const pilot = getBillingPilot(request);
    if (!pilot) return NextResponse.json({ error: "Testni portal još nije dostupan." }, { status: 503 });
    const { key: stripeKey, supabaseUrl, publishableKey } = pilot;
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
      .select("stripe_customer_id,stripe_livemode").eq("contractor_id", user.id).maybeSingle();
    if (error || !sub?.stripe_customer_id || sub.stripe_livemode !== false) {
      return NextResponse.json({ error: "Za ovaj račun još nema Stripe pretplate." }, { status: 404 });
    }
    const appUrl = pilot.origin;
    const form = new URLSearchParams({ customer: sub.stripe_customer_id, return_url: appUrl + "/dashboard" });
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result?.url !== "string") {
      console.error("RENOVA Stripe portal error", response.status, "provider request failed");
      return NextResponse.json({ error: "Portal za pretplate trenutačno nije dostupan." }, { status: 502 });
    }
    const portalUrl = new URL(result.url);
    if (portalUrl.protocol !== "https:" || portalUrl.hostname !== "billing.stripe.com") {
      return NextResponse.json({ error: "Stripe nije vratio valjan portal." }, { status: 502 });
    }
    return NextResponse.json({ url: portalUrl.href });
  } catch (error) {
    console.error("RENOVA billing portal failed", error);
    return NextResponse.json({ error: "Dogodila se greška pri otvaranju portala." }, { status: 500 });
  }
}
