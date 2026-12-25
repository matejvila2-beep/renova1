# RENOVA Pro: Stripe sandbox pilot

This branch does not activate billing. It reuses the already existing sandbox price with lookup key `renova_pro_month_eur`, €9.99/month. This is a test price, not launch pricing. No new Stripe catalog records, tax registrations or webhooks are created by deploying this branch.

## Product scope

- Free for both roles: project inquiries, basic quotes, public contractor profiles and core participation.
- One paid recurring candidate: RENOVA Pro for contractors. Branded reusable quotes and follow-up are proposed, not enabled by this draft. Do not collect real payments before the benefits work and entitlement is actually enforced.
- Optional one-off homeowner quote review stays in preparation. Do not merge the stacked one-off PR merely to run the subscription pilot.
- No Stripe Connect, contractor payouts, renovation charges, or live tax collection here.

## Activate only on an isolated Preview

1. Provision an isolated Supabase database, apply the existing billing schema and configure its trusted webhook RPC with the **sandbox** webhook signing secret. Create synthetic contractor/client accounts. Testing against the production Supabase project is blocked by preview flags and the required distinction below.
2. On the Preview only, set `NEXT_PUBLIC_SUPABASE_URL` to the isolated database and its own publishable key. Set `RENOVA_BILLING_TEST_SUPABASE_URL` to that same URL, and `RENOVA_BILLING_LIVE_SUPABASE_URL` to the live URL for the separation check.
3. On the Preview only, set `RENOVA_BILLING_TEST_ORIGIN` to the exact HTTPS origin you'll enter from. Set the test-only Stripe restricted key as a sensitive environment variable `STRIPE_SECRET_KEY`, the verified monthly price ID as `RENOVA_STRIPE_TEST_PRO_PRICE_ID`, and the preview-specific sandbox endpoint secret as `STRIPE_WEBHOOK_SECRET`. Never share or commit either secret.
4. Use a dedicated sandbox webhook pointed to the isolated Preview `/api/webhooks/stripe` URL; do not redirect the existing endpoint. Subscribe to Checkout completed and async payment succeeded; subscription created/updated/deleted; invoice paid and payment failed. Configure a test Customer Portal and test month-end cancellation and plan status.
5. Set `RENOVA_BILLING_TEST_ROUND` to a short pilot-run ID, then set the three preview-only flags `RENOVA_BILLING_ENABLED`, `STRIPE_BILLING_ENABLED`, and `RENOVA_BILLING_TEST_READY` to `true` for the controlled run. The same account and round reuse a Stripe idempotency key. Run the pilot within one day, with designated test accounts only. Do not rotate a round if its checkout could still be payable; confirm the session has expired or use a different designated test account.
6. Verify that a client account cannot open Checkout, checkout uses EUR test mode at the expected amount and plan, a successful payment becomes active only via the webhook, replays do not duplicate activation, late events do not revert current state, failed renewals show in the portal, and cancellation closes access at the agreed effective date. Verify that accidental return URLs cannot enable billing or imply a charge.
7. Keep preview tax collection disabled until tax is intentionally tested using an isolated registration. The connected sandbox had no active registrations when reviewed. Before live use, confirm the applicable Croatian/EU VAT and invoicing setup with the business's accountant. [Stripe Tax for Croatia](https://docs.stripe.com/tax/supported-countries/european-union/collect-tax?tax-jurisdiction-european-union=croatia).

## Before any live launch

Decide the product/price with pilot feedback, ship and enforce the real Pro features, add a durable checkout attempt record and uniqueness/concurrency tests, cover disputes/refunds/fraud and reconciliation, and test the complete lifecycle with a separate Stripe sandbox and database first. Use the maintained Stripe SDK for webhook verification in the live implementation. Plan the customer communication and access rules for overdue or canceled subscriptions. This branch has a hard Preview-only gate; a production billing launch is a separate reviewed change.
