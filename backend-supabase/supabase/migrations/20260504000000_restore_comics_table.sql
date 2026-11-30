-- ============================================================================
-- Migration: 20260504000000_restore_comics_table.sql
-- ROOT CAUSE: squash commit 25c3e23 "chore(db): squash migrations into single
--   file" deleted the original `comics` DDL (20260505_create_comics_and_chapters)
--   but KEPT 20261020000001_story_comic_tag_refactor, whose
--   `create table public.comic_tags (comic_id uuid references public.comics(id))`
--   then fails on any fresh DB with:  ERROR: relation "public.comics" does not
--   exist (SQLSTATE 42P01)  — proven locally via `supabase start` (3.4.0).
--
-- FIX: recreate ONLY the `comics` table (the thing the refactor's FK needs).
--   - `create table if not exists`  => idempotent: safe on a fresh DB (creates it)
--     AND safe on prod where the table likely already exists (skips, no error),
--     so `supabase migration up` records it cleanly on both.
--   - We do NOT recreate `chapters`/`chapter_images` from the original file: the
--     live schema uses `stories` + `chapters(story_id)` (mvp_init); re-creating
--     `chapters` would collide. `comics` is the only missing dependency.
--   - DDL matches the authoritative historical definition (25186b3).
--   - RLS restored so the table is not world-writable if it ever gets rows.
--
-- Rollback: drop table if exists public.comics;   (down-file provided)
-- ============================================================================

create table if not exists public.comics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users,
  title varchar not null,
  description text,
  cover_url varchar,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table public.comics enable row level security;

drop policy if exists "comics_select_public" on public.comics;
create policy "comics_select_public" on public.comics for select using (true);

drop policy if exists "comics_owner_write" on public.comics;
create policy "comics_owner_write" on public.comics for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
