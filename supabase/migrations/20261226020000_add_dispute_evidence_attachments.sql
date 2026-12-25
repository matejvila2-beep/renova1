-- Private evidence files for project milestone disputes.
-- Files are visible only to the project client, the assigned contractor, and admins.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('renova-dispute-evidence','renova-dispute-evidence',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

create table if not exists public.project_milestone_dispute_evidence (
 id uuid primary key default gen_random_uuid(),
 dispute_id uuid not null references public.project_milestone_disputes(id) on delete cascade,
 project_id uuid not null references public.projects(id) on delete cascade,
 uploaded_by uuid not null references public.profiles(id) on delete restrict,
 storage_path text not null unique,
 file_name text not null,
 mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
 file_size_bytes bigint not null check(file_size_bytes between 1 and 10485760),
 created_at timestamptz not null default now(),
 constraint evidence_filename_length check(char_length(file_name) between 1 and 180),
 constraint evidence_path_matches_project check(storage_path like project_id::text || '/' || dispute_id::text || '/' || uploaded_by::text || '/%')
);
create index if not exists project_dispute_evidence_dispute_created_idx
 on public.project_milestone_dispute_evidence(dispute_id,created_at);

alter table public.project_milestone_dispute_evidence enable row level security;
revoke all on public.project_milestone_dispute_evidence from anon,public;
grant select,insert on public.project_milestone_dispute_evidence to authenticated;

create policy "Dispute parties read evidence metadata"
 on public.project_milestone_dispute_evidence for select to authenticated
 using (
  exists(select 1 from public.project_milestone_disputes d
   join public.projects p on p.id=d.project_id
   join public.project_payment_milestones m on m.id=d.milestone_id
   where d.id=dispute_id and (
    p.client_id=(select auth.uid()) or m.contractor_id=(select auth.uid())
    or private.current_profile_role()='admin'::public.user_role
   ))
 );

create policy "Dispute parties upload evidence metadata"
 on public.project_milestone_dispute_evidence for insert to authenticated
 with check (
  uploaded_by=(select auth.uid())
  and exists(select 1 from public.project_milestone_disputes d
   join public.projects p on p.id=d.project_id
   join public.project_payment_milestones m on m.id=d.milestone_id
   where d.id=project_milestone_dispute_evidence.dispute_id and d.project_id=project_milestone_dispute_evidence.project_id and d.status in ('open','responded')
    and (p.client_id=(select auth.uid()) or m.contractor_id=(select auth.uid())))
 );

-- Storage path: project_id/dispute_id/uploader_id/random-file.ext
create policy "Dispute participants upload private evidence"
 on storage.objects for insert to authenticated
 with check (
  bucket_id='renova-dispute-evidence'
  and (storage.foldername(name))[3]=(select auth.uid())::text
  and exists(select 1 from public.project_milestone_disputes d
   join public.projects p on p.id=d.project_id
   join public.project_payment_milestones m on m.id=d.milestone_id
   where d.id=((storage.foldername(name))[2])::uuid
    and d.project_id=((storage.foldername(name))[1])::uuid and d.status in ('open','responded')
    and (p.client_id=(select auth.uid()) or m.contractor_id=(select auth.uid())))
 );

create policy "Dispute participants read private evidence"
 on storage.objects for select to authenticated
 using (
  bucket_id='renova-dispute-evidence'
  and exists(select 1 from public.project_milestone_dispute_evidence e
   join public.project_milestone_disputes d on d.id=e.dispute_id
   join public.projects p on p.id=d.project_id
   join public.project_payment_milestones m on m.id=d.milestone_id
   where e.storage_path=name and (
    p.client_id=(select auth.uid()) or m.contractor_id=(select auth.uid())
    or private.current_profile_role()='admin'::public.user_role
   ))
 );
