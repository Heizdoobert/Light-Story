# SPEC-Tags-M2M: Đặc Tả Kỹ Thuật Quan Hệ Many-to-Many Tags cho Story và Comic

## 1. Tổng Quan & Bối Cảnh (Context & Overview)
- **Vấn đề**: Trước đây, các tác phẩm (`stories`) và truyện tranh (`comics`) trong hệ thống Light-Story lưu trữ danh sách nhãn (tags) dưới dạng chuỗi đơn giản (legacy `tags text` column) hoặc mảng phi cấu trúc. Điều này gây khó khăn trong việc chuẩn hóa nhãn, quản lý quan hệ taxonomy, tìm kiếm/lọc đa chiều, cũng như đảm bảo tính toàn vẹn dữ liệu (referential integrity) khi cập nhật hoặc xóa tag.
- **Mục tiêu**: Hiện thực hóa kiến trúc quan hệ Many-to-Many (N-N) hoàn chỉnh giữa Story / Comic với thực thể Tag thông qua bảng liên kết trung gian (`story_tags`, `comic_tags`), đồng thời mở rộng tầng API Types, SDK Clients, Frontend Server Actions, UI Component (`TagChip`), và bộ kiểm thử tự động (Unit & Integration Tests).

---

## 2. Kiến Trúc Dữ Liệu & Ranh Giới Hệ Thống (Architecture & Boundaries)

```mermaid
erDiagram
    tags ||--o{ story_tags : "has"
    stories ||--o{ story_tags : "belongs to"
    tags ||--o{ comic_tags : "has"
    comics ||--o{ comic_tags : "belongs to"

    tags {
        uuid id PK
        text name UK
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    stories {
        uuid id PK
        text title
        text author
        text slug
        text status
        bigint views
    }

    comics {
        uuid id PK
        text title
        text author
        text slug
        text status
    }

    story_tags {
        uuid story_id PK, FK
        uuid tag_id PK, FK
    }

    comic_tags {
        uuid comic_id PK, FK
        uuid tag_id PK, FK
    }
```

### 2.1. Sequence Diagram: Luồng Tạo & Gán Tags

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản Trị Viên / Biên Tập Viên
    participant UI as Giao Diện / TagChip
    participant SA as Server Actions (comic.actions / story.actions)
    participant SDK as SDK Gateway Clients (stories.ts / comics.ts)
    participant GW as Cloudflare Worker Gateway (/api/*)
    participant DB as Supabase PostgreSQL

    Admin->>UI: Chọn danh sách Tags (tagIds) và Submit Form
    UI->>SA: Gọi createComic / updateComic ({ ...data, tagIds })
    Note over SA: Validate Zod Schema (createComicSchema có tagIds)
    SA->>DB: 1. INSERT / UPDATE stories (comic record)
    SA->>DB: 2. DELETE FROM story_tags WHERE story_id = $id (khi update)
    SA->>DB: 3. INSERT INTO story_tags(story_id, tag_id) VALUES (...)
    SA->>UI: Trả về ActionResult<{ id: string }>
    Note over SA: Revalidate cache: CACHE_TAGS.COMICS
    
    Note over SDK,GW: SDK Helpers cũng hỗ trợ gán trực tiếp:
    Admin->>SDK: client.comics.addTagToComic(comicId, tagId)
    SDK->>GW: POST /api/comics/{id}/tags { tagId }
    GW->>DB: INSERT INTO comic_tags (comic_id, tag_id)
    GW-->>SDK: 200 OK { success: true }
```

---

## 3. Data Contracts & Type Definitions

### 3.1. Entity Tag Contract
```typescript
export interface Tag {
  id: string;
  name: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}
```

### 3.2. Story Contract Mở Rộng
```typescript
export interface StoryItem {
  id: string;
  title: string;
  slug?: string;
  author?: string;
  content?: string;
  status?: string;
  tagIds?: string[];       // Danh sách UUIDs của tags gắn với story
  tags?: Tag[];            // Dữ liệu mở rộng chi tiết của tags (khi join)
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}
```

### 3.3. Comic Contract Mở Rộng
```typescript
export interface ComicItem {
  id: string;
  title: string;
  slug?: string;
  cover_url?: string;
  author?: string;
  status?: string;
  views?: number;
  tagIds?: string[];       // Danh sách UUIDs của tags gắn với comic
  tags?: Tag[];            // Dữ liệu mở rộng chi tiết của tags (khi join)
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface ComicDetail extends ComicItem {
  description?: string;
  categories?: Array<{ id: string; name: string; slug: string }>;
  chapters?: Array<{ id: string; chapter_number: number; title?: string; created_at?: string }>;
}
```

---

## 4. Đặc Tả Tầng SDK Clients (`packages/sdk`)

### 4.1. `StoriesClient` (`packages/sdk/src/gateway/clients/stories.ts`)
- **`create(storyData: Partial<StoryItem> & { tagIds?: string[] }, options?: RequestOptions)`**: Gửi payload tạo story kèm `tagIds`.
- **`update(storyId: string, updates: Partial<StoryItem> & { tagIds?: string[] }, options?: RequestOptions)`**: Gửi payload cập nhật story kèm `tagIds`.
- **`addTagToStory(storyId: string, tagId: string, options?: RequestOptions): Promise<{ success: boolean }>`**:
  - Endpoint: `POST /api/stories/${encodeURIComponent(storyId)}/tags`
  - Body: `{ tagId }`
- **`removeTagFromStory(storyId: string, tagId: string, options?: RequestOptions): Promise<{ success: boolean }>`**:
  - Endpoint: `DELETE /api/stories/${encodeURIComponent(storyId)}/tags/${encodeURIComponent(tagId)}`

### 4.2. `ComicsClient` (`packages/sdk/src/gateway/clients/comics.ts`)
- **`create(comicData: Partial<ComicDetail> & { tagIds?: string[] }, options?: RequestOptions)`**: Gửi payload tạo comic kèm `tagIds`.
- **`update(comicId: string, updates: Partial<ComicDetail> & { tagIds?: string[] }, options?: RequestOptions)`**: Gửi payload cập nhật comic kèm `tagIds`.
- **`addTagToComic(comicId: string, tagId: string, options?: RequestOptions): Promise<{ success: boolean }>`**:
  - Endpoint: `POST /api/comics/${encodeURIComponent(comicId)}/tags`
  - Body: `{ tagId }`
- **`removeTagFromComic(comicId: string, tagId: string, options?: RequestOptions): Promise<{ success: boolean }>`**:
  - Endpoint: `DELETE /api/comics/${encodeURIComponent(comicId)}/tags/${encodeURIComponent(tagId)}`

---

## 5. Đặc Tả Tầng Server Actions (`frontend/src/lib/actions`)

### 5.1. `comic.actions.ts`
- **`createComic(data: CreateComicInput)`**:
  - Schema validate `tagIds?: string[]`.
  - Insert record vào `stories`.
  - Nếu có `tagIds`: bulk insert vào `story_tags(story_id, tag_id)` (hoặc `comic_tags`).
  - Cache revalidation: `revalidateTag(CACHE_TAGS.COMICS, 'max')`.
- **`updateComic(id: string, data: UpdateComicInput)`**:
  - Schema validate `tagIds?: string[]`.
  - Cập nhật fields trên `stories`.
  - Nếu `tagIds !== undefined`: xóa các liên kết cũ trong `story_tags` và chèn các liên kết mới.
  - Cache revalidation: `revalidateTag(CACHE_TAGS.COMIC_DETAIL(id), 'max')`.

### 5.2. `story.actions.ts`
- Tương tự như `comic.actions.ts` với đầy đủ CRUD: `createStory`, `updateStory`, `deleteStory`, `addTagToStory`, `removeTagFromStory`.

---

## 6. Đặc Tả Tầng UI (`TagChip` Component)

### 6.1. Component Interface
```typescript
export interface TagChipProps {
  tag: string | { id: string; name: string; slug?: string };
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'purple' | 'outline';
  onClick?: (tag: string) => void;
  clickable?: boolean;
  className?: string;
}
```
- Khi được click:
  - Nếu có callback `onClick`: kích hoạt callback.
  - Mặc định: Chuyển hướng Next.js `Link` tới `/search?tag=${encodeURIComponent(tagName)}`.

---

## 7. An Ninh & Row Level Security (RLS)
- **Public Select**: Bất kỳ người dùng ẩn danh (anonymous) hay đã đăng nhập đều được phép truy vấn `story_tags` và `comic_tags` để xem các nhãn gắn kèm tác phẩm.
- **Staff Write Policy**: Chỉ các tài khoản có role trong `['superadmin', 'admin', 'employee']` mới có quyền INSERT/UPDATE/DELETE trên `story_tags` và `comic_tags`.
- **Foreign Key Cascade**: Khi một Story/Comic bị xóa, quan hệ trong bảng liên kết tự động bị xóa theo (CASCADE). Khi một Tag bị xóa trong danh mục, các bản ghi liên kết tương ứng cũng tự động bị xóa theo.

---

## 8. Non-Goals
- Không thay đổi bảng dữ liệu cốt lõi `stories` ngoài việc tận dụng bảng liên kết `story_tags` đã tạo sẵn.
- Không đưa thêm bất kỳ dependency runtime nặng nào vào `packages/sdk` (giữ vững zero-dep isomorphic SDK).
- Không phá vỡ tương thích ngược với các trường hợp legacy frontend cũ đang đọc `category` hoặc `tags text`.
