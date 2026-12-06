-- Account-level settings + per-level settings storage with inheritance tracking.

-- How a settings change at one level cascades to the level below:
--   'self'         apply to this item only
--   'all'          apply to all children (overwrites their custom settings)
--   'uncustomized' apply to children that have no custom settings (default)
create table public.user_settings (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  project_cascade text not null default 'uncustomized' check (project_cascade in ('self', 'all', 'uncustomized')),
  album_cascade   text not null default 'uncustomized' check (album_cascade in ('self', 'all', 'uncustomized')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger user_settings_updated_at before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;
create policy "user_settings_select_own" on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_settings_insert_own" on public.user_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_settings_update_own" on public.user_settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Settings values per level. settings_custom = edited directly at that level
-- (rather than inherited from its parent).
alter table public.projects add column settings jsonb not null default '{}'::jsonb;
alter table public.albums
  add column settings jsonb not null default '{}'::jsonb,
  add column settings_custom boolean not null default false;
alter table public.sets
  add column settings jsonb not null default '{}'::jsonb,
  add column settings_custom boolean not null default false;
