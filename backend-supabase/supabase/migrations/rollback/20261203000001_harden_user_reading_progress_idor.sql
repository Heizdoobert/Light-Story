-- Rollback for 20261203000001_harden_user_reading_progress_idor.sql
-- Restores the pre-guard (language sql, unguarded) definition of
-- get_user_reading_progress. USE ONLY to pull the guard; re-applying
-- 20261203000001 re-hardens.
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
language sql
security definer
set search_path = public, pg_temp
stable
as $$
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
  where rh.user_id = p_user_id
  order by rh.updated_at desc
  limit 20;
$$;

revoke all on function public.get_user_reading_progress(uuid) from public, anon;
grant execute on function public.get_user_reading_progress(uuid) to authenticated;
