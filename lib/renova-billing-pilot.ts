// Server-side only. This pilot must never be enabled on a production deployment.
export const PRO_PRICE_KEY = "pro_month";
export const PRO_PRICE_LOOKUP = "renova_pro_month_eur";
export const PRO_UNIT_AMOUNT = 999;
export function getBillingPilot(request: Request) {
  if (
    process.env.VERCEL_ENV !== "preview" ||
    process.env.RENOVA_BILLING_ENABLED !== "true" ||
    process.env.STRIPE_BILLING_ENABLED !== "true" ||
    process.env.RENOVA_BILLING_TEST_READY !== "true"
  ) return null;

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const price = process.env.RENOVA_STRIPE_TEST_PRO_PRICE_ID?.trim();
  const seenPublicDb = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const testDb = process.env.RENOVA_BILLING_TEST_SUPABASE_URL?.replace(/\/+$/, "");
  const liveDb = process.env.RENOVA_BILLING_LIVE_SUPABASE_URL?.replace(/\/+$/, "");
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.RENOVA_BILLING_TEST_SUPABASE_SERVICE_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const origin = process.env.RENOVA_BILLING_TEST_ORIGIN;
  if (!key || !/^(sk|rk)_test_/.test(key) || !price || !/^price_[A-Za-z0-9]+$/.test(price) ||
      !testDb || !liveDb || testDb === liveDb || seenPublicDb !== testDb || !publishableKey || !serviceKey ||
      !webhookSecret?.startsWith("whsec_") || !origin) return null;
  try {
    const parsedDb = new URL(testDb);
    if (parsedDb.protocol !== "https:" || parsedDb.origin !== testDb || parsedDb.hostname.startsWith("dgmviopnzgqdwrukkbmm.")) return null;
  } catch { return null; }
  let parsed: URL;
  try { parsed = new URL(origin); } catch { return null; }
  if (parsed.protocol !== "https:" || parsed.origin !== origin || new URL(request.url).origin !== origin ||
      parsed.hostname === "renova-dom.eu" || parsed.hostname === "www.renova-dom.eu" ||
      parsed.hostname === "renova-dom.com" || parsed.hostname === "www.renova-dom.com" ||
      parsed.hostname === "renova-platform-eta.vercel.app") return null;
  return { key, price, supabaseUrl: testDb, publishableKey, serviceKey, webhookSecret, origin };
}
