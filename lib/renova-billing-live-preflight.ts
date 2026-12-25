// Server-only preflight. Deliberately not connected to a public route or a live Checkout call.
const LIVE_ORIGIN = "https://renova-dom.eu";
const LIVE_DATABASE = "https://dgmviopnzgqdwrukkbmm.supabase.co";
const API_VERSION = "2026-12-16.endive";
type Environment = Record<string, string | undefined>;
type TaxTreatment = "inclusive" | "exclusive";

export function getLiveBillingPreflight(request: Request, env: Environment = process.env) {
  if (
    env.VERCEL_ENV !== "production" || env.RENOVA_PRO_LIVE_PREFLIGHT !== "true" ||
    env.RENOVA_PRO_LIVE_TERMS_APPROVED !== "true" || env.RENOVA_PRO_LIVE_FISCAL_APPROVED !== "true" ||
    env.RENOVA_PRO_LIVE_ORIGIN !== LIVE_ORIGIN ||
    env.NEXT_PUBLIC_SUPABASE_URL !== LIVE_DATABASE || env.RENOVA_BILLING_LIVE_SUPABASE_URL !== LIVE_DATABASE ||
    env.RENOVA_BILLING_ENABLED === "true" || env.STRIPE_BILLING_ENABLED === "true" || env.RENOVA_BILLING_TEST_READY === "true"
  ) return null;
  let url: URL;
  try { url = new URL(request.url); } catch { return null; }
  if (url.origin !== LIVE_ORIGIN) return null;
  const stripeKey = env.RENOVA_PRO_LIVE_STRIPE_RESTRICTED_KEY?.trim() ?? "";
  const stripeWebhookSecret = env.RENOVA_PRO_LIVE_STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  const supabaseServiceKey = env.RENOVA_PRO_LIVE_SUPABASE_SECRET_KEY?.trim() ?? "";
  const stripePrice = env.RENOVA_PRO_LIVE_PRICE_ID?.trim() ?? "";
  const stripeProduct = env.RENOVA_PRO_LIVE_PRODUCT_ID?.trim() ?? "";
  const taxTreatment = env.RENOVA_PRO_LIVE_TAX_TREATMENT;
  if (!/^rk_live_[A-Za-z0-9]+$/.test(stripeKey) || !/^whsec_[A-Za-z0-9]+$/.test(stripeWebhookSecret) ||
      !/^sb_secret_[A-Za-z0-9_-]+$/.test(supabaseServiceKey) ||
      !/^price_[A-Za-z0-9]+$/.test(stripePrice) || !/^prod_[A-Za-z0-9]+$/.test(stripeProduct) ||
      (taxTreatment !== "inclusive" && taxTreatment !== "exclusive") ||
      stripeWebhookSecret === env.STRIPE_WEBHOOK_SECRET?.trim() ||
      supabaseServiceKey === env.RENOVA_BILLING_TEST_SUPABASE_SERVICE_KEY?.trim()) return null;

  return { stripeKey, stripeWebhookSecret, supabaseServiceKey, stripePrice, stripeProduct, taxTreatment: taxTreatment as TaxTreatment, origin: LIVE_ORIGIN, supabaseUrl: LIVE_DATABASE };
}

export async function readVerifiedLiveOffer(config: NonNullable<ReturnType<typeof getLiveBillingPreflight>>, fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher("https://api.stripe.com/v1/prices/" + encodeURIComponent(config.stripePrice), {
      headers: { Authorization: `Bearer ${config.stripeKey}`, "Stripe-Version": API_VERSION },
      cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    const price = await response.json();
    if (!response.ok || price?.id !== config.stripePrice || price?.product !== config.stripeProduct ||
        price?.livemode !== true || price?.active !== true || price?.currency !== "eur" ||
        price?.billing_scheme !== "per_unit" || price?.type !== "recurring" ||
        price?.recurring?.interval !== "month" || price?.recurring?.interval_count !== 1 ||
        price?.recurring?.usage_type !== "licensed" || price?.tax_behavior !== config.taxTreatment ||
        !Number.isSafeInteger(price?.unit_amount) || price.unit_amount <= 0) return null;
    return { amountMinor: price.unit_amount as number, currency: "EUR", interval: "month", taxTreatment: config.taxTreatment } as const;
  } catch { return null; }
}
