-- Change orders are separate from the immutable accepted quote.
-- A contractor can request additional scope; only the project client can approve it.
create table if not exists public.project_change_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  accepted_quote_id uuid not null references public.quotes(id) on delete restrict,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  reason text not null check (char_length(btrim(reason)) between 5 and 1500),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  total_delta_eur numeric(14,2) not null check (total_delta_eur > 0),
  additional_days integer check (additional_days is null or additional_days between 0 and 3650),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  decision_note text check (decision_note is null or char_length(decision_note) <= 1000),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint project_change_orders_decision_consistency check (
    (status = 'pending' and decided_at is null)
    or (status in ('accepted','rejected') and decided_at is not null)
  )
);

create index if not exists project_change_orders_project_created_idx
  on public.project_change_orders(project_id, created_at desc);
create index if not exists project_change_orders_pending_idx
  on public.project_change_orders(project_id, status) where status = 'pending';

alter table public.project_change_orders enable row level security;
revoke all on public.project_change_orders from anon, authenticated, public;
grant select on public.project_change_orders to authenticated;
grant all on public.project_change_orders to service_role;

create policy "Project participants read change orders"
  on public.project_change_orders for select to authenticated
  using (
    client_id = (select auth.uid())
    or (
      contractor_id = (select auth.uid())
      and exists (
        select 1 from public.quotes q
        where q.id = project_change_orders.accepted_quote_id
          and q.project_id = project_change_orders.project_id
          and q.contractor_id = (select auth.uid())
          and q.status = 'accepted'
      )
    )
    or (select private.current_profile_role()) = 'admin'::public.user_role
  );

create or replace function public.submit_project_change_order(
  p_project_id uuid,
  p_title text,
  p_reason text,
  p_items jsonb,
  p_additional_days integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_quote public.quotes%rowtype;
  v_project public.projects%rowtype;
  v_total numeric(14,2) := 0;
  v_item jsonb;
  v_qty numeric;
  v_price numeric;
  v_vat numeric;
  v_line numeric;
  v_id uuid;
begin
  if v_user_id is null or (select private.current_profile_role()) is distinct from 'contractor'::public.user_role then
    raise exception 'Samo prijavljeni izvođač može predložiti dodatne radove.';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 3 and 120
     or p_reason is null or char_length(btrim(p_reason)) not between 5 and 1500 then
    raise exception 'Unesi naziv i razlog dodatnih radova.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Dodaj između 1 i 30 stavki dodatnih radova.';
  end if;
  if p_additional_days is not null and p_additional_days not between 0 and 3650 then
    raise exception 'Dodatno trajanje mora biti između 0 i 3650 dana.';
  end if;

  select * into v_project from public.projects p
  where p.id = p_project_id for update;
  if not found or v_project.status not in ('quoted'::public.project_status,'in_progress'::public.project_status) then
    raise exception 'Dodatni radovi mogu se predložiti samo na aktivnom projektu s prihvaćenom ponudom.';
  end if;
  select * into v_quote from public.quotes q
  where q.project_id = p_project_id and q.contractor_id = v_user_id and q.status = 'accepted'
  order by q.created_at desc limit 1 for share;
  if not found then
    raise exception 'Samo odabrani izvođač može predložiti dodatne radove.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
      or coalesce(length(btrim(v_item->>'name')),0) not between 2 and 120
      or coalesce(length(btrim(v_item->>'unit')),0) not between 1 and 16 then
      raise exception 'Provjeri naziv i mjernu jedinicu svake stavke.';
    end if;
    begin
      v_qty := (v_item->>'quantity')::numeric;
      v_price := (v_item->>'unit_price_eur')::numeric;
      v_vat := coalesce((v_item->>'vat_rate_percent')::numeric,0);
    exception when others then
      raise exception 'Količina, cijena ili PDV stavke nisu valjani.';
    end;
    if v_qty <= 0 or v_qty > 1000000 or v_price < 0 or v_price > 100000000
      or v_vat not in (0,5,13,25) then
      raise exception 'Količina, cijena ili stopa PDV-a nisu valjani.';
    end if;
    v_line := round(v_qty * v_price * (1 + v_vat / 100),2);
    v_total := v_total + v_line;
  end loop;
  v_total := round(v_total,2);
  if v_total <= 0 or v_total > 100000000 then
    raise exception 'Ukupna cijena dodatnih radova mora biti veća od 0 €.';
  end if;

  insert into public.project_change_orders(
    project_id,accepted_quote_id,contractor_id,client_id,title,reason,items,total_delta_eur,additional_days
  ) values (
    p_project_id,v_quote.id,v_user_id,v_project.client_id,btrim(p_title),btrim(p_reason),p_items,v_total,p_additional_days
  ) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.decide_project_change_order(
  p_change_order_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.project_change_orders%rowtype;
  v_project public.projects%rowtype;
begin
  if auth.uid() is null or p_decision not in ('accepted','rejected') then
    raise exception 'Odluka nije valjana ili prijava nije aktivna.';
  end if;
  if p_note is not null and char_length(p_note) > 1000 then
    raise exception 'Napomena može imati najviše 1000 znakova.';
  end if;
  select * into v_order from public.project_change_orders
  where id = p_change_order_id for update;
  if not found or v_order.client_id <> auth.uid() then
    raise exception 'Odluku može donijeti samo klijent ovog projekta.';
  end if;
  if v_order.status <> 'pending' then
    raise exception 'O ovom prijedlogu već je odlučeno.';
  end if;
  select * into v_project from public.projects where id = v_order.project_id for update;
  if not found or v_project.status not in ('quoted'::public.project_status,'in_progress'::public.project_status) then
    raise exception 'Projekt više nije aktivan za promjene opsega.';
  end if;
  if not exists (
    select 1 from public.quotes q
    where q.id = v_order.accepted_quote_id
      and q.project_id = v_order.project_id
      and q.contractor_id = v_order.contractor_id
      and q.status = 'accepted'
  ) then
    raise exception 'Prihvaćena izvorna ponuda više nije aktivna.';
  end if;
  update public.project_change_orders
  set status = p_decision, decision_note = nullif(btrim(p_note),''), decided_at = now()
  where id = p_change_order_id and status = 'pending';
end;
$$;

revoke all on function public.submit_project_change_order(uuid,text,text,jsonb,integer) from public,anon;
grant execute on function public.submit_project_change_order(uuid,text,text,jsonb,integer) to authenticated;
revoke all on function public.decide_project_change_order(uuid,text,text) from public,anon;
grant execute on function public.decide_project_change_order(uuid,text,text) to authenticated;

comment on table public.project_change_orders is
  'Separate client-approved scope changes. The accepted original quote is never overwritten; no payment is charged automatically.';
