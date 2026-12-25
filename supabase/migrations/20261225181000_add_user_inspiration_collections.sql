-- User-owned inspiration collections and saved editorial/contractor portfolio items.
create table if not exists public.inspiration_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inspiration_collections_name_length check (char_length(btrim(name)) between 1 and 60)
);

create unique index if not exists inspiration_collections_user_name_uidx
  on public.inspiration_collections (user_id, lower(name));
create index if not exists inspiration_collections_user_created_idx
  on public.inspiration_collections (user_id, created_at desc);

create table if not exists public.inspiration_collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.inspiration_collections(id) on delete cascade,
  item_key text not null,
  title text not null,
  image_url text not null,
  source_type text not null,
  source_id text,
  created_at timestamptz not null default now(),
  constraint inspiration_collection_items_key_length check (char_length(item_key) between 1 and 240),
  constraint inspiration_collection_items_title_length check (char_length(btrim(title)) between 1 and 180),
  constraint inspiration_collection_items_image_url check (char_length(image_url) <= 2048 and image_url like 'https://%'),
  constraint inspiration_collection_items_source_type check (source_type in ('editorial', 'contractor_portfolio'))
);

create unique index if not exists inspiration_collection_items_collection_key_uidx
  on public.inspiration_collection_items (collection_id, item_key);
create index if not exists inspiration_collection_items_collection_created_idx
  on public.inspiration_collection_items (collection_id, created_at desc);

alter table public.inspiration_collections enable row level security;
alter table public.inspiration_collection_items enable row level security;

revoke all on public.inspiration_collections from anon, public;
revoke all on public.inspiration_collection_items from anon, public;
grant select, insert, update, delete on public.inspiration_collections to authenticated;
grant select, insert, delete on public.inspiration_collection_items to authenticated;

drop policy if exists "Users read own inspiration collections" on public.inspiration_collections;
create policy "Users read own inspiration collections"
  on public.inspiration_collections for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users create own inspiration collections" on public.inspiration_collections;
create policy "Users create own inspiration collections"
  on public.inspiration_collections for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users rename own inspiration collections" on public.inspiration_collections;
create policy "Users rename own inspiration collections"
  on public.inspiration_collections for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own inspiration collections" on public.inspiration_collections;
create policy "Users delete own inspiration collections"
  on public.inspiration_collections for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read items in own inspiration collections" on public.inspiration_collection_items;
create policy "Users read items in own inspiration collections"
  on public.inspiration_collection_items for select to authenticated
  using (exists (
    select 1 from public.inspiration_collections c
    where c.id = collection_id and c.user_id = (select auth.uid())
  ));

drop policy if exists "Users save items to own inspiration collections" on public.inspiration_collection_items;
create policy "Users save items to own inspiration collections"
  on public.inspiration_collection_items for insert to authenticated
  with check (exists (
    select 1 from public.inspiration_collections c
    where c.id = collection_id and c.user_id = (select auth.uid())
  ));

drop policy if exists "Users remove items from own inspiration collections" on public.inspiration_collection_items;
create policy "Users remove items from own inspiration collections"
  on public.inspiration_collection_items for delete to authenticated
  using (exists (
    select 1 from public.inspiration_collections c
    where c.id = collection_id and c.user_id = (select auth.uid())
  ));
