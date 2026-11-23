# MIGRATION-Tags-M2M: Báo Cáo & Đặc Tả Di Chuyển Dữ Liệu Many-to-Many Tags

## 1. Hiện Trạng Cơ Sở Dữ Liệu (Database Status)
Hệ thống PostgreSQL của Light-Story trên Supabase đã định nghĩa sẵn các cấu trúc bảng Many-to-Many cần thiết thông qua hai file migrations:
1. `backend-supabase/supabase/migrations/20261020000001_story_comic_tag_refactor.sql`
2. `backend-supabase/supabase/migrations/20261020000002_rls_story_comic_tags.sql`

Bảng nền tảng `public.tags` đã được khởi tạo từ migration:
- `backend-supabase/supabase/migrations/20260810000004_add_genres_tags.sql`

---

## 2. Chi Tiết Các Cấu Trúc Bảng & RLS Policies

### 2.1. Bảng `public.tags`
```sql
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);
create index if not exists idx_tags_name on public.tags(name);
```

### 2.2. Bảng Liên Kết `public.story_tags`
```sql
create table if not exists public.story_tags (
  story_id uuid not null references public.stories(id) on delete cascade,
  tag_id   uuid not null references public.tags(id)     on delete cascade,
  primary key (story_id, tag_id)
);
create index if not exists idx_story_tags_story on public.story_tags(story_id);
create index if not exists idx_story_tags_tag   on public.story_tags(tag_id);
```

### 2.3. Bảng Liên Kết `public.comic_tags`
```sql
create table if not exists public.comic_tags (
  comic_id uuid not null references public.comics(id) on delete cascade,
  tag_id   uuid not null references public.tags(id)    on delete cascade,
  primary key (comic_id, tag_id)
);
create index if not exists idx_comic_tags_comic on public.comic_tags(comic_id);
create index if not exists idx_comic_tags_tag   on public.comic_tags(tag_id);
```

### 2.4. Chính Sách Bảo Mật (Row Level Security - RLS)
Cả hai bảng `story_tags` và `comic_tags` đều áp dụng mô hình bảo mật Zero Trust:
- **SELECT**: Cho phép mọi đối tượng (Public / Anon / Authenticated) truy vấn để hiển thị nhãn trên giao diện người dùng.
- **INSERT / UPDATE / DELETE**: Chỉ các tài khoản có quyền quản trị hoặc nhân viên (`superadmin`, `admin`, `employee`) được cấp quyền chỉnh sửa.

---

## 3. Kịch Bản Di Chuyển Dữ Liệu Cũ (Legacy Data Migration Script)
Đối với các bản ghi Story trước đây còn chứa chuỗi tag ngăn cách bằng dấu phẩy trong cột `tags text` cũ (nếu có), kịch bản SQL sau thực hiện di chuyển dữ liệu vào bảng chuẩn hóa mà không làm mất mát thông tin:

```sql
-- Migration Helper: Di chuyển tags chuỗi cũ sang Many-to-Many
do $$
declare
  rec record;
  raw_tag text;
  trimmed_tag text;
  tag_uuid uuid;
begin
  -- Duyệt qua các stories có trường tags cũ (nếu còn tồn tại cột trước khi drop)
  for rec in 
    select id, tags from public.stories where tags is not null and trim(tags) <> ''
  loop
    foreach raw_tag in array regexp_split_to_array(rec.tags, '[,;]') loop
      trimmed_tag := lower(trim(raw_tag));
      if trimmed_tag <> '' then
        -- 1. Tìm hoặc tạo mới Tag
        insert into public.tags(name)
        values (trimmed_tag)
        on conflict (name) do update set updated_at = now()
        returning id into tag_uuid;

        -- 2. Gán liên kết vào story_tags
        insert into public.story_tags(story_id, tag_id)
        values (rec.id, tag_uuid)
        on conflict do nothing;
      end if;
    end loop;
  end loop;
end $$;
```

---

## 4. Câu Lệnh Kiểm Tra Tính Toàn Vẹn (Verification Queries)

```sql
-- 1. Kiểm tra số lượng quan hệ story_tags
select count(*) as total_story_tags from public.story_tags;

-- 2. Kiểm tra danh sách tags được gắn nhiều nhất
select t.name, count(st.story_id) as story_count
from public.tags t
join public.story_tags st on t.id = st.tag_id
group by t.name
order by story_count desc
limit 10;

-- 3. Kiểm tra các stories chưa có tag
select count(*) as stories_without_tags
from public.stories s
where not exists (select 1 from public.story_tags st where st.story_id = s.id);
```
