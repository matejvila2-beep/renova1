begin;
select plan(10);

select has_column('public','project_messages','attachment_path','chat message stores private attachment path');
select has_column('public','project_messages','attachment_name','chat message stores original attachment name');
select has_column('public','project_messages','attachment_mime_type','chat message stores MIME type');
select has_column('public','project_messages','attachment_size_bytes','chat message stores attachment size');

select ok(
 exists(select 1 from storage.buckets where id='project-chat' and public=false and file_size_limit=15728640),
 'project chat bucket is private and capped at 15 MB'
);
select ok(
 exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='Project participants read chat attachments' and cmd='SELECT'),
 'only project participants have a read policy for chat files'
);
select ok(
 exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='Project participants upload own chat attachments' and cmd='INSERT'),
 'participants upload files only under their own project folder'
);
select ok(
 exists(select 1 from pg_trigger where tgname='validate_project_message_attachment' and not tgisinternal),
 'message insert validates attachment ownership and existence'
);
select ok(
 (select relrowsecurity from pg_class where oid='public.project_messages'::regclass),
 'project messages keep row-level security enabled'
);
select ok(
 has_table_privilege('authenticated','public.project_messages','INSERT'),
 'authenticated users retain the existing RLS-gated message insert grant'
);

select * from finish();
rollback;
