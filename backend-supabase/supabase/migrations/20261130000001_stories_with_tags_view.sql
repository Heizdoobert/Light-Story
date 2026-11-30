-- ============================================================================
-- Migration: 20261130000001_stories_with_tags_view.sql
-- Purpose   : Restore a `tags` accessor on stories AFTER 20261020000001 dropped
--             the legacy `tags text` column (moved to M2M story_tags/tags).
--             Additive only — creates a view, drops NO column/table.
-- Why       : 3 app call-sites still query `stories.tags` (comic detail page,
--             worker search, one-off backfill script). With the column gone they
--             hit a PostgREST error that the worker silently swallows into an
--             empty `success:true` body. This view re-exposes `tags` as a text[]
--             aggregated from story_tags, so those call-sites work again.
-- Columns   : Explicit list (NOT `s.*`) so the view is correct whether or not
--             the legacy `tags` column still lingers on the live schema — no
--             duplicate-column collision. Only columns confirmed present:
--             base DDL (mvp_init) + slug (20260810000003).
-- RLS       : `security invoker` makes the view honor the CALLER's privileges,
--             then a SELECT policy mirrors the existing stories policy so anon
--             only sees ongoing/completed and staff sees everything.
-- ============================================================================

create or replace view public.stories_with_tags as
select
  s.id,
  s.title,
  s.author,
  s.description,
  s.cover_url,
  s.category,
  s.status,
  s.views,
  s.like_count,
  s.created_by,
  s.created_at,
  s.updated_at,
  s.slug,
  coalesce(array_agg(t.name) filter (where t.name is not null), '{}') as tags
from public.stories s
left join public.story_tags st on st.story_id = s.id
left join public.tags t       on t.tag_id  = st.tag_id
group by s.id;

alter view public.stories_with_tags security invoker;

drop policy if exists "swt_select_public_or_staff" on public.stories_with_tags;
create policy "swt_select_public_or_staff"
  on public.stories_with_tags
  for select
  using (
    status in ('ongoing', 'completed')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('superadmin', 'admin', 'employee')
    )
  );

-- Rollback (run manually; Supabase has no auto-down):
--   drop view if exists public.stories_with_tags;
