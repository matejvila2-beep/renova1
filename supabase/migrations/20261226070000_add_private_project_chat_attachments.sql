-- Secure private attachments for project conversations.
alter table public.project_messages
 add column if not exists attachment_path text,
 add column if not exists attachment_name text,
 add column if not exists attachment_mime_type text,
 add column if not exists attachment_size_bytes bigint;

alter table public.project_messages
 add constraint project_messages_attachment_metadata_check
 check (
  (attachment_path is null and attachment_name is null and attachment_mime_type is null and attachment_size_bytes is null)
  or
  (attachment_path is not null and attachment_name is not null and attachment_mime_type is not null and attachment_size_bytes between 1 and 15728640)
 );

alter table public.project_messages
 add constraint project_messages_body_or_attachment_check
 check (char_length(body)<=5000 and (char_length(btrim(body))>0 or attachment_path is not null));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
 'project-chat','project-chat',false,15728640,
 array['image/jpeg','image/png','image/webp','image/heic','application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
on conflict(id) do update set
 public=false,
 file_size_limit=15728640,
 allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Project participants read chat attachments" on storage.objects;
create policy "Project participants read chat attachments"
on storage.objects for select to authenticated
using (
 bucket_id='project-chat'
 and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and private.is_project_member(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Project participants upload own chat attachments" on storage.objects;
create policy "Project participants upload own chat attachments"
on storage.objects for insert to authenticated
with check (
 bucket_id='project-chat'
 and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (storage.foldername(name))[2]=(select auth.uid())::text
 and private.is_project_member(((storage.foldername(name))[1])::uuid)
);

create or replace function private.validate_project_message_attachment()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare v_bucket text; v_name text;
begin
 if new.attachment_path is null then return new; end if;
 if new.attachment_path !~ (
  '^'||new.project_id::text||'/'||new.sender_id::text||'/[A-Za-z0-9._-]+$'
 ) then
  raise exception 'Privitak ne pripada ovom korisniku i projektu.';
 end if;
 select bucket_id,name into v_bucket,v_name
 from storage.objects where bucket_id='project-chat' and name=new.attachment_path;
 if not found then raise exception 'Privitak nije pronađen u privatnoj pohrani.'; end if;
 if new.attachment_name is null or new.attachment_mime_type is null
    or new.attachment_size_bytes is null or new.attachment_size_bytes<1
    or new.attachment_size_bytes>15728640 then
  raise exception 'Podaci o privitku nisu valjani.';
 end if;
 return new;
end;
$$;

drop trigger if exists validate_project_message_attachment on public.project_messages;
create trigger validate_project_message_attachment
before insert on public.project_messages
for each row execute function private.validate_project_message_attachment();
revoke all on function private.validate_project_message_attachment() from public,anon,authenticated;

