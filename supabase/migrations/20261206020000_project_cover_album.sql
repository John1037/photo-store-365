-- A project's hero is chosen from its albums' heroes. Store the album (not a set)
-- so the project follows if that album's hero changes.
alter table public.projects
  add column cover_album_id uuid references public.albums (id) on delete set null;
