create or replace function public.submit_contractor_quote(
  p_project_id uuid,
  p_total_eur numeric,
  p_description text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_quote_id uuid;
  v_item_count integer;
  v_sum numeric(14,2);
begin
  if v_user is null then
    raise exception 'Za slanje ponude moraš se prijaviti.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user and p.role = 'contractor'::public.user_role
  ) then
    raise exception 'Ponudu može poslati samo registrirani izvođač.';
  end if;

  if not exists (
    select 1 from public.contractor_profiles cp where cp.user_id = v_user
  ) then
    raise exception 'Prije slanja ponude dovrši javni profil izvođača.';
  end if;

  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.status = 'open'::public.project_status
    for update
  ) then
    raise exception 'Ovaj projekt više ne prima ponude.';
  end if;

  if p_total_eur is null or p_total_eur <= 0 or p_total_eur > 100000000 then
    raise exception 'Ukupni iznos ponude mora biti veći od 0 i manji od 100.000.000 €.';
  end if;

  if p_description is not null and char_length(p_description) > 3000 then
    raise exception 'Opis ponude može imati najviše 3.000 znakova.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Ponuda mora sadržavati stavke radova ili materijala.';
  end if;

  v_item_count := jsonb_array_length(p_items);
  if v_item_count < 1 or v_item_count > 12 then
    raise exception 'Ponuda mora sadržavati od 1 do 12 stavki.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(
      name text, category text, quantity numeric, unit text,
      unit_price_eur numeric, vat_rate_percent numeric,
      price_includes_vat boolean, line_total_eur numeric
    )
    where x.name is null or char_length(btrim(x.name)) < 2 or char_length(btrim(x.name)) > 120
       or x.category not in ('radovi','materijal','oprema','prijevoz','ostalo')
       or x.quantity is null or x.quantity <= 0 or x.quantity > 1000000
       or x.unit is null or char_length(btrim(x.unit)) < 1 or char_length(btrim(x.unit)) > 12
       or x.unit_price_eur is null or x.unit_price_eur < 0 or x.unit_price_eur > 100000000
       or x.vat_rate_percent not in (0,5,13,25)
       or x.price_includes_vat is null
       or x.line_total_eur is null or x.line_total_eur < 0 or x.line_total_eur > 100000000
  ) then
    raise exception 'Jedna ili više stavki ponude ima neispravne podatke.';
  end if;

  select round(sum(x.line_total_eur), 2) into v_sum
  from jsonb_to_recordset(p_items) as x(
    name text, category text, quantity numeric, unit text,
    unit_price_eur numeric, vat_rate_percent numeric,
    price_includes_vat boolean, line_total_eur numeric
  );

  if abs(v_sum - round(p_total_eur,2)) > 0.01 then
    raise exception 'Ukupni iznos ne odgovara zbroju stavki ponude.';
  end if;

  insert into public.quotes(project_id, contractor_id, total_eur, description, status)
  values (p_project_id, v_user, round(p_total_eur,2), nullif(btrim(p_description), ''), 'sent')
  returning id into v_quote_id;

  insert into public.quote_line_items(
    quote_id, name, category, quantity, unit, unit_price_eur,
    vat_rate_percent, price_includes_vat, line_total_eur
  )
  select
    v_quote_id, btrim(x.name), x.category, x.quantity, btrim(x.unit),
    round(x.unit_price_eur,2), x.vat_rate_percent, x.price_includes_vat,
    round(x.line_total_eur,2)
  from jsonb_to_recordset(p_items) as x(
    name text, category text, quantity numeric, unit text,
    unit_price_eur numeric, vat_rate_percent numeric,
    price_includes_vat boolean, line_total_eur numeric
  );

  return v_quote_id;
end;
$function$;

revoke all on function public.submit_contractor_quote(uuid,numeric,text,jsonb) from public;
revoke all on function public.submit_contractor_quote(uuid,numeric,text,jsonb) from anon;
grant execute on function public.submit_contractor_quote(uuid,numeric,text,jsonb) to authenticated;
