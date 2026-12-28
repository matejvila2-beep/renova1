import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getBillingPilot, PRO_PRICE_KEY, PRO_PRICE_LOOKUP, PRO_UNIT_AMOUNT } from "@/lib/renova-billing-pilot";

export const runtime = "nodejs";
const unavailable = () => NextResponse.json({ error: "Naplata još nije dostupna." }, { status: 503 });
const apiVersion = "2026-12-16.endive";

async function getVerifiedTestOffer(pilot: NonNullable<ReturnType<typeof getBillingPilot>>, cachePrice: boolean) {
  try {
    const headers = { Authorization: `Bearer ${pilot.key}`, "Stripe-Version": apiVersion };
    const catalog = await fetch("https://api.stripe.com/v1/prices/" + encodeURIComponent(pilot.price), {
      headers, ...(cachePrice ? { next: { revalidate: 60 } } : { cache: "no-store" as const }), signal: AbortSignal.timeout(10000),
    });
    const price = await catalog.json().catch(() => null);
    if (!catalog.ok || price?.id !== pilot.price || price?.livemode !== false || price?.active !== true ||
        price?.currency !== "eur" || price?.unit_amount !== PRO_UNIT_AMOUNT || price?.lookup_key !== PRO_PRICE_LOOKUP ||
        price?.recurring?.interval !== "month" || price?.recurring?.interval_count !== 1) return null;
    return { amountMinor: price.unit_amount as number, currency: "EUR", interval: "month", taxTreatment: "test" } as const;
  } catch { return null; }
}

export async function GET(request: Request) {
  type BillingMode = "disabled" | "test" | "live";
  const pilot = getBillingPilot(request);
  const mode: BillingMode = pilot ? "test" : "disabled";
  const offer = pilot ? await getVerifiedTestOffer(pilot, true) : null;
  return NextResponse.json({ mode, testCheckout: offer !== null, offer }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const pilot = getBillingPilot(request);
  if (!pilot) return unavailable();
  try {
    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Prijavi se kao izvođač za testni checkout." }, { status: 401 });
    const db = createClient(pilot.supabaseUrl, pilot.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await db.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });
    const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) return unavailable();
    if (profile?.role !== "contractor") return NextResponse.json({ error: "Test je samo za izvođačke račune." }, { status: 403 });

    const body = await request.json().catch(() => null);
    if (body?.priceKey !== PRO_PRICE_KEY) return NextResponse.json({ error: "Dostupan je samo mjesečni Pro pilot." }, { status: 400 });

    const { data: current, error: currentError } = await db.from("contractor_subscriptions")
      .select("status,stripe_customer_id,stripe_livemode").eq("contractor_id", user.id).maybeSingle();
    if (currentError || (current?.stripe_customer_id && current.stripe_livemode !== false)) return unavailable();
    if (current?.status && ["active","trialing","past_due","incomplete","unpaid"].includes(current.status)) {
      return NextResponse.json({ error: "Ovaj račun već ima pretplatu ili naplatu u tijeku. Provjeri status u portalu." }, { status: 409 });
    }
    const testRound = process.env.RENOVA_BILLING_TEST_ROUND;
    if (!testRound || !/^[a-zA-Z0-9_-]{1,32}$/.test(testRound)) return unavailable();

    const headers = { Authorization: `Bearer ${pilot.key}`, "Stripe-Version": apiVersion };
    if (!await getVerifiedTestOffer(pilot, false)) return unavailable();

    const writer = createClient(pilot.supabaseUrl, pilot.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: attempt, error: attemptError } = await writer.rpc("reserve_renova_pro_checkout", {
      p_contractor_id: user.id, p_livemode: false,
    }).maybeSingle();
    const attemptRow = attempt as {attempt_id?: string; expires_epoch?: number} | null;
    if (attemptError || !attemptRow?.attempt_id || !Number.isSafeInteger(attemptRow.expires_epoch)) return unavailable();

    const form = new URLSearchParams({
      mode: "subscription",
      expires_at: String(attemptRow.expires_epoch),
      integration_identifier: "renova_pro_pilot_qmfrtlsx",
      "line_items[0][price]": pilot.price,
      "line_items[0][quantity]": "1",
      "adaptive_pricing[enabled]": "false",
      "subscription_data[billing_mode][type]": "flexible",
      success_url: pilot.origin + "/pretplata?audience=contractor&checkout=success",
      cancel_url: pilot.origin + "/pretplata?audience=contractor&checkout=cancel",
      client_reference_id: user.id,
      "subscription_data[metadata][supabase_user_id]": user.id,
      "subscription_data[metadata][plan]": "pro",
      "subscription_data[metadata][billing_interval]": "month",
      "metadata[supabase_user_id]": user.id,
    });
    if (current?.stripe_customer_id) form.set("customer", current.stripe_customer_id);
    else if (user.email) form.set("customer_email", user.email);

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `renova-pro-sandbox-${attemptRow.attempt_id}` },
      body: form, signal: AbortSignal.timeout(20000),
    });
    const session = await stripeResponse.json().catch(() => null);
    let checkout: URL;
    try { checkout = new URL(session?.url ?? ""); } catch {
      return NextResponse.json({ error: "Stripe nije otvorio testnu naplatu. Provjeri portal ili pokušaj ponovno." }, { status: 502 });
    }
    if (!stripeResponse.ok || session?.livemode !== false || session?.status !== "open" ||
        checkout.protocol !== "https:" || checkout.hostname !== "checkout.stripe.com") return unavailable();
    return NextResponse.json({ url: checkout.href });
  } catch {
    return NextResponse.json({ error: "Testnu naplatu trenutačno nije moguće otvoriti." }, { status: 502 });
  }
}
