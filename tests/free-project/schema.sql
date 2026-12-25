-- Test fixture: schema-only free marketplace flow, pinned on 2026-12-26.
-- Existing deploy predates the replayable migrations. No application row data included.
-- This is NOT a deployment migration. Apply only to disposable Supabase.
create schema private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
create type public."project_status" as enum ('draft','open','quoted','in_progress','completed','cancelled');
create type public."user_role" as enum ('client','contractor','admin');
create table public."contractor_profiles" (
  "user_id" uuid not null,
  "company_name" text not null,
  "description" text,
  "services" text[] default '{}'::text[] not null,
  "service_areas" text[] default '{}'::text[] not null,
  "website" text,
  "verified_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "logo_path" text,
  "portfolio_paths" text[] default ARRAY[]::text[] not null
);
alter table public."contractor_profiles" enable row level security;
revoke all on public."contractor_profiles" from anon, authenticated;
create table public."contractor_subscriptions" (
  "id" uuid default gen_random_uuid() not null,
  "contractor_id" uuid not null,
  "plan" text default 'free'::text not null,
  "billing_interval" text,
  "status" text default 'free'::text not null,
  "stripe_customer_id" text,
  "stripe_subscription_id" text,
  "current_period_start" timestamp with time zone,
  "current_period_end" timestamp with time zone,
  "cancel_at_period_end" boolean default false not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);
alter table public."contractor_subscriptions" enable row level security;
revoke all on public."contractor_subscriptions" from anon, authenticated;
create table public."market_quote_contributions" (
  "id" bigint generated always as identity not null,
  "quote_id" uuid not null,
  "city" text,
  "property_type" text,
  "area_m2" numeric,
  "total_eur" numeric not null,
  "accepted_at" timestamp with time zone default now() not null
);
alter table public."market_quote_contributions" enable row level security;
revoke all on public."market_quote_contributions" from anon, authenticated;
create table public."notifications" (
  "id" uuid default gen_random_uuid() not null,
  "user_id" uuid not null,
  "project_id" uuid,
  "notification_type" text not null,
  "title" text not null,
  "body" text not null,
  "href" text,
  "read_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null
);
alter table public."notifications" enable row level security;
revoke all on public."notifications" from anon, authenticated;
create table public."profiles" (
  "id" uuid not null,
  "role" user_role default 'client'::user_role not null,
  "full_name" text,
  "phone" text,
  "city" text,
  "created_at" timestamp with time zone default now() not null
);
alter table public."profiles" enable row level security;
revoke all on public."profiles" from anon, authenticated;
create table public."project_members" (
  "project_id" uuid not null,
  "user_id" uuid not null,
  "member_role" text not null
);
alter table public."project_members" enable row level security;
revoke all on public."project_members" from anon, authenticated;
create table public."project_tasks" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "phase" text default 'Ostalo'::text not null,
  "title" text not null,
  "weight" numeric(8,2) default 1 not null,
  "is_completed" boolean default false not null,
  "created_by" uuid default auth.uid() not null,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "planned_start" date,
  "planned_end" date,
  "estimated_cost_eur" numeric(12,2) default 0 not null
);
alter table public."project_tasks" enable row level security;
revoke all on public."project_tasks" from anon, authenticated;
create table public."projects" (
  "id" uuid default gen_random_uuid() not null,
  "client_id" uuid not null,
  "title" text not null,
  "property_type" text not null,
  "city" text not null,
  "area_m2" numeric not null,
  "budget_eur" numeric,
  "description" text,
  "status" project_status default 'draft'::project_status not null,
  "progress_percent" integer default 0 not null,
  "created_at" timestamp with time zone default now() not null
);
alter table public."projects" enable row level security;
revoke all on public."projects" from anon, authenticated;
create table public."quote_line_items" (
  "id" uuid default gen_random_uuid() not null,
  "quote_id" uuid not null,
  "name" text not null,
  "category" text default 'radovi'::text not null,
  "quantity" numeric(14,3) not null,
  "unit" text not null,
  "unit_price_eur" numeric(14,2) not null,
  "vat_rate_percent" numeric(5,2) default 25 not null,
  "price_includes_vat" boolean default true not null,
  "line_total_eur" numeric(14,2) not null,
  "created_at" timestamp with time zone default now() not null
);
alter table public."quote_line_items" enable row level security;
revoke all on public."quote_line_items" from anon, authenticated;
create table public."quotes" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "contractor_id" uuid not null,
  "total_eur" numeric not null,
  "description" text,
  "valid_until" date,
  "status" text default 'sent'::text not null,
  "created_at" timestamp with time zone default now() not null
);
alter table public."quotes" enable row level security;
revoke all on public."quotes" from anon, authenticated;
CREATE OR REPLACE FUNCTION public.complete_project(p_project_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Potrebna je prijava.'; END IF;
 UPDATE public.projects p SET status='completed'
 WHERE p.id=p_project_id AND p.client_id=auth.uid()
 AND EXISTS (SELECT 1 FROM public.quotes q WHERE q.project_id=p.id AND q.status='accepted');
 IF NOT FOUND THEN RAISE EXCEPTION 'Projekt može završiti samo klijent nakon prihvaćanja ponude.'; END IF;
END;
$function$;
CREATE OR REPLACE FUNCTION private.current_profile_role()
 RETURNS user_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.role from public.profiles p where p.id = (select auth.uid());
$function$;
CREATE OR REPLACE FUNCTION private.is_project_member(pid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.project_members m
    where m.project_id = pid and m.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.projects p
    where p.id = pid and p.client_id = (select auth.uid())
  );
$function$;
CREATE OR REPLACE FUNCTION private.text_array_values_valid(p_values text[], p_min_length integer, p_max_length integer)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select not exists (
    select 1
    from pg_catalog.unnest(coalesce(p_values, '{}'::text[])) as valueset(value)
    where pg_catalog.char_length(pg_catalog.btrim(value)) < p_min_length
       or pg_catalog.char_length(pg_catalog.btrim(value)) > p_max_length
  );
$function$;
CREATE OR REPLACE FUNCTION private.create_renova_notification(p_user_id uuid, p_project_id uuid, p_type text, p_title text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_user_id is null or p_user_id = auth.uid() then return; end if;
 insert into public.notifications(user_id,project_id,notification_type,title,body,href)
 values (p_user_id,p_project_id,p_type,p_title,p_body,'/projekt/'||p_project_id::text);
end;
$function$;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_role public.user_role;
  v_name text;
  v_city text;
  v_phone text;
  v_company text;
  v_services text[];
  v_areas text[];
BEGIN
  v_role := CASE WHEN new.raw_user_meta_data->>'role' = 'contractor' THEN 'contractor'::public.user_role ELSE 'client'::public.user_role END;
  v_name := nullif(btrim(new.raw_user_meta_data->>'full_name'), '');
  v_city := left(nullif(btrim(new.raw_user_meta_data->>'city'), ''), 100);
  v_phone := left(nullif(btrim(new.raw_user_meta_data->>'phone'), ''), 40);
  INSERT INTO public.profiles(id, role, full_name, city, phone) VALUES (new.id, v_role, v_name, v_city, v_phone);
  IF v_role = 'contractor'::public.user_role THEN
    INSERT INTO public.contractor_subscriptions(contractor_id, plan, billing_interval, status)
    VALUES (new.id, 'free', NULL, 'free') ON CONFLICT (contractor_id) DO NOTHING;
    v_company := left(nullif(btrim(new.raw_user_meta_data->>'company_name'), ''), 120);
    SELECT coalesce(array_agg(value), ARRAY[]::text[]) INTO v_services
    FROM (SELECT DISTINCT left(btrim(value),80) AS value FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(new.raw_user_meta_data->'services')='array' THEN new.raw_user_meta_data->'services' ELSE '[]'::jsonb END) WHERE btrim(value)<>'' LIMIT 20) s;
    SELECT coalesce(array_agg(value ORDER BY priority,value), ARRAY[]::text[]) INTO v_areas
    FROM (SELECT DISTINCT left(btrim(value),100) AS value, CASE WHEN lower(btrim(value))=lower(coalesce(v_city,'')) THEN 0 ELSE 1 END AS priority FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(new.raw_user_meta_data->'service_areas')='array' THEN new.raw_user_meta_data->'service_areas' ELSE '[]'::jsonb END) WHERE btrim(value)<>'' LIMIT 30) a;
    IF v_company IS NOT NULL AND cardinality(v_services)>0 AND cardinality(v_areas)>0 THEN
      INSERT INTO public.contractor_profiles(user_id,company_name,services,service_areas) VALUES(new.id,v_company,v_services,v_areas) ON CONFLICT(user_id) DO NOTHING;
    END IF;
  END IF;
  RETURN new;
END;
$function$;
CREATE OR REPLACE FUNCTION private.capture_accepted_market_quote()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare p record;
begin
 if new.status = 'accepted' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
  select city, property_type, area_m2 into p from public.projects where id = new.project_id;
  insert into public.market_quote_contributions(quote_id,city,property_type,area_m2,total_eur,accepted_at)
  values(new.id,p.city,p.property_type,p.area_m2,new.total_eur,now())
  on conflict(quote_id) do update set city=excluded.city, property_type=excluded.property_type, area_m2=excluded.area_m2, total_eur=excluded.total_eur, accepted_at=excluded.accepted_at;
 elsif tg_op = 'UPDATE' and old.status = 'accepted' and new.status <> 'accepted' then
  delete from public.market_quote_contributions where quote_id=new.id;
 end if;
 return new;
end $function$;
CREATE OR REPLACE FUNCTION private.guard_quote_client_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is not null then
    if old.status <> 'sent' then
      raise exception 'Only sent quotes can be decided by the client'
        using errcode = '42501';
    end if;

    if new.id is distinct from old.id
       or new.project_id is distinct from old.project_id
       or new.contractor_id is distinct from old.contractor_id
       or new.total_eur is distinct from old.total_eur
       or new.description is distinct from old.description
       or new.valid_until is distinct from old.valid_until
       or new.created_at is distinct from old.created_at then
      raise exception 'Clients may only accept or reject a quote'
        using errcode = '42501';
    end if;

    if new.status not in ('accepted','rejected') then
      raise exception 'Invalid client quote decision'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.notify_new_quote()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare project_title text;
begin
 select title into project_title from public.projects where id=NEW.project_id;
 perform private.create_renova_notification(
  (select client_id from public.projects where id=NEW.project_id),
  NEW.project_id,'new_quote','Stigla je nova ponuda',
  'Za projekt "'||coalesce(project_title,'Renovacija')||'" pristigla je nova ponuda.'
 );
 return NEW;
end;
$function$;
CREATE OR REPLACE FUNCTION private.notify_quote_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare project_title text; ntype text; message text;
begin
 if OLD.status is distinct from NEW.status and NEW.status in ('accepted','rejected') then
  select title into project_title from public.projects where id=NEW.project_id;
  ntype := case when NEW.status='accepted' then 'quote_accepted' else 'quote_rejected' end;
  message := case when NEW.status='accepted' then 'Klijent je prihvatio tvoju ponudu za projekt "' else 'Klijent je odbio tvoju ponudu za projekt "' end || coalesce(project_title,'Renovacija') || '".';
  perform private.create_renova_notification(NEW.contractor_id,NEW.project_id,ntype,
   case when NEW.status='accepted' then 'Ponuda je prihvaćena' else 'Ponuda je odbijena' end,message);
 end if;
 return NEW;
end;
$function$;
CREATE OR REPLACE FUNCTION private.on_quote_status_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.status = 'accepted' and old.status is distinct from new.status then
    update public.projects
       set status = 'quoted'
     where id = new.project_id and client_id = (select auth.uid());

    update public.quotes
       set status = 'rejected'
     where project_id = new.project_id
       and id <> new.id
       and status = 'sent';

    insert into public.project_members(project_id, user_id, member_role)
    values (new.project_id, new.contractor_id, 'contractor')
    on conflict (project_id, user_id) do nothing;
  end if;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.add_project_creator_as_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.project_members(project_id, user_id, member_role)
  values (new.id, new.client_id, 'client')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.guard_project_client_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Internal nested triggers may update status/progress after quote or progress events.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if auth.uid() is not null then
    if new.client_id is distinct from old.client_id
       or new.status is distinct from old.status
       or new.progress_percent is distinct from old.progress_percent
       or new.created_at is distinct from old.created_at then
      raise exception 'Protected project fields can only be changed by internal workflows'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION private.notify_project_status_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare member record; status_label text;
begin
 if OLD.status is distinct from NEW.status then
  status_label := case NEW.status::text
   when 'open' then 'otvoren'
   when 'quoted' then 'ima prihvaćenu ponudu'
   when 'in_progress' then 'u tijeku'
   when 'completed' then 'završen'
   when 'cancelled' then 'otkazan'
   else NEW.status::text end;
  for member in
   select user_id from public.project_members where project_id=NEW.id
   union select NEW.client_id
  loop
   perform private.create_renova_notification(member.user_id,NEW.id,'project_status',
    'Promjena statusa projekta','Projekt "'||coalesce(NEW.title,'Renovacija')||'" sada je: '||status_label||'.');
  end loop;
 end if;
 return NEW;
end;
$function$;
CREATE OR REPLACE FUNCTION private.recalculate_project_task_progress()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target_project uuid; total_weight numeric; completed_weight numeric; calculated integer;
begin
 target_project := case when tg_op='DELETE' then old.project_id else new.project_id end;
 select coalesce(sum(weight),0),coalesce(sum(weight) filter(where is_completed),0)
 into total_weight,completed_weight from public.project_tasks where project_id=target_project;
 calculated := case when total_weight=0 then 0 else round((completed_weight/total_weight)*100)::integer end;
 update public.projects set progress_percent=calculated where id=target_project;
 if tg_op='UPDATE' and old.project_id is distinct from new.project_id then
  select coalesce(sum(weight),0),coalesce(sum(weight) filter(where is_completed),0)
  into total_weight,completed_weight from public.project_tasks where project_id=old.project_id;
  calculated := case when total_weight=0 then 0 else round((completed_weight/total_weight)*100)::integer end;
  update public.projects set progress_percent=calculated where id=old.project_id;
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end;
$function$;
CREATE OR REPLACE FUNCTION private.set_project_task_completion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.is_completed then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;
  return new;
end;
$function$;
alter table public."contractor_profiles" add constraint "contractor_profiles_areas_values_check" CHECK (private.text_array_values_valid(service_areas, 1, 100));
alter table public."contractor_profiles" add constraint "contractor_profiles_company_name_length_check" CHECK (((char_length(btrim(company_name)) >= 2) AND (char_length(btrim(company_name)) <= 120)));
alter table public."contractor_profiles" add constraint "contractor_profiles_description_length_check" CHECK (((description IS NULL) OR (char_length(description) <= 2000)));
alter table public."contractor_profiles" add constraint "contractor_profiles_pkey" PRIMARY KEY (user_id);
alter table public."contractor_profiles" add constraint "contractor_profiles_service_areas_count_check" CHECK (((cardinality(service_areas) >= 1) AND (cardinality(service_areas) <= 30)));
alter table public."contractor_profiles" add constraint "contractor_profiles_services_count_check" CHECK (((cardinality(services) >= 1) AND (cardinality(services) <= 20)));
alter table public."contractor_profiles" add constraint "contractor_profiles_services_values_check" CHECK (private.text_array_values_valid(services, 1, 80));
alter table public."contractor_profiles" add constraint "contractor_profiles_website_length_check" CHECK (((website IS NULL) OR (char_length(btrim(website)) <= 255)));
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_billing_interval_check" CHECK ((billing_interval = ANY (ARRAY['month'::text, 'year'::text])));
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_contractor_id_key" UNIQUE (contractor_id);
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_paid_interval" CHECK ((((plan = 'free'::text) AND (billing_interval IS NULL) AND (stripe_subscription_id IS NULL)) OR ((plan <> 'free'::text) AND (billing_interval IS NOT NULL))));
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_pkey" PRIMARY KEY (id);
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_plan_check" CHECK ((plan = ANY (ARRAY['free'::text, 'start'::text, 'pro'::text, 'business'::text])));
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_status_check" CHECK ((status = ANY (ARRAY['free'::text, 'incomplete'::text, 'trialing'::text, 'active'::text, 'past_due'::text, 'canceled'::text, 'unpaid'::text])));
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_stripe_customer_id_key" UNIQUE (stripe_customer_id);
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_stripe_subscription_id_key" UNIQUE (stripe_subscription_id);
alter table public."market_quote_contributions" add constraint "market_quote_contributions_pkey" PRIMARY KEY (id);
alter table public."market_quote_contributions" add constraint "market_quote_contributions_quote_id_key" UNIQUE (quote_id);
alter table public."market_quote_contributions" add constraint "market_quote_contributions_total_eur_check" CHECK ((total_eur > (0)::numeric));
alter table public."notifications" add constraint "notifications_notification_type_check" CHECK ((notification_type = ANY (ARRAY['new_quote'::text, 'quote_accepted'::text, 'quote_rejected'::text, 'project_status'::text, 'new_project_inquiry'::text])));
alter table public."notifications" add constraint "notifications_pkey" PRIMARY KEY (id);
alter table public."profiles" add constraint "profiles_city_length_check" CHECK (((city IS NULL) OR (char_length(btrim(city)) <= 100)));
alter table public."profiles" add constraint "profiles_full_name_length_check" CHECK (((full_name IS NULL) OR ((char_length(btrim(full_name)) >= 1) AND (char_length(btrim(full_name)) <= 120))));
alter table public."profiles" add constraint "profiles_phone_length_check" CHECK (((phone IS NULL) OR (char_length(btrim(phone)) <= 40)));
alter table public."profiles" add constraint "profiles_pkey" PRIMARY KEY (id);
alter table public."project_members" add constraint "project_members_member_role_check" CHECK ((member_role = ANY (ARRAY['client'::text, 'contractor'::text])));
alter table public."project_members" add constraint "project_members_pkey" PRIMARY KEY (project_id, user_id);
alter table public."project_tasks" add constraint "project_tasks_estimated_cost_eur_check" CHECK ((estimated_cost_eur >= (0)::numeric));
alter table public."project_tasks" add constraint "project_tasks_phase_check" CHECK (((char_length(phase) >= 2) AND (char_length(phase) <= 60)));
alter table public."project_tasks" add constraint "project_tasks_pkey" PRIMARY KEY (id);
alter table public."project_tasks" add constraint "project_tasks_title_check" CHECK (((char_length(title) >= 2) AND (char_length(title) <= 160)));
alter table public."project_tasks" add constraint "project_tasks_weight_check" CHECK (((weight > (0)::numeric) AND (weight <= (1000)::numeric)));
alter table public."projects" add constraint "projects_area_m2_check" CHECK ((area_m2 > (0)::numeric));
alter table public."projects" add constraint "projects_budget_nonnegative_check" CHECK (((budget_eur IS NULL) OR (budget_eur >= (0)::numeric)));
alter table public."projects" add constraint "projects_city_length_check" CHECK (((char_length(btrim(city)) >= 2) AND (char_length(btrim(city)) <= 100)));
alter table public."projects" add constraint "projects_description_length_check" CHECK (((description IS NULL) OR (char_length(description) <= 4000)));
alter table public."projects" add constraint "projects_pkey" PRIMARY KEY (id);
alter table public."projects" add constraint "projects_progress_percent_check" CHECK (((progress_percent >= 0) AND (progress_percent <= 100)));
alter table public."projects" add constraint "projects_property_type_length_check" CHECK (((char_length(btrim(property_type)) >= 2) AND (char_length(btrim(property_type)) <= 80)));
alter table public."projects" add constraint "projects_title_length_check" CHECK (((char_length(btrim(title)) >= 3) AND (char_length(btrim(title)) <= 140)));
alter table public."quote_line_items" add constraint "quote_line_items_category_check" CHECK ((category = ANY (ARRAY['radovi'::text, 'materijal'::text, 'oprema'::text, 'prijevoz'::text, 'ostalo'::text])));
alter table public."quote_line_items" add constraint "quote_line_items_line_total_eur_check" CHECK ((line_total_eur >= (0)::numeric));
alter table public."quote_line_items" add constraint "quote_line_items_name_check" CHECK (((length(name) >= 2) AND (length(name) <= 120)));
alter table public."quote_line_items" add constraint "quote_line_items_pkey" PRIMARY KEY (id);
alter table public."quote_line_items" add constraint "quote_line_items_quantity_check" CHECK ((quantity > (0)::numeric));
alter table public."quote_line_items" add constraint "quote_line_items_unit_check" CHECK (((length(unit) >= 1) AND (length(unit) <= 12)));
alter table public."quote_line_items" add constraint "quote_line_items_unit_price_eur_check" CHECK ((unit_price_eur >= (0)::numeric));
alter table public."quote_line_items" add constraint "quote_line_items_vat_rate_percent_check" CHECK ((vat_rate_percent = ANY (ARRAY[(0)::numeric, (5)::numeric, (13)::numeric, (25)::numeric])));
alter table public."quotes" add constraint "quotes_description_length_check" CHECK (((description IS NULL) OR (char_length(description) <= 3000)));
alter table public."quotes" add constraint "quotes_pkey" PRIMARY KEY (id);
alter table public."quotes" add constraint "quotes_project_id_contractor_id_key" UNIQUE (project_id, contractor_id);
alter table public."quotes" add constraint "quotes_status_check" CHECK ((status = ANY (ARRAY['sent'::text, 'accepted'::text, 'rejected'::text, 'withdrawn'::text])));
alter table public."quotes" add constraint "quotes_total_eur_check" CHECK ((total_eur >= (0)::numeric));
alter table public."quotes" add constraint "quotes_valid_until_reasonable_check" CHECK (((valid_until IS NULL) OR (valid_until <= ((created_at)::date + 365))));
alter table public."contractor_profiles" add constraint "contractor_profiles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."contractor_subscriptions" add constraint "contractor_subscriptions_contractor_id_fkey" FOREIGN KEY (contractor_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."market_quote_contributions" add constraint "market_quote_contributions_quote_id_fkey" FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE;
alter table public."notifications" add constraint "notifications_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."notifications" add constraint "notifications_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."profiles" add constraint "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."project_members" add constraint "project_members_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."project_members" add constraint "project_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."project_tasks" add constraint "project_tasks_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."project_tasks" add constraint "project_tasks_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."projects" add constraint "projects_client_id_fkey" FOREIGN KEY (client_id) REFERENCES profiles(id);
alter table public."quote_line_items" add constraint "quote_line_items_quote_id_fkey" FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE;
alter table public."quotes" add constraint "quotes_contractor_id_fkey" FOREIGN KEY (contractor_id) REFERENCES profiles(id);
alter table public."quotes" add constraint "quotes_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
create policy "Contractor inserts own company" on public."contractor_profiles" for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT private.current_profile_role() AS current_profile_role) = 'contractor'::user_role)));
create policy "Contractor profiles public read" on public."contractor_profiles" for SELECT to public using (true);
create policy "Contractor updates own company" on public."contractor_profiles" for UPDATE to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT private.current_profile_role() AS current_profile_role) = 'contractor'::user_role))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT private.current_profile_role() AS current_profile_role) = 'contractor'::user_role)));
create policy "Contractors can read their own subscription" on public."contractor_subscriptions" for SELECT to authenticated using (((contractor_id = ( SELECT auth.uid() AS uid)) OR (( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role)));
create policy "Admins read market quote contributions" on public."market_quote_contributions" for SELECT to authenticated using ((( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role));
create policy "Users mark own notifications read" on public."notifications" for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "Users read own notifications" on public."notifications" for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy "Users read own profile" on public."profiles" for SELECT to authenticated using (((id = ( SELECT auth.uid() AS uid)) OR (( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role)));
create policy "Users update own profile without changing role" on public."profiles" for UPDATE to authenticated using ((id = ( SELECT auth.uid() AS uid))) with check (((id = ( SELECT auth.uid() AS uid)) AND (role = ( SELECT private.current_profile_role() AS current_profile_role))));
create policy "Members see project membership" on public."project_members" for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_project_member(project_members.project_id) AS is_project_member)));
create policy "Only project owner adds tasks" on public."project_tasks" for INSERT to authenticated with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_tasks.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))));
create policy "Only project owner deletes tasks" on public."project_tasks" for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_tasks.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))));
create policy "Only project owner updates tasks" on public."project_tasks" for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_tasks.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))) with check ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_tasks.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))));
create policy "Project participants read tasks" on public."project_tasks" for SELECT to authenticated using (((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_tasks.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT private.is_project_member(project_tasks.project_id) AS is_project_member)));
create policy "Client creates own projects" on public."projects" for INSERT to authenticated with check ((client_id = ( SELECT auth.uid() AS uid)));
create policy "Client updates own projects" on public."projects" for UPDATE to authenticated using ((client_id = ( SELECT auth.uid() AS uid))) with check ((client_id = ( SELECT auth.uid() AS uid)));
create policy "Projects visible to participants and contractors" on public."projects" for SELECT to authenticated using (((client_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_project_member(projects.id) AS is_project_member) OR ((status = 'open'::project_status) AND (( SELECT private.current_profile_role() AS current_profile_role) = 'contractor'::user_role)) OR (( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role)));
create policy "Contractors add own quote line items" on public."quote_line_items" for INSERT to authenticated with check ((EXISTS ( SELECT 1
   FROM quotes q
  WHERE ((q.id = quote_line_items.quote_id) AND (q.contractor_id = ( SELECT auth.uid() AS uid)) AND (q.status = 'sent'::text)))));
create policy "Project participants read quote line items" on public."quote_line_items" for SELECT to authenticated using (((( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role) OR (EXISTS ( SELECT 1
   FROM (quotes q
     JOIN projects p ON ((p.id = q.project_id)))
  WHERE ((q.id = quote_line_items.quote_id) AND ((p.client_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
           FROM project_members pm
          WHERE ((pm.project_id = p.id) AND (pm.user_id = ( SELECT auth.uid() AS uid))))) OR (q.contractor_id = ( SELECT auth.uid() AS uid))))))));
create policy "Client decides quote" on public."quotes" for UPDATE to authenticated using (((status = 'sent'::text) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = quotes.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))))) with check (((status = ANY (ARRAY['accepted'::text, 'rejected'::text])) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = quotes.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))));
create policy "Contractor creates own quote" on public."quotes" for INSERT to authenticated with check (((contractor_id = ( SELECT auth.uid() AS uid)) AND (( SELECT private.current_profile_role() AS current_profile_role) = 'contractor'::user_role) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = quotes.project_id) AND (p.status = 'open'::project_status))))));
create policy "Participants see quotes" on public."quotes" for SELECT to authenticated using (((contractor_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = quotes.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))) OR (( SELECT private.current_profile_role() AS current_profile_role) = 'admin'::user_role)));
grant INSERT on public."quotes" to authenticated;
grant SELECT on public."quotes" to authenticated;
grant UPDATE on public."quotes" to authenticated;
grant SELECT on public."project_members" to authenticated;
grant SELECT on public."profiles" to authenticated;
grant UPDATE on public."profiles" to authenticated;
grant INSERT on public."projects" to authenticated;
grant SELECT on public."projects" to authenticated;
grant UPDATE on public."projects" to authenticated;
grant INSERT on public."contractor_profiles" to authenticated;
grant SELECT on public."contractor_profiles" to authenticated;
grant UPDATE on public."contractor_profiles" to authenticated;
grant SELECT on public."contractor_profiles" to anon;
grant SELECT on public."contractor_subscriptions" to authenticated;
grant SELECT on public."notifications" to authenticated;
grant INSERT on public."project_tasks" to anon;
grant SELECT on public."project_tasks" to anon;
grant UPDATE on public."project_tasks" to anon;
grant DELETE on public."project_tasks" to anon;
grant TRUNCATE on public."project_tasks" to anon;
grant REFERENCES on public."project_tasks" to anon;
grant TRIGGER on public."project_tasks" to anon;
grant INSERT on public."project_tasks" to authenticated;
grant SELECT on public."project_tasks" to authenticated;
grant UPDATE on public."project_tasks" to authenticated;
grant DELETE on public."project_tasks" to authenticated;
grant TRUNCATE on public."project_tasks" to authenticated;
grant REFERENCES on public."project_tasks" to authenticated;
grant TRIGGER on public."project_tasks" to authenticated;
grant INSERT on public."market_quote_contributions" to anon;
grant SELECT on public."market_quote_contributions" to anon;
grant UPDATE on public."market_quote_contributions" to anon;
grant DELETE on public."market_quote_contributions" to anon;
grant TRUNCATE on public."market_quote_contributions" to anon;
grant REFERENCES on public."market_quote_contributions" to anon;
grant TRIGGER on public."market_quote_contributions" to anon;
grant INSERT on public."market_quote_contributions" to authenticated;
grant SELECT on public."market_quote_contributions" to authenticated;
grant UPDATE on public."market_quote_contributions" to authenticated;
grant DELETE on public."market_quote_contributions" to authenticated;
grant TRUNCATE on public."market_quote_contributions" to authenticated;
grant REFERENCES on public."market_quote_contributions" to authenticated;
grant TRIGGER on public."market_quote_contributions" to authenticated;
grant INSERT on public."quote_line_items" to authenticated;
grant SELECT on public."quote_line_items" to authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER capture_accepted_market_quote AFTER INSERT OR UPDATE OF status, total_eur ON public.quotes FOR EACH ROW EXECUTE FUNCTION private.capture_accepted_market_quote();
CREATE TRIGGER guard_quote_client_updates BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION private.guard_quote_client_updates();
CREATE TRIGGER notify_client_new_quote AFTER INSERT ON public.quotes FOR EACH ROW WHEN ((new.status = 'sent'::text)) EXECUTE FUNCTION private.notify_new_quote();
CREATE TRIGGER notify_contractor_quote_decision AFTER UPDATE OF status ON public.quotes FOR EACH ROW EXECUTE FUNCTION private.notify_quote_decision();
CREATE TRIGGER quote_accept_membership AFTER UPDATE OF status ON public.quotes FOR EACH ROW EXECUTE FUNCTION private.on_quote_status_change();
CREATE TRIGGER add_project_creator_as_member AFTER INSERT ON public.projects FOR EACH ROW EXECUTE FUNCTION private.add_project_creator_as_member();
CREATE TRIGGER guard_project_client_updates BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION private.guard_project_client_updates();
CREATE TRIGGER notify_project_status_change AFTER UPDATE OF status ON public.projects FOR EACH ROW EXECUTE FUNCTION private.notify_project_status_change();
CREATE TRIGGER project_tasks_recalculate_progress AFTER INSERT OR DELETE OR UPDATE ON public.project_tasks FOR EACH ROW EXECUTE FUNCTION private.recalculate_project_task_progress();
CREATE TRIGGER project_tasks_set_completed_at BEFORE INSERT OR UPDATE OF is_completed ON public.project_tasks FOR EACH ROW EXECUTE FUNCTION private.set_project_task_completion();
