-- Deliberately test-only. Does not provision an environment, order, or entitlement.
create table renova_private.client_calculator_checkout_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  price_id text not null check(price_id ~ '^price_[A-Za-z0-9]+$'),
  amount integer not null check(amount between 1 and 100000),
  state text not null default 'open' check(state in ('open','closed','paid','held')),
  session_id text unique check(session_id ~ '^cs_test_[A-Za-z0-9_]+$'),
  payment_id text unique check(payment_id ~ '^pi_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now()
);
create unique index client_calculator_one_open on renova_private.client_calculator_checkout_orders(user_id) where state='open';
create table renova_private.client_calculator_checkout_events (
  id text primary key check(id ~ '^evt_[A-Za-z0-9]+$'),
  order_id uuid not null references renova_private.client_calculator_checkout_orders(id) on delete cascade
);
revoke all on renova_private.client_calculator_checkout_orders, renova_private.client_calculator_checkout_events from public, anon, authenticated, service_role;

create function public.reserve_client_calculator_test_order(p_user uuid,p_price text,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o renova_private.client_calculator_checkout_orders%rowtype;
begin
  if not exists(select 1 from renova_private.client_calculator_environment where singleton and not livemode)
     or not exists(select 1 from public.profiles where id=p_user and role='client' for update)
  then return jsonb_build_object('status','unavailable'); end if;
  if exists(select 1 from renova_private.client_calculator_entitlements
     where user_id=p_user and not livemode and status='active' and valid_from<=now() and valid_until>now())
  then return jsonb_build_object('status','ready'); end if;
  select * into o from renova_private.client_calculator_checkout_orders where user_id=p_user and state='open';
  if not found then
    insert into renova_private.client_calculator_checkout_orders(user_id,price_id,amount)
      values(p_user,p_price,p_amount) returning * into o;
  end if;
  -- Same-price/payload only. The caller never silently starts a second order.
  if o.price_id is distinct from p_price or o.amount is distinct from p_amount
    then return jsonb_build_object('status','pending'); end if;
  return jsonb_build_object('status','open','id',o.id,'createdAt',o.created_at,'sessionId',o.session_id);
end;
$$;

create function public.apply_client_calculator_test_checkout_event(
  p_event text,p_order uuid,p_user uuid,p_session text,p_payment text,p_price text,p_amount integer,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare o renova_private.client_calculator_checkout_orders%rowtype;
begin
  if not exists(select 1 from renova_private.client_calculator_environment where singleton and not livemode)
     or p_action is null or p_action not in ('paid','held','closed') or p_session is null
     or (p_action in ('paid','held') and p_payment is null) then return false; end if;
  -- Serializes checkout creation, purchase, and reversal for this client across concurrent deliveries.
  perform 1 from public.profiles where id=p_user and role='client' for update;
  if not found then return false; end if;
  select * into o from renova_private.client_calculator_checkout_orders where id=p_order and user_id=p_user for update;
  if not found or p_price is distinct from o.price_id or p_amount is distinct from o.amount
     or (o.session_id is not null and o.session_id is distinct from p_session)
     or (o.payment_id is not null and p_payment is not null and o.payment_id is distinct from p_payment) then return false; end if;
  insert into renova_private.client_calculator_checkout_events(id,order_id) values(p_event,p_order) on conflict do nothing;
  if not found then return exists(select 1 from renova_private.client_calculator_checkout_events where id=p_event and order_id=p_order); end if;
  update renova_private.client_calculator_checkout_orders set session_id=p_session,payment_id=coalesce(p_payment,o.payment_id),
    state=case when p_action='held' or o.state='held' then 'held'
               when p_action='paid' then 'paid' when o.state='open' then 'closed' else o.state end
    where id=p_order;
  if p_action='held' then
    update renova_private.client_calculator_entitlements set status='held',verified_at=now()
      where user_id=p_user and not livemode and provider_payment_id=p_payment;
  elsif p_action='paid' and o.state in ('open','closed') then
    insert into renova_private.client_calculator_entitlements(user_id,livemode,provider_payment_id,status,valid_from,valid_until)
      values(p_user,false,p_payment,'active',now(),now()+interval '30 days')
    on conflict (user_id,livemode,feature) do update set
      provider_payment_id=excluded.provider_payment_id,status='active',valid_from=excluded.valid_from,
      valid_until=excluded.valid_until,verified_at=now()
      where client_calculator_entitlements.provider_payment_id<>excluded.provider_payment_id
        and (client_calculator_entitlements.status<>'active' or client_calculator_entitlements.valid_until<=now());
  end if;
  return true;
end;
$$;
revoke all on function public.reserve_client_calculator_test_order(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.apply_client_calculator_test_checkout_event(text,uuid,uuid,text,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.reserve_client_calculator_test_order(uuid,text,integer) to service_role;
grant execute on function public.apply_client_calculator_test_checkout_event(text,uuid,uuid,text,text,text,integer,text) to service_role;

create function public.lookup_client_calculator_test_order(p_order uuid)
returns uuid language sql stable security definer set search_path='' as $$
 select o.user_id from renova_private.client_calculator_checkout_orders o
 join renova_private.client_calculator_environment e on e.singleton and not e.livemode
 where o.id=p_order;
$$;
revoke all on function public.lookup_client_calculator_test_order(uuid) from public,anon,authenticated;
grant execute on function public.lookup_client_calculator_test_order(uuid) to service_role;


-- Bind the returned Checkout Session before sharing its URL, so later tries can retrieve
-- that same open session without relying on an expiring provider idempotency key.
create function public.bind_client_calculator_test_session(p_order uuid,p_user uuid,p_session text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_session is null or not exists(select 1 from renova_private.client_calculator_environment where singleton and not livemode)
  then return false; end if;
  perform 1 from public.profiles where id=p_user and role='client' for update;
  if not found then return false; end if;
  update renova_private.client_calculator_checkout_orders set session_id=p_session
  where id=p_order and user_id=p_user and state='open' and (session_id is null or session_id=p_session);
  return found;
end;
$$;
revoke all on function public.bind_client_calculator_test_session(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.bind_client_calculator_test_session(uuid,uuid,text) to service_role;
