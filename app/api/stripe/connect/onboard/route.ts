import { NextResponse } from "next/server";
import {
  authenticateRenovaRequest,
  getStripeConnectAppUrl,
  getStripeTestSecret,
  stripeConnectEnabled,
  stripeV2Request,
} from "@/lib/stripe-connect";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!stripeConnectEnabled()) {
    return NextResponse.json({ error: "Stripe Connect još nije aktiviran za RENOVA testno okruženje." }, { status: 503 });
  }
  const stripeKey = getStripeTestSecret();
  if (!stripeKey) {
    return NextResponse.json({ error: "Za Connect testiranje nedostaje Stripe testni tajni ključ." }, { status: 503 });
  }

  const context = await authenticateRenovaRequest(request);
  if (!context) return NextResponse.json({ error: "Prijavi se ponovno prije povezivanja Stripe računa." }, { status: 401 });

  try {
    const { data: profile, error: profileError } = await context.db
      .from("profiles").select("role,full_name").eq("id", context.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "contractor") {
      return NextResponse.json({ error: "Stripe isplate može povezati samo račun izvođača." }, { status: 403 });
    }

    const { data: contractorProfile, error: contractorError } = await context.db
      .from("contractor_profiles").select("company_name").eq("user_id", context.user.id).maybeSingle();
    if (contractorError) throw contractorError;

    const body = await request.json().catch(() => ({}));
    const requestedEntityType = body?.entityType === "company" ? "company" : body?.entityType === "individual" ? "individual" : null;
    if (!requestedEntityType) {
      return NextResponse.json({ error: "Odaberi vodiš li obrt/tvrtku ili se registriraš kao fizička osoba." }, { status: 400 });
    }

    const { data: existing, error: existingError } = await context.db
      .from("contractor_stripe_accounts")
      .select("stripe_account_id,entity_type,display_name")
      .eq("contractor_id", context.user.id)
      .maybeSingle();
    if (existingError) throw existingError;

    let accountId = existing?.stripe_account_id as string | undefined;
    if (!accountId) {
      const displayName = String(contractorProfile?.company_name || profile?.full_name || context.user.email || "RENOVA izvođač")
        .trim().slice(0, 120);
      const account = await stripeV2Request("/v2/core/accounts", stripeKey, {
        contact_email: context.user.email || undefined,
        display_name: displayName,
        identity: {
          country: "HR",
          entity_type: requestedEntityType,
        },
        dashboard: "express",
        configuration: {
          recipient: {
            capabilities: {
              stripe_balance: {
                stripe_transfers: { requested: true },
              },
            },
          },
        },
      }, `renova-connect-account-${context.user.id}`);

      accountId = String(account?.id || "");
      if (!accountId.startsWith("acct_")) {
        throw new Error("Stripe nije vratio valjan ID povezanog računa.");
      }

      const { error: saveError } = await context.db.from("contractor_stripe_accounts").insert({
        contractor_id: context.user.id,
        stripe_account_id: accountId,
        country: "HR",
        entity_type: requestedEntityType,
        display_name: displayName,
        onboarding_status: "pending",
        transfer_capability_status: "pending",
      });
      if (saveError) throw saveError;
    }

    const appUrl = getStripeConnectAppUrl();
    const link = await stripeV2Request("/v2/core/account_links", stripeKey, {
      account: accountId,
      use_case: {
        type: "account_onboarding",
        account_onboarding: {
          configurations: ["recipient"],
          refresh_url: appUrl + "/izvodac-profil?stripe=refresh",
          return_url: appUrl + "/izvodac-profil?stripe=return",
        },
      },
    });

    if (typeof link?.url !== "string") throw new Error("Stripe nije vratio poveznicu za sigurnu verifikaciju.");
    return NextResponse.json({ url: link.url });
  } catch (error) {
    console.error("RENOVA Stripe Connect onboarding failed", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Ne mogu pokrenuti Stripe verifikaciju.",
    }, { status: 502 });
  }
}
