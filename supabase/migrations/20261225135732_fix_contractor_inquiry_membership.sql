-- Ensure contractors selected by a client become project members.
-- Without membership, RLS blocks them from project messages and participant-only actions.

create or replace function public.create_contractor_inquiry(
  p_contractor_id uuid,
  p_title text,
  p_property_type text,
  p_city text,
  p_area_m2 numeric,
  p_budget_eur numeric default null,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_client uuid := auth.uid();
  v_project_id uuid;
  v_city text := left(btrim(p_city), 100);
  v_title text := left(btrim(p_title), 120);
begin
  if v_client is null then
    raise exception 'Za slanje upita moraš se prijaviti.';
  end if;

  if (select p.role from public.profiles p where p.id = v_client) <> 'client'::public.user_role then
    raise exception 'Upit izvođaču može poslati samo klijent.';
  end if;

  if not exists (
    select 1 from public.contractor_profiles cp where cp.user_id = p_contractor_id
  ) then
    raise exception 'Odabrani izvođač nema aktivan javni profil.';
  end if;

  if v_title is null or char_length(v_title) < 3 or v_city is null or v_city = ''
     or p_area_m2 is null or p_area_m2 < 1 or p_area_m2 > 100000 then
    raise exception 'Provjeri naziv projekta, grad i površinu.';
  end if;

  if p_budget_eur is not null and (p_budget_eur < 0 or p_budget_eur > 100000000) then
    raise exception 'Neispravan budžet.';
  end if;

  if p_property_type not in ('Stan', 'Kuća', 'Kupaonica', 'Kuhinja') then
    raise exception 'Neispravna vrsta prostora.';
  end if;

  insert into public.projects(client_id, title, property_type, city, area_m2, budget_eur, description, status)
  values (v_client, v_title, p_property_type, v_city, p_area_m2, p_budget_eur,
          left(nullif(btrim(p_description), ''), 3000), 'open')
  returning id into v_project_id;

  insert into public.project_members(project_id, user_id, member_role)
  values (v_project_id, p_contractor_id, 'contractor')
  on conflict (project_id, user_id) do nothing;

  insert into public.notifications(user_id, project_id, notification_type, title, body, href)
  values (
    p_contractor_id, v_project_id, 'new_project_inquiry', 'Novi izravni upit',
    'Klijent te odabrao za projekt: ' || v_title || ' (' || v_city || '). Otvori projekt i pošalji ponudu.',
    '/projekt/' || v_project_id::text
  );

  return v_project_id;
end;
$function$;

create or replace function public.create_contractor_inquiry(
  p_contractor_ids uuid[],
  p_title text,
  p_property_type text,
  p_city text,
  p_area_m2 numeric,
  p_budget_eur numeric default null,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_client uuid := auth.uid();
  v_project_id uuid;
  v_city text := left(btrim(p_city), 100);
  v_title text := left(btrim(p_title), 120);
  v_contractor_id uuid;
  v_count integer;
begin
  if v_client is null then
    raise exception 'Za slanje upita moraš se prijaviti.';
  end if;

  if (select p.role from public.profiles p where p.id = v_client) <> 'client'::public.user_role then
    raise exception 'Upit izvođačima može poslati samo klijent.';
  end if;

  if p_contractor_ids is null or cardinality(p_contractor_ids) < 1 or cardinality(p_contractor_ids) > 10 then
    raise exception 'Odaberi od 1 do 10 izvođača.';
  end if;

  select count(distinct selected.id) into v_count
  from unnest(p_contractor_ids) as selected(id);

  if v_count <> cardinality(p_contractor_ids) then
    raise exception 'Isti izvođač ne može biti odabran više puta.';
  end if;

  if exists (
    select 1
    from unnest(p_contractor_ids) as selected(id)
    where not exists (
      select 1 from public.contractor_profiles cp where cp.user_id = selected.id
    )
  ) then
    raise exception 'Jedan od odabranih izvođača nema javni profil.';
  end if;

  if v_title is null or char_length(v_title) < 3 or v_city is null or v_city = ''
     or p_area_m2 is null or p_area_m2 < 1 or p_area_m2 > 100000 then
    raise exception 'Provjeri naziv projekta, grad i površinu.';
  end if;

  if p_budget_eur is not null and (p_budget_eur < 0 or p_budget_eur > 100000000) then
    raise exception 'Neispravan budžet.';
  end if;

  if p_property_type not in ('Stan', 'Kuća', 'Kupaonica', 'Kuhinja') then
    raise exception 'Neispravna vrsta prostora.';
  end if;

  insert into public.projects(client_id, title, property_type, city, area_m2, budget_eur, description, status)
  values (v_client, v_title, p_property_type, v_city, p_area_m2, p_budget_eur,
          left(nullif(btrim(p_description), ''), 3000), 'open')
  returning id into v_project_id;

  foreach v_contractor_id in array p_contractor_ids loop
    insert into public.project_members(project_id, user_id, member_role)
    values (v_project_id, v_contractor_id, 'contractor')
    on conflict (project_id, user_id) do nothing;

    insert into public.notifications(user_id, project_id, notification_type, title, body, href)
    values (
      v_contractor_id, v_project_id, 'new_project_inquiry', 'Novi upit za ponudu',
      'Klijent te odabrao među izvođačima za projekt: ' || v_title || ' (' || v_city || '). Pregledaj projekt i pošalji ponudu.',
      '/projekt/' || v_project_id::text
    );
  end loop;

  return v_project_id;
end;
$function$;
