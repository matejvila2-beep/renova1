-- Test-only metadata fixture for remaining free actions. No business rows.
create table public."contractor_reviews" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "client_id" uuid not null,
  "contractor_id" uuid not null,
  "rating" integer not null,
  "comment" text,
  "created_at" timestamp with time zone default now() not null
);
alter table public."contractor_reviews" enable row level security;
revoke all on public."contractor_reviews" from anon, authenticated;
create table public."external_quotes" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "client_id" uuid not null,
  "file_path" text not null,
  "file_name" text not null,
  "mime_type" text not null,
  "total_eur" numeric(14,2) not null,
  "notes" text,
  "assessment" text default 'pending'::text not null,
  "created_at" timestamp with time zone default now() not null
);
alter table public."external_quotes" enable row level security;
revoke all on public."external_quotes" from anon, authenticated;
create table public."project_expenses" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "created_by" uuid default auth.uid() not null,
  "category" text not null,
  "title" text not null,
  "vendor" text,
  "amount_eur" numeric(12,2) not null,
  "expense_date" date default CURRENT_DATE not null,
  "notes" text,
  "created_at" timestamp with time zone default now() not null,
  "receipt_path" text
);
alter table public."project_expenses" enable row level security;
revoke all on public."project_expenses" from anon, authenticated;
create table public."project_messages" (
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "sender_id" uuid not null,
  "body" text not null,
  "created_at" timestamp with time zone default now() not null
);
alter table public."project_messages" enable row level security;
revoke all on public."project_messages" from anon, authenticated;
alter table public."contractor_reviews" add constraint "contractor_reviews_comment_check" CHECK (((comment IS NULL) OR (char_length(comment) <= 1500)));
alter table public."contractor_reviews" add constraint "contractor_reviews_pkey" PRIMARY KEY (id);
alter table public."contractor_reviews" add constraint "contractor_reviews_project_id_key" UNIQUE (project_id);
alter table public."contractor_reviews" add constraint "contractor_reviews_rating_check" CHECK (((rating >= 1) AND (rating <= 5)));
alter table public."external_quotes" add constraint "external_quotes_assessment_check" CHECK ((assessment = ANY (ARRAY['pending'::text, 'needs_details'::text, 'reviewed'::text])));
alter table public."external_quotes" add constraint "external_quotes_file_name_check" CHECK ((char_length(file_name) <= 255));
alter table public."external_quotes" add constraint "external_quotes_mime_type_check" CHECK ((mime_type = ANY (ARRAY['application/pdf'::text, 'image/jpeg'::text, 'image/png'::text, 'image/webp'::text])));
alter table public."external_quotes" add constraint "external_quotes_notes_check" CHECK (((notes IS NULL) OR (char_length(notes) <= 2000)));
alter table public."external_quotes" add constraint "external_quotes_pkey" PRIMARY KEY (id);
alter table public."external_quotes" add constraint "external_quotes_total_eur_check" CHECK (((total_eur > (0)::numeric) AND (total_eur <= (100000000)::numeric)));
alter table public."project_expenses" add constraint "project_expenses_amount_eur_check" CHECK (((amount_eur > (0)::numeric) AND (amount_eur <= (100000000)::numeric)));
alter table public."project_expenses" add constraint "project_expenses_category_check" CHECK ((category = ANY (ARRAY['materijal'::text, 'radovi'::text, 'oprema'::text, 'prijevoz'::text, 'ostalo'::text])));
alter table public."project_expenses" add constraint "project_expenses_notes_check" CHECK (((notes IS NULL) OR (char_length(notes) <= 1000)));
alter table public."project_expenses" add constraint "project_expenses_pkey" PRIMARY KEY (id);
alter table public."project_expenses" add constraint "project_expenses_title_check" CHECK (((char_length(TRIM(BOTH FROM title)) >= 2) AND (char_length(TRIM(BOTH FROM title)) <= 120)));
alter table public."project_expenses" add constraint "project_expenses_vendor_check" CHECK (((vendor IS NULL) OR (char_length(vendor) <= 120)));
alter table public."project_messages" add constraint "project_messages_body_check" CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 5000)));
alter table public."project_messages" add constraint "project_messages_pkey" PRIMARY KEY (id);
alter table public."contractor_reviews" add constraint "contractor_reviews_client_id_fkey" FOREIGN KEY (client_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."contractor_reviews" add constraint "contractor_reviews_contractor_id_fkey" FOREIGN KEY (contractor_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."contractor_reviews" add constraint "contractor_reviews_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."external_quotes" add constraint "external_quotes_client_id_fkey" FOREIGN KEY (client_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public."external_quotes" add constraint "external_quotes_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."project_expenses" add constraint "project_expenses_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT;
alter table public."project_expenses" add constraint "project_expenses_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."project_messages" add constraint "project_messages_project_id_fkey" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table public."project_messages" add constraint "project_messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;
create policy "Clients read own external quotes" on storage."objects" for SELECT to authenticated using (((bucket_id = 'external-quotes'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Clients upload own external quotes" on storage."objects" for INSERT to authenticated with check (((bucket_id = 'external-quotes'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE (((p.id)::text = (storage.foldername(objects.name))[2]) AND (p.client_id = ( SELECT auth.uid() AS uid)))))));
create policy "Project members read messages" on public."project_messages" for SELECT to authenticated using (( SELECT private.is_project_member(project_messages.project_id) AS is_project_member));
create policy "Project members send messages" on public."project_messages" for INSERT to authenticated with check (((sender_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.is_project_member(project_messages.project_id) AS is_project_member)));
create policy "Only project owner adds expenses" on public."project_expenses" for INSERT to authenticated with check (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_expenses.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))));
create policy "Only project owner deletes expenses" on public."project_expenses" for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_expenses.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))));
create policy "Only project owner updates expenses" on public."project_expenses" for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_expenses.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))) with check ((EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = project_expenses.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid))))));
create policy "Project members can view expenses" on public."project_expenses" for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM project_members pm
  WHERE ((pm.project_id = project_expenses.project_id) AND (pm.user_id = ( SELECT auth.uid() AS uid))))));
create policy "Client can review completed accepted project" on public."contractor_reviews" for INSERT to authenticated with check (((client_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = contractor_reviews.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'completed'::project_status)))) AND (EXISTS ( SELECT 1
   FROM quotes q
  WHERE ((q.project_id = contractor_reviews.project_id) AND (q.contractor_id = contractor_reviews.contractor_id) AND (q.status = 'accepted'::text))))));
create policy "Public can read contractor reviews" on public."contractor_reviews" for SELECT to anon,authenticated using (true);
create policy "Project clients add external quotes" on public."external_quotes" for INSERT to authenticated with check (((client_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM projects p
  WHERE ((p.id = external_quotes.project_id) AND (p.client_id = ( SELECT auth.uid() AS uid)))))));
create policy "Project clients read external quotes" on public."external_quotes" for SELECT to authenticated using ((client_id = ( SELECT auth.uid() AS uid)));
grant INSERT on public."project_messages" to authenticated;
grant SELECT on public."project_messages" to authenticated;
grant INSERT on public."project_expenses" to anon;
grant SELECT on public."project_expenses" to anon;
grant UPDATE on public."project_expenses" to anon;
grant DELETE on public."project_expenses" to anon;
grant TRUNCATE on public."project_expenses" to anon;
grant REFERENCES on public."project_expenses" to anon;
grant TRIGGER on public."project_expenses" to anon;
grant INSERT on public."project_expenses" to authenticated;
grant SELECT on public."project_expenses" to authenticated;
grant UPDATE on public."project_expenses" to authenticated;
grant DELETE on public."project_expenses" to authenticated;
grant TRUNCATE on public."project_expenses" to authenticated;
grant REFERENCES on public."project_expenses" to authenticated;
grant TRIGGER on public."project_expenses" to authenticated;
grant INSERT on public."contractor_reviews" to anon;
grant SELECT on public."contractor_reviews" to anon;
grant UPDATE on public."contractor_reviews" to anon;
grant DELETE on public."contractor_reviews" to anon;
grant TRUNCATE on public."contractor_reviews" to anon;
grant REFERENCES on public."contractor_reviews" to anon;
grant TRIGGER on public."contractor_reviews" to anon;
grant INSERT on public."contractor_reviews" to authenticated;
grant SELECT on public."contractor_reviews" to authenticated;
grant UPDATE on public."contractor_reviews" to authenticated;
grant DELETE on public."contractor_reviews" to authenticated;
grant TRUNCATE on public."contractor_reviews" to authenticated;
grant REFERENCES on public."contractor_reviews" to authenticated;
grant TRIGGER on public."contractor_reviews" to authenticated;
grant INSERT on public."external_quotes" to anon;
grant SELECT on public."external_quotes" to anon;
grant UPDATE on public."external_quotes" to anon;
grant DELETE on public."external_quotes" to anon;
grant TRUNCATE on public."external_quotes" to anon;
grant REFERENCES on public."external_quotes" to anon;
grant TRIGGER on public."external_quotes" to anon;
grant INSERT on public."external_quotes" to authenticated;
grant SELECT on public."external_quotes" to authenticated;
grant UPDATE on public."external_quotes" to authenticated;
grant DELETE on public."external_quotes" to authenticated;
grant TRUNCATE on public."external_quotes" to authenticated;
grant REFERENCES on public."external_quotes" to authenticated;
grant TRIGGER on public."external_quotes" to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('external-quotes','external-quotes',false,15728640,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
