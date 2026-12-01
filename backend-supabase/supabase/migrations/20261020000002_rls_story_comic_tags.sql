-- Migration: 20261020000002_rls_story_comic_tags.sql
-- RLS policies for the new many‑to‑many tag tables

-- Enable row level security on the join tables
alter table public.story_tags enable row level security;
alter table public.comic_tags enable row level security;

-- Drop existing policies if any (safe guard)
drop policy if exists "story_tags_select_public" on public.story_tags;
drop policy if exists "story_tags_write_staff" on public.story_tags;

drop policy if exists "comic_tags_select_public" on public.comic_tags;
drop policy if exists "comic_tags_write_staff" on public.comic_tags;

-- Select policy – allow anyone to read tags relationships
create policy "story_tags_select_public"
  on public.story_tags
  for select
  using (true);

create policy "comic_tags_select_public"
  on public.comic_tags
  for select
  using (true);

-- Write policies – only staff roles may modify
create policy "story_tags_write_staff"
  on public.story_tags
  for all
  to authenticated
  using (app_private.has_role(array['superadmin', 'admin', 'employee']::text[]))
  with check (app_private.has_role(array['superadmin', 'admin', 'employee']::text[]));

create policy "comic_tags_write_staff"
  on public.comic_tags
  for all
  to authenticated
  using (app_private.has_role(array['superadmin', 'admin', 'employee']::text[]))
  with check (app_private.has_role(array['superadmin', 'admin', 'employee']::text[]));

-- Triggers to keep updated_at if needed (reuse existing function)
create trigger trg_story_tags_updated_at
  before update on public.story_tags
  for each row execute function public.touch_updated_at();

create trigger trg_comic_tags_updated_at
  before update on public.comic_tags
  for each row execute function public.touch_updated_at();

-- Down migration (revert policies and RLS)
-- alter table public.story_tags disable row level security;
-- alter table public.comic_tags disable row level security;
