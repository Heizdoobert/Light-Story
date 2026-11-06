# PLAN-Tags-M2M: Kế Hoạch Triển Khai Quan Hệ Many-to-Many Tags cho Story & Comic

## 1. Mục Tiêu Thực Thi (Execution Goals)
Hiện thực hóa toàn diện quan hệ Many-to-Many giữa Tags và Story/Comic theo đúng quy trình 9 bước tự chủ và bảo đảm lá chắn Doctor Shield đạt 18/18 checks PASS 100%.

---

## 2. Danh Sách Các Bước Triển Khai Chi Tiết (Task Breakdown)

### Task 1: Update API Types & Contract Augmentation
- **Mục tiêu**: Bổ sung `tagIds?: string[]` và `tags?: Tag[]` cho các kiểu dữ liệu Story và Comic.
- **Tệp chỉnh sửa / tạo mới**:
  - `packages/api-types/index.ts`: Bổ sung export interface `Tag`, mở rộng `Story` và `Comic` với `tagIds?: string[]` và `tags?: Tag[]`.
  - `packages/sdk/src/types.ts`: Cập nhật `StoryItem`, `ComicItem`, `ComicDetail` hỗ trợ `tagIds?: string[]` và `tags?: Tag[]`.
- **Lệnh xác thực**: `npx --prefix packages/api-types tsc --noEmit && npx --prefix packages/sdk tsc -p packages/sdk/tsconfig.json --noEmit`

### Task 2: Update SDK Clients (`stories.ts` & `comics.ts`)
- **Mục tiêu**: Cập nhật method `create` và `update` gửi kèm `tagIds`, bổ sung các helper methods:
  - `StoriesClient`: `addTagToStory(storyId, tagId)`, `removeTagFromStory(storyId, tagId)`
  - `ComicsClient`: `addTagToComic(comicId, tagId)`, `removeTagFromComic(comicId, tagId)`
- **Tệp chỉnh sửa**:
  - `packages/sdk/src/gateway/clients/stories.ts`
  - `packages/sdk/src/gateway/clients/comics.ts`
- **Lệnh xác thực**: `npm --prefix packages/sdk test`

### Task 3: Update Frontend Server Actions & Schemas
- **Mục tiêu**: Cập nhật Zod schemas tiếp nhận `tagIds` và hoàn thiện server actions xử lý đồng bộ liên kết bảng `story_tags`.
- **Tệp chỉnh sửa / tạo mới**:
  - `frontend/src/lib/schemas/comic.ts`: Thêm `tagIds: z.array(z.string()).optional()`
  - `frontend/src/lib/schemas/story.ts`: Tạo mới Zod schema quản trị Story kèm `tagIds`
  - `frontend/src/lib/actions/comic.actions.ts`: Xử lý thêm/sửa/xóa quan hệ trên `story_tags`
  - `frontend/src/lib/actions/story.actions.ts`: Tạo mới server actions đầy đủ cho stories kèm `tagIds`
- **Lệnh xác thực**: `npm --prefix frontend run typecheck`

### Task 4: UI Components (`TagChip` & Filter Navigation)
- **Mục tiêu**: Xây dựng component `TagChip` hiển thị nhãn và hỗ trợ nhấp để lọc truyện theo tag qua URL query `?tag=...`.
- **Tệp chỉnh sửa / tạo mới**:
  - `frontend/src/components/ui/tag-chip.tsx`: Component `TagChip` linh hoạt, chuẩn Tailwind CSS và Theme.
  - Tích hợp `TagChip` vào `frontend/src/components/comics/ComicDetailPageContent.tsx`.
- **Lệnh xác thực**: `npm --prefix frontend run typecheck`

### Task 5: Unit Tests & Integration Tests
- **Mục tiêu**: Viết bộ test Vitest kiểm tra toàn diện:
  - SDK helpers: `addTagToStory`, `removeTagFromStory`, `addTagToComic`, `removeTagFromComic`, `tagIds` serialization trong create/update.
  - API query parameter `tag` filtering.
- **Tệp tạo mới / chỉnh sửa**:
  - `packages/sdk/src/__tests__/tags-m2m.test.ts`: Bộ test suite chuyên sâu cho M2M tags.
- **Lệnh xác thực**: `npm --prefix packages/sdk test`

### Task 6: Run Doctor Shield Diagnostics
- **Mục tiêu**: Chạy toàn diện 18 checkpoints của lá chắn Doctor Shield.
- **Lệnh thực thi**: `npm run doctor`
- **Tiêu chuẩn thành công**: 18/18 checks PASS 100%.

### Task 7: Build Preview
- **Mục tiêu**: Kiểm tra build Next.js frontend production bundle.
- **Lệnh thực thi**: `npm --prefix frontend run build`

### Task 8: Commit & Push Preview
- **Mục tiêu**: Commit đúng quy chuẩn Conventional Commits và push trực tiếp lên nhánh `preview`.
- **Lệnh thực thi**:
  - `git commit -m "feat(database): many‑to‑many story & comic tags"`
  - `git push origin preview`
