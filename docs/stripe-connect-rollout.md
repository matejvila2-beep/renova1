# RENOVA Stripe Connect rollout

This integration is deliberately test-only until the platform's Connect, tax, pricing, and risk settings have been reviewed.

## Test environment variables

Set these only in Vercel Preview while testing:

| Variable | Purpose |
| --- | --- |
| `STRIPE_CONNECT_SECRET_KEY` | Stripe sandbox secret key. The server rejects live keys. |
| `RENOVA_CONNECT_ENABLED` | Set to `true` only after Connect is enabled on the sandbox. |
| `RENOVA_MARKETPLACE_PAYMENTS_ENABLED` | Keep `false` until the complete test flow passes. |
| `RENOVA_PLATFORM_FEE_BPS` | RENOVA application fee in basis points (for example, 500 = 5%). No default is assumed. |
| `RENOVA_MARKETPLACE_TAX_READY` | Set to `true` only after the tax approach is approved and configured in Stripe. |
| `RENOVA_MARKETPLACE_TAX_MODE` | `automatic` for configured Stripe Tax, or `manual` for an approved Stripe Tax Rate. |
| `RENOVA_MARKETPLACE_TAX_RATE_ID` | Required only when tax mode is `manual`. |

Never paste secret keys into source control, client-side variables, chat, or issue descriptions.

## Stripe sandbox setup

1. Enable Connect on the RENOVA sandbox.
2. Complete the Connect platform profile and review the marketplace funds flow.
3. Confirm that Croatia is supported for the intended connected-account configuration and EUR transfers.
4. Configure the sandbox webhook endpoint at the deployed RENOVA webhook URL with these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `payment_intent.succeeded`
   - `charge.refunded`
   - `refund.created`
   - `refund.updated`
   - `refund.failed`
   - `charge.dispute.created`
   - `charge.dispute.closed`
5. Use the existing `STRIPE_WEBHOOK_SECRET` for the endpoint that serves `/api/webhooks/stripe`.

## Funds flow and responsibilities

The current implementation uses destination charges and initially accepts cards only. A customer pays RENOVA through Checkout and Stripe transfers the connected contractor's share as part of the charge. RENOVA's application fee is configured per payment through `RENOVA_PLATFORM_FEE_BPS`. Checkout is blocked unless both the connected account's `stripe_transfers` and `payouts` capabilities are active.

Destination charges are not escrow and do not hold money until a milestone is approved. The checkout is created only after the client confirms the milestone. Because this implementation omits `on_behalf_of`, RENOVA is the settlement merchant in Stripe for these destination charges. Stripe debits the platform for destination-charge refunds and disputes; a refund must reverse the connected-account transfer and refund the application fee where appropriate. RENOVA's admin panel supports a full refund only for a paid milestone with no unresolved dispute. The Stripe refund request uses `reverse_transfer=true` and `refund_application_fee=true`; ambiguous API outcomes remain locked and can be safely reconciled using the same idempotency key. Partial refunds are not exposed in the admin UI. Complete Stripe's Connect platform setup and obtain legal/accounting review before enabling live payments.

## Tax and production release

Do not set `RENOVA_MARKETPLACE_TAX_READY=true` until the tax treatment is confirmed for RENOVA's role in the transaction and the matching Stripe Tax registrations or manual tax rates are configured. Stripe Tax does not collect tax in a jurisdiction without the required registration.

Production release requires a separate review of:
- live Connect platform eligibility and verification;
- platform loss liability, refunds, and chargeback operations;
- VAT/tax treatment and invoicing responsibilities;
- the final commission rate and Stripe fee economics;
- webhook delivery and replay tests;
- Supabase migrations and RLS verification.

No production flags, live Stripe settings, or production database migrations should be changed as part of the sandbox rollout.


## Initial payment-method scope

Only card payments are enabled in Checkout for the first test pass. SEPA Direct Debit and other delayed payment methods are intentionally not offered until asynchronous transfer failures, skipped transfers, and transfer reversals have dedicated handling and tests.


## Administrator refund workflow

1. Open Admin → Plaćanja and locate the paid milestone payment.
2. Confirm there is no unresolved milestone dispute and review the project evidence before proceeding.
3. Enter an internal reason and explicitly confirm the full refund.
4. RENOVA creates a Stripe Refund against the PaymentIntent with both `reverse_transfer=true` and `refund_application_fee=true`.
5. The payment stays `refund_pending` until Stripe confirms the result. Signed `refund.*` and `charge.refunded` webhook events synchronize the final state.
6. If the network outcome is ambiguous, do not create a new refund manually. Use “Provjeri / nastavi povrat” to retrieve the known Stripe refund or replay the same idempotent request. If Stripe cannot confirm an outcome, inspect the Stripe Dashboard before taking further action.

The admin action is test-key-only in this implementation. It does not settle contractual disputes, guarantee recovery of funds from a contractor, or make RENOVA an escrow provider.
