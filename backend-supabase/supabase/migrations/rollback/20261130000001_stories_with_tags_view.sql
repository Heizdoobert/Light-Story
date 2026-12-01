-- Rollback for 20261130000001_stories_with_tags_view.sql
-- Supabase CLI has no automatic down-migration; run this to revert (safe, additive):
drop view if exists public.stories_with_tags;
