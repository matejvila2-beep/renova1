import { NextResponse } from "next/server";
import {
  authenticateRenovaRequest,
  getStripeTestSecret,
  stripeConnectEnabled,
  stripeV2Request,
} from "@/lib/stripe-connect";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!stripeConnectEnabled()) {
    return NextResponse.json({ enabled: false, connected: false, message: "Stripe Connect još nije aktiviran." });
  }
  const stripeKey = getStripeTestSecret();
  if (!stripeKey) {
    return NextResponse.json({ enabled: false, connected: false, message: "Nedostaje Stripe testni ključ." }, { status: 503 });
  }
  const context = await authenticateRenovaRequest(request);
  if (!context) return NextResponse.json({ error: "Prijavi se ponovno." }, { status: 401 });

  try {
    const { data: row, error } = await context.db
      .from("contractor_stripe_accounts")
      .select("stripe_account_id,entity_type,display_name,onboarding_status,transfer_capability_status,details_submitted,payouts_enabled")
      .eq("contractor_id", context.user.id)
      .maybeSingle();
    if (error) throw error;
    if (!row?.stripe_account_id) {
      return NextResponse.json({ enabled: true, connected: false, onboardingStatus: "not_started" });
    }

    const include = [
      "configuration.recipient",
      "requirements",
      "identity",
    ].map((value) => "include[]=" + encodeURIComponent(value)).join("&");
    const account = await stripeV2Request(
      "/v2/core/accounts/" + encodeURIComponent(row.stripe_account_id) + "?" + include,
      stripeKey,
    );

    const transferStatus = String(account?.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status || "pending");
    const payoutStatus = String(account?.configuration?.recipient?.capabilities?.stripe_balance?.payouts?.status || "pending");
    const dueEntries = Array.isArray(account?.requirements?.entries)
      ? account.requirements.entries.filter((entry: { status?: string }) => entry?.status === "currently_due").map((entry: { name?: string }) => String(entry?.name || "Dodatni podatak"))
      : [];
    const enabled = transferStatus === "active";
    const onboardingStatus = enabled ? "enabled" : transferStatus === "inactive" ? "restricted" : "pending";
    const detailsSubmitted = dueEntries.length === 0 && Boolean(account?.identity?.entity_type);

    const { error: updateError } = await context.db.from("contractor_stripe_accounts").update({
      onboarding_status: onboardingStatus,
      transfer_capability_status: transferStatus === "active" ? "active" : transferStatus === "inactive" ? "inactive" : "pending",
      details_submitted: detailsSubmitted,
      payouts_enabled: payoutStatus === "active",
      requirements_due: dueEntries,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("contractor_id", context.user.id);
    if (updateError) throw updateError;

    return NextResponse.json({
      enabled: true,
      connected: true,
      onboardingStatus,
      transferStatus,
      payoutsEnabled: payoutStatus === "active",
      detailsSubmitted,
      requirementsDue: dueEntries,
      displayName: row.display_name,
      entityType: row.entity_type,
    });
  } catch (error) {
    console.error("RENOVA Stripe Connect status check failed", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Ne mogu provjeriti Stripe status.",
    }, { status: 502 });
  }
}
