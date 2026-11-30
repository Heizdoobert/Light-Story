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

-- security_invoker=true (view OPTION, PostgreSQL 9.5+) makes the view honor the
-- CALLER's privileges, so the SELECT policy below actually filters for anon.
-- Syntax note: the view OPTION is set WITH (security_invoker=true) on the CREATE
-- statement — `ALTER VIEW ... SECURITY INVOKER` (bare keyword) is invalid SQL.
create or replace view public.stories_with_tags
  with (security_invoker = true) as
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
left join public.tags t       on t.id      = st.tag_id
group by s.id;

-- NOTE: CREATE POLICY cannot be attached to a VIEW (PG error 42809 "not a table").
-- Row access is instead enforced by the view's security_invoker=true option:
-- the caller only sees rows of the base `public.stories` table that their own
-- `stories_select_public_or_staff` RLS policy already allows (anon = ongoing/
-- completed; staff = all). `tags`/`story_tags` are public-read (using true), so
-- no data is over-exposed through the join.

-- Rollback (see migrations/rollback/20261130000001_stories_with_tags_view.sql):
--   drop view if exists public.stories_with_tags;
