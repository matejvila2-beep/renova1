-- Sandbox only; disabled until an owner explicitly enables it.
create schema if not exists renova_private;
create table if not exists renova_private.project_limit_config(singleton boolean primary key check(singleton),enabled boolean not null default false);
insert into renova_private.project_limit_config values(true,false) on conflict do nothing;
create table if not exists renova_private.client_active_project_usage(client_id uuid primary key references public.profiles(id) on delete cascade,used integer not null check(used>=0));
create table if not exists renova_private.client_premium_preview_grants(client_id uuid primary key references public.profiles(id) on delete cascade,expires_at timestamptz not null);
alter table renova_private.project_limit_config enable row level security;
alter table renova_private.client_active_project_usage enable row level security;
alter table renova_private.client_premium_preview_grants enable row level security;
revoke all on renova_private.project_limit_config,renova_private.client_active_project_usage,renova_private.client_premium_preview_grants from public,anon,authenticated;
create or replace function renova_private.is_active_published_project(p_status text)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(p_status in ('open','quoted','in_progress'),false)
$$;
revoke all on function renova_private.is_active_published_project(text) from public,anon,authenticated;
create or replace function renova_private.enable_project_limit_preview()
returns void language plpgsql security definer set search_path='' as $$
begin
 lock table public.projects in share row exclusive mode;
 delete from renova_private.client_active_project_usage;
 insert into renova_private.client_active_project_usage(client_id,used)
 select client_id,count(*)::integer from public.projects
 where client_id is not null and renova_private.is_active_published_project(status::text)
 group by client_id;
 update renova_private.project_limit_config set enabled=true where singleton;
end $$;
revoke all on function renova_private.enable_project_limit_preview() from public,anon,authenticated;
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
  select exists(
    select 1 from renova_private.client_premium_preview_grants g
    join public.profiles p on p.id=g.client_id and p.role::text='client'
    where g.client_id=next_client and g.expires_at>now()
  ) into premium;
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
drop trigger if exists zz_renova_client_active_project_limit on public.projects;
create trigger zz_renova_client_active_project_limit after insert or update of status,client_id or delete on public.projects
for each row execute function renova_private.enforce_project_limit_preview();
