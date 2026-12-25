import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export type RenovaServerContext = {
  user: User;
  db: SupabaseClient;
};

export function getStripeTestSecret(): string | null {
  const raw = process.env.STRIPE_CONNECT_SECRET_KEY || process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY2 || "";
  const key = raw.trim().replace(/^["']|["']$/g, "");
  return key.startsWith("sk_test_") || key.startsWith("rk_test_") ? key : null;
}

export function getStripeConnectAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://renova-dom.eu").replace(/\/+$/, "");
}

export function stripeConnectEnabled(): boolean {
  return process.env.RENOVA_CONNECT_ENABLED === "true";
}

export async function authenticateRenovaRequest(request: Request): Promise<RenovaServerContext | null> {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY3 || process.env.SERVICE_ROLE_KEY;
  if (!token || !url || !anonKey || !serviceKey) return null;

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error } = await authClient.auth.getUser(token);
  if (error || !user) return null;

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { user, db };
}

export async function stripeV2Request(path: string, key: string, body?: Record<string, unknown>, idempotencyKey?: string) {
  const response = await fetch("https://api.stripe.com" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Stripe-Version": "2026-09-30.preview",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result?.error?.message || result?.message || "Stripe Connect zahtjev nije uspio.";
    throw new Error(String(message).slice(0, 500));
  }
  return result;
}

export async function stripeV1Get(path: string, key: string) {
  const response = await fetch("https://api.stripe.com" + path, {
    method: "GET",
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result?.error?.message || "Stripe Checkout sesija nije dostupna.";
    throw new Error(String(message).slice(0, 500));
  }
  return result;
}

export class StripeRequestError extends Error {
  readonly outcomeKnown: boolean;
  constructor(message: string, outcomeKnown: boolean) {
    super(message);
    this.name = "StripeRequestError";
    this.outcomeKnown = outcomeKnown;
  }
}

export async function stripeV1Post(path: string, key: string, form: URLSearchParams, idempotencyKey: string) {
  const response = await fetch("https://api.stripe.com" + path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": idempotencyKey,
    },
    body: form,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result?.error?.message || "Stripe naplata nije uspjela.";
    throw new StripeRequestError(String(message).slice(0, 500), response.status < 500);
  }
  return result;
}

export function verifyStripeSignature(payload: string, header: string, secret: string): boolean {
  const parts = header.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || signatures.length === 0 || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest("hex");
  return signatures.some((signature) => {
    try {
      const actual = Buffer.from(signature, "hex");
      const wanted = Buffer.from(expected, "hex");
      return actual.length === wanted.length && timingSafeEqual(actual, wanted);
    } catch {
      return false;
    }
  });
}
