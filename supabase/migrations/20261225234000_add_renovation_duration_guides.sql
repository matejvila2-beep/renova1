-- Store transparent renovation duration planning norms separately from measured market prices.
-- Initial national values are planning assumptions, not measured contractor performance.
create table if not exists public.renovation_duration_guides (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  unit text not null,
  region text not null default 'Hrvatska',
  units_per_workday_min numeric(10,2) not null check (units_per_workday_min > 0),
  units_per_workday_max numeric(10,2) not null check (units_per_workday_max >= units_per_workday_min),
  setup_days_min numeric(6,2) not null default 0 check (setup_days_min >= 0),
  setup_days_max numeric(6,2) not null default 0 check (setup_days_max >= setup_days_min),
  sequence_group smallint not null default 1 check (sequence_group between 1 and 10),
  waiting_days_min numeric(6,2) not null default 0 check (waiting_days_min >= 0),
  waiting_days_max numeric(6,2) not null default 0 check (waiting_days_max >= waiting_days_min),
  methodology text not null,
  source_type text not null default 'planning_assumption'
    check (source_type in ('planning_assumption','completed_project_sample','contractor_declared')),
  confidence text not null default 'low'
    check (confidence in ('low','medium','high')),
  sample_count integer not null default 0 check (sample_count >= 0),
  observed_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category, unit, region)
);

alter table public.renovation_duration_guides enable row level security;
revoke all on public.renovation_duration_guides from anon, authenticated, public;
grant select on public.renovation_duration_guides to anon, authenticated;
grant all on public.renovation_duration_guides to service_role;

drop policy if exists "Public can read active renovation duration guides" on public.renovation_duration_guides;
create policy "Public can read active renovation duration guides"
  on public.renovation_duration_guides for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins can read all renovation duration guides" on public.renovation_duration_guides;
create policy "Admins can read all renovation duration guides"
  on public.renovation_duration_guides for select
  to authenticated
  using ((select private.current_profile_role()) = 'admin'::public.user_role);

comment on table public.renovation_duration_guides is
  'Transparent planning norms for duration estimates. Planning assumptions must not be presented as measured project statistics.';

insert into public.renovation_duration_guides
  (category,unit,region,units_per_workday_min,units_per_workday_max,setup_days_min,setup_days_max,sequence_group,waiting_days_min,waiting_days_max,methodology,source_type,confidence,sample_count,is_active)
values
 ('Demontažni radovi','m²','Hrvatska',12,25,0.5,1,1,0,0,'Orijentacijska produktivnost ekipe; pretpostavlja normalan pristup i organiziran odvoz otpada.','planning_assumption','low',0,true),
 ('Elektroinstalacije','m²','Hrvatska',15,30,1,2,2,0,0,'Orijentacijska produktivnost ekipe za standardnu adaptaciju; složenost instalacija može znatno promijeniti trajanje.','planning_assumption','low',0,true),
 ('Vodoinstalaterski radovi','m²','Hrvatska',15,30,1,2,2,0,0,'Orijentacijska produktivnost ekipe za standardnu adaptaciju; ne uključuje čekanje posebnih dijelova.','planning_assumption','low',0,true),
 ('Zidarski radovi','m²','Hrvatska',8,15,1,2,3,1,3,'Orijentacijska produktivnost; sušenje i vezivanje ovise o materijalu, debljini i uvjetima prostora.','planning_assumption','low',0,true),
 ('Hidroizolacija','m²','Hrvatska',15,25,0.5,1,3,1,2,'Orijentacijska produktivnost; uključuje tehnološku pauzu između slojeva.','planning_assumption','low',0,true),
 ('Keramičarski radovi','m²','Hrvatska',8,14,1,2,3,1,3,'Orijentacijska produktivnost; veliki formati, uzorci i složeni rezovi mogu usporiti izvedbu.','planning_assumption','low',0,true),
 ('Suha gradnja','m²','Hrvatska',12,20,1,2,3,0,1,'Orijentacijska produktivnost standardne montaže bez složenih detalja i posebne zvučne/požarne zaštite.','planning_assumption','low',0,true),
 ('Soboslikarski radovi','m²','Hrvatska',30,50,1,2,4,1,2,'Orijentacijska produktivnost; priprema podloge, broj premaza i sušenje mogu produljiti radove.','planning_assumption','low',0,true),
 ('Podopolagački radovi','m²','Hrvatska',15,25,1,2,4,0,1,'Orijentacijska produktivnost za standardnu podlogu i ravne prostorije.','planning_assumption','low',0,true),
 ('Parketarski radovi','m²','Hrvatska',12,22,1,2,4,1,3,'Orijentacijska produktivnost; brušenje, lakiranje i sušenje mogu zahtijevati dodatne dane.','planning_assumption','low',0,true),
 ('Stolarija','kom','Hrvatska',1,3,0.5,1,4,0,0,'Orijentacijska produktivnost montaže standardnih elemenata; izrada po mjeri i prilagodbe nisu uključene.','planning_assumption','low',0,true),
 ('radovi','m²','Hrvatska',8,15,1,2,3,0,1,'Rezervna planska pretpostavka za kategorije bez posebnog normativa; koristiti samo kao grubu orijentaciju.','planning_assumption','low',0,true)
on conflict (category,unit,region) do update set
  units_per_workday_min=excluded.units_per_workday_min,
  units_per_workday_max=excluded.units_per_workday_max,
  setup_days_min=excluded.setup_days_min,
  setup_days_max=excluded.setup_days_max,
  sequence_group=excluded.sequence_group,
  waiting_days_min=excluded.waiting_days_min,
  waiting_days_max=excluded.waiting_days_max,
  methodology=excluded.methodology,
  source_type=excluded.source_type,
  confidence=excluded.confidence,
  sample_count=excluded.sample_count,
  is_active=excluded.is_active,
  updated_at=now();

create index if not exists renovation_duration_guides_active_region_idx
  on public.renovation_duration_guides(region,category)
  where is_active = true;
