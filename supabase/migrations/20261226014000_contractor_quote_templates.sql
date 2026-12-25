-- Requires public.has_contractor_pro() from the Pro entitlement migration.
create table public.contractor_quote_templates (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 70),
  items jsonb not null check (
    case when jsonb_typeof(items) = 'array'
      then jsonb_array_length(items) between 1 and 12 and octet_length(items::text) <= 8192
      else false end
  ),
  created_at timestamptz not null default now()
);

create index contractor_quote_templates_owner_created_idx
  on public.contractor_quote_templates (contractor_id, created_at desc);

alter table public.contractor_quote_templates enable row level security;
revoke all on public.contractor_quote_templates from public, anon, authenticated;
grant select on public.contractor_quote_templates to authenticated;
grant insert (title, items) on public.contractor_quote_templates to authenticated;

create policy "Active Pro contractors read their own quote templates"
  on public.contractor_quote_templates for select to authenticated
  using (
    contractor_id = (select auth.uid())
    and (select public.has_contractor_pro())
  );

create policy "Active Pro contractors create their own quote templates"
  on public.contractor_quote_templates for insert to authenticated
  with check (
    contractor_id = (select auth.uid())
    and (select public.has_contractor_pro())
  );

-- Templates are drafts only. Normal quote validation remains in the manual quote submission path.

-- Lapsed accounts retain the right to erase a known template without reading or reusing its contents.
create function public.delete_contractor_quote_template(template_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with removed as (
    delete from public.contractor_quote_templates
     where id = template_id and contractor_id = (select auth.uid())
     returning id
  )
  select exists (select 1 from removed);
$$;
revoke all on function public.delete_contractor_quote_template(uuid) from public, anon, authenticated;
grant execute on function public.delete_contractor_quote_template(uuid) to authenticated;
