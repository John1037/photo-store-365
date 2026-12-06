-- Hero image framing for a set's cover photo, per display layout.
-- Shape: { "<layout>": { "cx": 0..1, "cy": 0..1, "w": frame width / image width, "ar": image width / height } }
-- Only the source (cover_photo_id) and these numbers are stored; the hero is rendered from the original.
alter table public.sets add column cover_crops jsonb not null default '{}'::jsonb;
