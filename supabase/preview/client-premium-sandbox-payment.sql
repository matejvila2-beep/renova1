-- Sandbox only: records verified one-time Checkout payments. No prices or live billing are set here.
create table if not exists renova_private.client_premium_sandbox_payments (
 checkout_id text primary key check(checkout_id like 'cs_test_%'),
 intent_id text not null unique check(intent_id like 'pi_%'),
 client_id uuid not null references public.profiles(id),
 verified_at timestamptz not null default now(),
 expires_at timestamptz not null,
 refunded boolean not null default false
);
alter table renova_private.client_premium_sandbox_payments enable row level security;
revoke all on renova_private.client_premium_sandbox_payments from public, anon, authenticated;
create or replace function renova_private.has_client_premium_sandbox(p_client uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=p_client and p.role::text='client')
 and (
 exists(select 1 from renova_private.client_premium_preview_grants g where g.client_id=p_client and g.expires_at>now())
 or exists(select 1 from renova_private.client_premium_sandbox_payments p where p.client_id=p_client and not p.refunded and p.expires_at>now())
 )
$$;
revoke all on function renova_private.has_client_premium_sandbox(uuid) from public,anon,authenticated;
create or replace function public.has_client_premium_preview()
returns boolean language sql stable security definer set search_path='' as $$
 select renova_private.has_client_premium_sandbox((select auth.uid()))
$$;
revoke all on function public.has_client_premium_preview() from public,anon;
grant execute on function public.has_client_premium_preview() to authenticated;
-- Both browser return and webhook retries call this same service-role-only path.
create or replace function public.record_client_premium_sandbox_payment(p_checkout text,p_intent text,p_client uuid,p_refunded boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_checkout is null or p_intent is null or p_refunded is null
 or p_checkout !~ '^cs_test_[A-Za-z0-9]+$' or p_intent !~ '^pi_[A-Za-z0-9]+$'
 or not exists(select 1 from public.profiles p where p.id=p_client and p.role::text='client') then return false; end if;
 insert into renova_private.client_premium_sandbox_payments as current(checkout_id,intent_id,client_id,expires_at,refunded)
 values(p_checkout,p_intent,p_client,now()+interval '90 days',p_refunded)
 on conflict(checkout_id) do update set refunded=current.refunded or excluded.refunded
 where current.client_id=excluded.client_id and current.intent_id=excluded.intent_id;
 return found;
exception when unique_violation then return false;
end $$;
revoke all on function public.record_client_premium_sandbox_payment(text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.record_client_premium_sandbox_payment(text,text,uuid,boolean) to service_role;
-- Connect the project counter to the same entitlement used by the report.
create or replace function renova_private.enforce_project_limit_preview()
returns trigger language plpgsql security definer set search_path='' as $$
declare previous_client uuid;
declare next_client uuid;
declare premium boolean := false;
begin
 if not exists(select 1 from renova_private.project_limit_config where singleton and enabled) then return null; end if;
 if tg_op <> 'INSERT' and renova_private.is_active_published_project(old.status::text) then previous_client:=old.client_id; end if;
 if tg_op <> 'DELETE' and renova_private.is_active_published_project(new.status::text) then next_client:=new.client_id; end if;
 if previous_client is not distinct from next_client then return null; end if;
 if next_client is not null then
  premium := renova_private.has_client_premium_sandbox(next_client);
  insert into renova_private.client_active_project_usage as u(client_id,used) values(next_client,1)
  on conflict(client_id) do update set used=u.used+1 where premium or u.used<1;
  if not found then raise exception using errcode='P0001',message='RENOVA_ACTIVE_INQUIRY_LIMIT'; end if;
 end if;
 if previous_client is not null then
  update renova_private.client_active_project_usage set used=used-1 where client_id=previous_client and used>0;
 end if;
 return null;
end $$;
revoke all on function renova_private.enforce_project_limit_preview() from public,anon,authenticated;

create table if not exists renova_private.client_premium_sandbox_reservations (
 client_id uuid primary key references public.profiles(id),
 attempt_id uuid not null default gen_random_uuid(),
 expires_at timestamptz not null
);
alter table renova_private.client_premium_sandbox_reservations enable row level security;
revoke all on renova_private.client_premium_sandbox_reservations from public,anon,authenticated;
create or replace function public.reserve_renova_client_premium_checkout(p_client uuid)
returns table(attempt_id uuid, expires_epoch bigint)
language plpgsql security definer set search_path='' as $$
begin
 if p_client is null or not exists(select 1 from public.profiles p where p.id=p_client and p.role::text='client')
 or renova_private.has_client_premium_sandbox(p_client) then return; end if;
 return query insert into renova_private.client_premium_sandbox_reservations as r(client_id,expires_at)
 values(p_client,date_trunc('second',now()+interval '60 minutes'))
 on conflict(client_id) do update set
 attempt_id=case when r.expires_at<=now() then gen_random_uuid() else r.attempt_id end,
 expires_at=case when r.expires_at<=now() then excluded.expires_at else r.expires_at end
 returning r.attempt_id, extract(epoch from r.expires_at)::bigint;
end $$;
revoke all on function public.reserve_renova_client_premium_checkout(uuid) from public,anon,authenticated;
grant execute on function public.reserve_renova_client_premium_checkout(uuid) to service_role;
