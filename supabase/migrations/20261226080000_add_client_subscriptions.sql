-- Client subscriptions are separate from contractor subscriptions and default to FREE.
create table if not exists public.client_subscriptions (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null unique references public.profiles(id) on delete cascade,
 plan text not null default 'free' check (plan in ('free','plus')),
 billing_interval text check (billing_interval in ('month','year')),
 status text not null default 'free' check (status in ('free','active','trialing','past_due','canceled','incomplete')),
 stripe_customer_id text,
 stripe_subscription_id text,
 current_period_start timestamptz,
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint client_subscription_plan_interval_check check (
  (plan='free' and billing_interval is null and status='free' and stripe_subscription_id is null)
  or (plan='plus' and billing_interval is not null and status<>'free')
 )
);

create unique index if not exists client_subscriptions_stripe_customer_uidx
 on public.client_subscriptions(stripe_customer_id) where stripe_customer_id is not null;
create unique index if not exists client_subscriptions_stripe_subscription_uidx
 on public.client_subscriptions(stripe_subscription_id) where stripe_subscription_id is not null;

alter table public.client_subscriptions enable row level security;
drop policy if exists "Clients read own subscription" on public.client_subscriptions;
create policy "Clients read own subscription"
 on public.client_subscriptions for select to authenticated
 using (client_id=(select auth.uid()) or (select private.current_profile_role())='admin'::public.user_role);

revoke all on public.client_subscriptions from anon,authenticated;
grant select on public.client_subscriptions to authenticated;
grant all on public.client_subscriptions to service_role;

create or replace function private.ensure_client_free_subscription()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.role='client'::public.user_role then
  insert into public.client_subscriptions(client_id,plan,status)
  values(new.id,'free','free')
  on conflict(client_id) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function private.ensure_client_free_subscription() from public,anon,authenticated;
drop trigger if exists ensure_client_free_subscription on public.profiles;
create trigger ensure_client_free_subscription
 after insert on public.profiles
 for each row execute function private.ensure_client_free_subscription();

insert into public.client_subscriptions(client_id,plan,status)
select id,'free','free' from public.profiles where role='client'::public.user_role
on conflict(client_id) do nothing;

