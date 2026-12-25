-- Contractor verification requests: status is controlled by RENOVA admins only.
create table if not exists public.contractor_verification_requests (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null references public.contractor_profiles(user_id) on delete cascade,
  legal_business_name text not null,
  registration_url text,
  contact_phone text not null,
  message text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verification_legal_name_length check (char_length(btrim(legal_business_name)) between 2 and 160),
  constraint verification_url_length check (registration_url is null or char_length(registration_url) <= 500),
  constraint verification_phone_length check (char_length(btrim(contact_phone)) between 5 and 40),
  constraint verification_message_length check (char_length(btrim(message)) between 20 and 2000),
  constraint verification_admin_note_length check (admin_note is null or char_length(admin_note) <= 2000)
);
create index if not exists contractor_verification_status_created_idx
  on public.contractor_verification_requests(status, created_at desc);
create index if not exists contractor_verification_owner_created_idx
  on public.contractor_verification_requests(contractor_id, created_at desc);
alter table public.contractor_verification_requests enable row level security;
revoke all on public.contractor_verification_requests from anon, public;
grant select, insert on public.contractor_verification_requests to authenticated;
grant select, update on public.contractor_verification_requests to authenticated;

drop policy if exists "Contractors read own verification requests" on public.contractor_verification_requests;
create policy "Contractors read own verification requests"
  on public.contractor_verification_requests for select to authenticated
  using (contractor_id = (select auth.uid()));
drop policy if exists "Contractors submit verification requests" on public.contractor_verification_requests;
create policy "Contractors submit verification requests"
  on public.contractor_verification_requests for insert to authenticated
  with check (
    contractor_id = (select auth.uid())
    and (select private.current_profile_role()) = 'contractor'::user_role
    and status = 'pending'
    and admin_note is null
    and reviewed_at is null
  );
drop policy if exists "Admins read all verification requests" on public.contractor_verification_requests;
create policy "Admins read all verification requests"
  on public.contractor_verification_requests for select to authenticated
  using ((select private.current_profile_role()) = 'admin'::user_role);
drop policy if exists "Admins review verification requests" on public.contractor_verification_requests;
create policy "Admins review verification requests"
  on public.contractor_verification_requests for update to authenticated
  using ((select private.current_profile_role()) = 'admin'::user_role)
  with check (
    (select private.current_profile_role()) = 'admin'::user_role
    and status in ('approved','rejected')
    and reviewed_at is not null
  );

-- Keep the existing public badge synchronized with an administrator's decision.
create or replace function private.sync_contractor_verification_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.contractor_profiles
  set verified_at = case when new.status = 'approved' then coalesce(verified_at, now()) else null end
  where user_id = new.contractor_id;
  return new;
end;
$$;
revoke all on function private.sync_contractor_verification_status() from public, anon, authenticated;
drop trigger if exists sync_contractor_verification_status on public.contractor_verification_requests;
create trigger sync_contractor_verification_status
after update of status on public.contractor_verification_requests
for each row when (old.status is distinct from new.status)
execute function private.sync_contractor_verification_status();

-- Prevent contractor-owned profile updates from setting their own verified badge.
create or replace function private.prevent_contractor_self_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  previous_verified_at timestamptz;
begin
  if tg_op = 'UPDATE' then
    previous_verified_at := old.verified_at;
  end if;
  if (select private.current_profile_role()) is distinct from 'admin'::user_role
     and new.verified_at is distinct from previous_verified_at then
    raise exception 'RENOVA verification can only be changed by an administrator';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_contractor_self_verification on public.contractor_profiles;
create trigger prevent_contractor_self_verification
before insert or update of verified_at on public.contractor_profiles
for each row execute function private.prevent_contractor_self_verification();
