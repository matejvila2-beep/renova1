-- One-off paid external quote analysis purchases (€2.99).
-- Purchases are created/updated only by trusted server routes and Stripe webhooks.
create table if not exists public.external_quote_analysis_purchases (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.profiles(id) on delete cascade,
 project_id uuid not null references public.projects(id) on delete cascade,
 external_quote_id uuid not null references public.external_quotes(id) on delete cascade,
 amount_eur numeric(10,2) not null default 2.99 check(amount_eur=2.99),
 currency text not null default 'eur' check(currency='eur'),
 status text not null default 'pending' check(status in ('pending','paid','processing','completed','failed','analysis_failed','expired','refunded')),
 stripe_checkout_session_id text unique,
 stripe_payment_intent_id text,
 stripe_event_id text,
 report jsonb,
 last_error text,
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 completed_at timestamptz,
 updated_at timestamptz not null default now()
);
create index if not exists external_quote_analysis_purchases_client_created_idx
 on public.external_quote_analysis_purchases(client_id,created_at desc);
create index if not exists external_quote_analysis_purchases_quote_idx
 on public.external_quote_analysis_purchases(external_quote_id,created_at desc);
alter table public.external_quote_analysis_purchases enable row level security;
revoke all on public.external_quote_analysis_purchases from public,anon,authenticated;
grant select on public.external_quote_analysis_purchases to authenticated;
grant all on public.external_quote_analysis_purchases to service_role;
create policy "Clients read their own paid quote analyses"
 on public.external_quote_analysis_purchases for select to authenticated
 using(client_id=(select auth.uid()));
create policy "Admins read all paid quote analyses"
 on public.external_quote_analysis_purchases for select to authenticated
 using((select private.current_profile_role())='admin'::user_role);
