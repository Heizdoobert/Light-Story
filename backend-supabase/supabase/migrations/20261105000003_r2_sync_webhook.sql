-- Migration: 20261105000003_r2_sync_webhook.sql
-- Description: Sets up Supabase DB trigger infrastructure for automated R2 deletion sync.
-- Emits DELETE notifications for stories and chapters to prevent orphan media assets in Cloudflare R2.

-- FIX (2026-11-30): the header was duplicated and the first `create schema`
-- statement was mangled into `create schema if -- Migration:...` (hard syntax
-- error 42601 that broke the migration chain). Removed the corrupted duplicate;
-- the single clean statement below is kept.
create schema if not exists app_private;

-- Function: Trigger to log/dispatch R2 deletion webhook event
create or replace function app_private.notify_r2_sync_delete()
returns trigger
security definer
language plpgsql
as $$
declare
  payload jsonb;
  webhook_url text;
begin
  payload := jsonb_build_object(
    'type', 'DELETE',
    'table', tg_table_name,
    'schema', tg_table_schema,
    'record', null,
    'old_record', row_to_json(old)
  );

  -- Perform notification via pg_notify for real-time subscribers & edge listeners
  perform pg_notify('r2_sync_events', payload::text);

  return old;
end;
$$;

-- Drop existing triggers if any
drop trigger if exists trg_stories_r2_sync_delete on public.stories;
drop trigger if exists trg_chapters_r2_sync_delete on public.chapters;

-- Trigger on stories table after delete
create trigger trg_stories_r2_sync_delete
  after delete on public.stories
  for each row
  execute function app_private.notify_r2_sync_delete();

-- Trigger on chapters table after delete
create trigger trg_chapters_r2_sync_delete
  after delete on public.chapters
  for each row
  execute function app_private.notify_r2_sync_delete();
