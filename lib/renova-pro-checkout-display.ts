export type ProOffer = {
 mode: "test" | "live";
 amountMinor: number;
 taxTreatment: "inclusive" | "exclusive" | "test";
};

export function readBillingMode(value: unknown): "test" | "live" | "disabled" {
 if (!value || typeof value !== "object" || !("mode" in value)) return "disabled";
 return value.mode === "test" || value.mode === "live" ? value.mode : "disabled";
}

export function parseProOffer(value: unknown): ProOffer | null {
 if (!value || typeof value !== "object" || !("mode" in value) || !("offer" in value)) return null;
 const mode = value.mode;
 if (mode !== "test" && mode !== "live") return null;
 const offer = value.offer;
 if (!offer || typeof offer !== "object" || !("amountMinor" in offer) || !("currency" in offer) || !("interval" in offer) || !("taxTreatment" in offer)) return null;
 const { amountMinor, currency, interval, taxTreatment } = offer;
 if (currency !== "EUR" || interval !== "month" || typeof amountMinor !== "number" || !Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > 1_000_000) return null;
 if (taxTreatment !== "test" && taxTreatment !== "inclusive" && taxTreatment !== "exclusive") return null;
 if ((mode === "test") !== (taxTreatment === "test")) return null;
 return { mode, amountMinor, taxTreatment };
}

export function stripeBillingLink(value: unknown, action: "checkout" | "portal"): string | null {
 if (typeof value !== "string" || value.length > 2000) return null;
 try {
  const url = new URL(value);
  const host = action === "checkout" ? "checkout.stripe.com" : "billing.stripe.com";
  return url.protocol === "https:" && url.hostname === host && !url.port && !url.username && !url.password ? url.href : null;
 } catch { return null; }
}
