-- Cost and settlement telemetry for one-off paid quote analysis.
-- AI cost is an estimate based on operator-configured per-million-token prices.
-- Stripe fee/net are sourced from the actual EUR balance transaction when available.
alter table public.external_quote_analysis_purchases
  add column if not exists ai_input_tokens_total bigint not null default 0 check (ai_input_tokens_total >= 0),
  add column if not exists ai_output_tokens_total bigint not null default 0 check (ai_output_tokens_total >= 0),
  add column if not exists ai_cost_usd_estimate_total numeric(12,6),
  add column if not exists ai_model_last_used text,
  add column if not exists ai_cost_recorded_at timestamptz,
  add column if not exists stripe_fee_eur numeric(12,4),
  add column if not exists stripe_net_after_fee_eur numeric(12,4),
  add column if not exists stripe_fee_currency text,
  add column if not exists stripe_fee_recorded_at timestamptz;

alter table public.external_quote_analysis_purchases
  add constraint external_quote_analysis_ai_cost_nonnegative
    check (ai_cost_usd_estimate_total is null or ai_cost_usd_estimate_total >= 0),
  add constraint external_quote_analysis_stripe_fee_nonnegative
    check (stripe_fee_eur is null or stripe_fee_eur >= 0),
  add constraint external_quote_analysis_stripe_currency_eur
    check (stripe_fee_currency is null or stripe_fee_currency = 'eur');

comment on column public.external_quote_analysis_purchases.ai_cost_usd_estimate_total is
  'Cumulative estimated model cost in USD, only populated when per-million-token rates are configured.';
comment on column public.external_quote_analysis_purchases.stripe_fee_eur is
  'Actual Stripe balance transaction processing fee in EUR; null until Stripe returns an EUR settlement balance transaction.';
comment on column public.external_quote_analysis_purchases.stripe_net_after_fee_eur is
  'Actual EUR balance transaction net after Stripe fee, before VAT/tax settlement and other operating costs.';
