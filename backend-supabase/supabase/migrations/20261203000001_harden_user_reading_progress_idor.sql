-- Migration: 20261203000001_harden_user_reading_progress_idor.sql
-- IDOR hardening re-deploy (audit: conflict-audit 6d/6e/6l; RCA 2026-12-03).
-- 20261105000002_add_admin_and_user_dashboard_rpc.sql is ALREADY recorded in
-- schema_migrations on every deployed project, so `supabase migration up`
-- (production.yml) will NOT re-execute it — the guard added there only lands
-- on fresh local stacks. This migration carries the IDENTICAL hardened
-- definition (create or replace = idempotent, zero data change) so the IDOR
-- guard actually deploys to existing environments. Rollback: see rollback/.
--
-- Verified before merge (local Postgres, function extracted VERBATIM from
-- 20261105000002): compiles as plpgsql security-definer; guard blocks
-- cross-user read with 'FORBIDDEN: You cannot view reading progress for
-- other users'; self-read returns own rows; staff (superadmin) bypass works.

-- 3. High-Performance User Reading Progress RPC
-- Computes real-time progress percentage using B-Tree index idx_reading_history_user_updated
create or replace function public.get_user_reading_progress(p_user_id uuid)
returns table (
  comic_id uuid,
  title text,
  cover_url text,
  last_read_chapter_id text,
  last_read_chapter_number int,
  total_chapters bigint,
  progress_percent int,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, app_private, pg_temp
stable
as $$
declare
  v_target_user_id uuid := p_user_id;
begin
  -- IDOR guard (audit 6d/6e/6l): the caller must be the target user, or hold
  -- staff privilege (superadmin/admin/employee). A cross-user request is a
  -- security event -> FORBIDDEN (PostgREST returns 403 with this message and
  -- the server log records it — that IS the durable, structured signal; we do
  -- NOT insert into audit_logs here because Postgres cannot commit a row and
  -- then raise in the same RPC transaction — the row would roll back).
  if v_target_user_id != auth.uid()
     and not app_private.has_role(array['superadmin', 'admin', 'employee']::text[]) then
    raise exception 'FORBIDDEN: You cannot view reading progress for other users';
  end if;

  return query
    select
      s.id as comic_id,
      s.title,
      s.cover_url,
      rh.chapter_id as last_read_chapter_id,
      rh.chapter_number::int as last_read_chapter_number,
      coalesce(c_count.total, 0) as total_chapters,
      case
        when coalesce(c_count.total, 0) = 0 then 0
        else least(100, greatest(0, round((rh.chapter_number::numeric / c_count.total::numeric) * 100)))::int
      end as progress_percent,
      rh.updated_at
    from public.reading_history rh
    inner join public.stories s on s.id::text = rh.comic_id
    left join lateral (
      select count(*) as total
      from public.chapters c
      where c.story_id::text = rh.comic_id
    ) c_count on true
    where rh.user_id = v_target_user_id
    order by rh.updated_at desc
    limit 20;
end;
$$;

revoke all on function public.get_user_reading_progress(uuid) from public, anon;
grant execute on function public.get_user_reading_progress(uuid) to authenticated;
