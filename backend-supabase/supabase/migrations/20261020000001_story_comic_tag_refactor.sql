-- Migration: 20261020000001_story_comic_tag_refactor.sql
-- Create many‑to‑many relationship tables for Story and Comic tags

-- 1. Create join table for stories ↔ tags
create table if not exists public.story_tags (
  story_id uuid not null references public.stories(id) on delete cascade,
  tag_id   uuid not null references public.tags(id)     on delete cascade,
  primary key (story_id, tag_id)
);

-- 2. Create join table for comics ↔ tags
create table if not exists public.comic_tags (
  comic_id uuid not null references public.comics(id) on delete cascade,
  tag_id   uuid not null references public.tags(id)    on delete cascade,
  primary key (comic_id, tag_id)
);

-- 3. Indexes for faster lookups
create index if not exists idx_story_tags_story on public.story_tags(story_id);
create index if not exists idx_story_tags_tag   on public.story_tags(tag_id);
create index if not exists idx_comic_tags_comic on public.comic_tags(comic_id);
create index if not exists idx_comic_tags_tag   on public.comic_tags(tag_id);

-- 4. Drop legacy tags column from stories (if exists)
alter table public.stories
  drop column if exists tags;

-- Down migration (to revert if needed)
-- drop table public.story_tags;
-- drop table public.comic_tags;
-- alter table public.stories add column tags text;
