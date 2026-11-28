-- Initial schema: projects -> albums -> sets -> photos
-- Each row carries user_id so RLS is a simple ownership check at every level.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  description   text,
  cover_set_id  uuid,                       -- FK added after sets exists
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index projects_user_id_idx on public.projects (user_id);

-- ---------------------------------------------------------------------------
-- albums (one project each)
-- ---------------------------------------------------------------------------
create table public.albums (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id    uuid not null references public.projects (id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  description   text,
  cover_set_id  uuid,                       -- FK added after sets exists
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index albums_project_id_idx on public.albums (project_id);
create index albums_user_id_idx on public.albums (user_id);

-- ---------------------------------------------------------------------------
-- sets (one album each). A set is a source of photos: a local folder for now.
-- ---------------------------------------------------------------------------
create table public.sets (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  album_id         uuid not null references public.albums (id) on delete cascade,
  name             text not null check (length(trim(name)) > 0),
  description      text,
  source_type      text not null default 'local' check (source_type in ('local')), -- extend for cloud later
  source_label     text not null,           -- path / folder name as entered by the user (display only)
  source_config    jsonb not null default '{}'::jsonb, -- future: bucket, prefix, provider, etc.
  include_subfolders boolean not null default false,
  cover_photo_id   uuid,                    -- FK added after photos exists
  photo_count      integer not null default 0,
  last_scanned_at  timestamptz,
  metadata         jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index sets_album_id_idx on public.sets (album_id);
create index sets_user_id_idx on public.sets (user_id);

-- ---------------------------------------------------------------------------
-- photos (one set each). One row per file discovered in the set's source.
-- ---------------------------------------------------------------------------
create table public.photos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  set_id         uuid not null references public.sets (id) on delete cascade,
  relative_path  text not null,             -- filename now; "sub/dir/file.jpg" once nesting is supported
  file_size      bigint,
  mime_type      text,
  width          integer,
  height         integer,
  taken_at       timestamptz,
  file_modified_at timestamptz,
  sort_order     integer not null default 0,
  rating         smallint check (rating between 0 and 5),
  caption        text,
  missing        boolean not null default false, -- file no longer found on last scan
  metadata       jsonb not null default '{}'::jsonb, -- EXIF etc.
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (set_id, relative_path)
);
create index photos_set_id_idx on public.photos (set_id, sort_order);
create index photos_user_id_idx on public.photos (user_id);

-- ---------------------------------------------------------------------------
-- Cover ("hero") foreign keys
-- ---------------------------------------------------------------------------
alter table public.projects
  add constraint projects_cover_set_fk foreign key (cover_set_id) references public.sets (id) on delete set null;
alter table public.albums
  add constraint albums_cover_set_fk foreign key (cover_set_id) references public.sets (id) on delete set null;
alter table public.sets
  add constraint sets_cover_photo_fk foreign key (cover_photo_id) references public.photos (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Ownership consistency: a child must belong to the same user as its parent.
-- ---------------------------------------------------------------------------
create or replace function public.check_parent_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_owner uuid;
begin
  if tg_table_name = 'albums' then
    select user_id into parent_owner from public.projects where id = new.project_id;
  elsif tg_table_name = 'sets' then
    select user_id into parent_owner from public.albums where id = new.album_id;
  elsif tg_table_name = 'photos' then
    select user_id into parent_owner from public.sets where id = new.set_id;
  end if;

  if parent_owner is null or parent_owner <> new.user_id then
    raise exception 'Parent record not found or not owned by this user';
  end if;
  return new;
end;
$$;

create trigger albums_check_owner before insert or update of project_id, user_id on public.albums
  for each row execute function public.check_parent_owner();
create trigger sets_check_owner before insert or update of album_id, user_id on public.sets
  for each row execute function public.check_parent_owner();
create trigger photos_check_owner before insert or update of set_id, user_id on public.photos
  for each row execute function public.check_parent_owner();

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger albums_updated_at before update on public.albums
  for each row execute function public.set_updated_at();
create trigger sets_updated_at before update on public.sets
  for each row execute function public.set_updated_at();
create trigger photos_updated_at before update on public.photos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: users only ever see / touch their own rows.
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.albums   enable row level security;
alter table public.sets     enable row level security;
alter table public.photos   enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['projects', 'albums', 'sets', 'photos'] loop
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
