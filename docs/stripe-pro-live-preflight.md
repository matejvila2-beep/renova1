# RENOVA Pro live preflight (not an activation runbook)

This branch is based on the integrated #132 staging branch. It restores the existing `/api/webhooks/stripe` implementation byte-for-byte from main. The new isolated Pro Preview receiver is `/api/webhooks/stripe/pro`; only a new test endpoint would use it. Never repoint an existing live Stripe webhook to the Pro endpoint. Both the public checkout and Pro webhook still hard-gate on Preview with sandbox credentials. The new live preflight is a server-side validation helper not imported by any public route, so **no configuration change can turn on live Checkout through this branch**.

## Offline configuration checks

The preflight requires exact production site and project origin; explicit review, terms and fiscal approvals; separate restricted live Stripe key and live Pro webhook secret; a distinct production Supabase secret; an explicit Stripe live Product + Price; and intentional inclusive/exclusive taxation. Public price would come exclusively from an active, licensed, per-unit, monthly EUR Stripe Price verified against that Product, including tax behavior. No public amount, automatic tax, or renewal launch is assumed.

## Gates for a future separate live rollout

- Obtain actual terms and cancellation/refund policy approval plus Croatian/EU accounting determination, invoice requirements and tax registration. Relevant starting point: [Stripe Tax for Croatia](https://docs.stripe.com/tax/supported-countries/european-union/collect-tax?tax-jurisdiction=european-union=croatia). Environment flags are not legal determinations.
- Pin and verify the maintained Stripe server SDK and lock dependencies before a live handler is introduced. Finish supported signature validation, payment recovery and manual/automatic reconciliation for refunds, disputes and early fraud warnings. Document how ordering, retries, alerts and failures are surfaced.
- In the dedicated sandbox, verify the entire checkout, webhook, expiry, cancellation and Portal flow against isolated Supabase, including the dedicated route. Exact fees, billing details, notices and app event authorizations must be verifiable before live.
- Retain the durable reservation and mode-bound event ordering; validate legacy writer isolation and test/live secret scoping. Do not configure production entitlement mode or enable a production checkout route until the live plan is reviewed and these gates pass.
- If it becomes necessary to support hosted Stripe endpoint retries during a temporary Checkout pause, separate purchase authorization from live webhook reconciliation. Never switch off a required webhook simply to pause new checkouts.

No credentials or real Stripe resources were created, changed, or configured by this draft.
