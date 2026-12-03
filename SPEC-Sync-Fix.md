# SPEC-Sync-Fix: Đồng Bộ Xóa Dữ Liệu Nhất Quán (Supabase ↔ Cloudflare R2)

## 1. Tổng Quan & Bối Cảnh (Context & Overview)
- **Vấn đề**: Hiện nay trong hệ thống Light-Story, khi một tác phẩm (`stories`) hoặc một chương (`chapters`) bị xóa (thông qua Worker Admin API, Supabase Studio SQL, hoặc CASCADE foreign key), các tệp tin media tương ứng lưu trữ trên Cloudflare R2 (ảnh bìa truyện, các trang truyện của chương) không được xóa theo. Điều này dẫn đến tình trạng rò rỉ dữ liệu rác (orphan / stale objects), lãng phí dung lượng lưu trữ R2 và vi phạm tính nhất quán dữ liệu (data inconsistency).
- **Mục tiêu**: Xây dựng cơ chế đồng bộ xóa tự động, an toàn và nhất quán (Consistent Deletes) thông qua kiến trúc **Event-Driven Webhook** từ Supabase Database kết hợp xử lý tại Next.js / Edge Function và S3 Storage Client.

---

## 2. Phạm Vi & Ranh Giới Kiến Trúc (Architecture & Boundaries)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản trị viên / Client
    participant DB as Supabase PostgreSQL
    participant WH as Webhook Handler (/api/webhooks/supabase)
    participant S3 as R2 S3 Client (@aws-sdk/client-s3)
    participant R2 as Cloudflare R2 (Bucket 'comic')

    Admin->>DB: DELETE FROM stories WHERE id = $id (hoặc chapters)
    Note over DB: PostgreSQL kích hoạt Trigger / Webhook sau khi commit
    DB->>WH: POST /api/webhooks/supabase (Kèm x-supabase-signature & payload)
    Note over WH: 1. Xác thực HMAC-SHA256 (timingSafeEqual)<br/>2. Kiểm tra Replay Timestamp (dung sai 5 phút)<br/>3. Parse payload (old_record)<br/>4. Validate Safe Prefix (Regex Allowlist)
    WH->>S3: Gọi purgeStoryAssets($id) hoặc purgeChapterAssets(...)
    S3->>R2: ListObjectsV2 (Prefix: chapters/$id/ hoặc covers/$id)
    S3->>R2: DeleteObjects (Batch max 1000 keys)
    S3-->>WH: Kết quả dọn dẹp (Idempotent)
    WH-->>DB: 200 OK { received: true, deleted: count }
```

### 2.1. In-Scope:
1. **Supabase Schema & Webhook Contract**:
   - Mở rộng Zod Schema `frontend/src/lib/schemas/webhook.ts` hỗ trợ `old_record`, `record`, `table`, `type`.
   - Migration SQL `backend-supabase/supabase/migrations/20261105000003_r2_sync_webhook.sql` định nghĩa trigger / pg_net function gửi thông báo khi có sự kiện `DELETE` trên bảng `stories` và `chapters`.
2. **R2 S3 Client Primitives**:
   - Mở rộng `frontend/src/lib/r2/s3.ts` với các primitives an toàn:
     - `deleteObject(bucket, key): Promise<void>`
     - `deleteObjectsByPrefix(bucket, prefix): Promise<{ deletedCount: number }>` (hỗ trợ phân trang `ListObjectsV2` > 1000 keys).
     - `extractR2KeyFromUrl(url): string | null`
3. **Webhook Processing Engine**:
   - Cập nhật `frontend/src/app/api/webhooks/supabase/route.ts` để điều phối xóa R2:
     - Xóa `stories`: Purge ảnh bìa (`covers/${id}.*`) VÀ purge toàn bộ chapters (`chapters/${id}/`).
     - Xóa `chapters`: Purge ảnh của chapter (`chapters/${story_id}/chapter-${chapter_number}/`).
4. **Cloudflare Worker Edge Function**:
   - Cập nhật `workers/kv-worker/src/routes/admin.ts` & `workers/kv-worker/src/utils/r2-keys.ts` để thêm helper chuẩn hóa prefix và bảo vệ `/admin/r2/cleanup` chống regex injection.

### 2.2. Non-Goals:
- Không thay đổi các bảng cơ sở dữ liệu hiện hữu hoặc phá vỡ các quan hệ Foreign Key CASCADE.
- Không thay đổi các endpoint đọc media công khai (`/api/media/*`).
- Không thêm các thư viện bên ngoài nặng nề ngoài `@aws-sdk/client-s3` đã có sẵn.

---

## 3. Data Contracts & Quy Ước Khóa Lưu Trữ (Storage Key Specification)

### 3.1. Supabase Webhook Payload (DELETE event)
```typescript
interface SupabaseDeletePayload {
  type: 'DELETE';
  table: 'stories' | 'chapters';
  schema: 'public';
  record: null;
  old_record: {
    id: string;
    cover_url?: string | null;
    story_id?: string | null;
    chapter_number?: number | string | null;
    content?: string | null;
  };
}
```

### 3.2. Cấu Trúc Khóa Trên R2 (R2 Storage Key Hierarchy)
| Loại Asset | Bucket Phụ Trách | Định dạng Khóa (Key Pattern) |
|---|---|---|
| Ảnh bìa Story | `R2_BUCKET_COVERS` | `covers/${storyId}.${ext}` hoặc key trong `cover_url` |
| Toàn bộ Chapters của Story | `R2_BUCKET_CHAPTERS` | Prefix: `chapters/${storyId}/` |
| Các trang của 1 Chapter | `R2_BUCKET_CHAPTERS` | Prefix: `chapters/${storyId}/chapter-${chapterNumber}/` |

---

## 4. Đặc Tả An Ninh & Phòng Vệ (Security Hardening Matrix)

1. **HMAC-SHA256 Signature (Fail-Closed)**:
   - Mọi request đều bắt buộc có chữ ký hợp lệ thông qua `crypto.timingSafeEqual()`.
   - Nếu thiếu `SUPABASE_WEBHOOK_SECRET`, trả về HTTP 500 cấu hình lỗi (không tự động bypass).
2. **Replay Protection**:
   - Kiểm tra `x-supabase-timestamp` với dung sai tối đa 300.000 ms (5 phút).
3. **Safe Prefix Validation (Regex Allowlist)**:
   - Tuyệt đối cấm các chuỗi: rỗng, khoảng trắng, dấu gạch chéo `/`, path traversal `..`.
   - Chỉ cho phép các prefix khớp biểu thức chính quy:
     - Story Cover: `^covers/[0-9a-fA-F-]{36}(\.[a-zA-Z0-9]+)?$`
     - Story All Chapters: `^chapters/[0-9a-fA-F-]{36}/$`
     - Chapter Pages: `^chapters/[0-9a-fA-F-]{36}/chapter-[0-9]+/`
4. **Idempotent Deletes**:
   - Lệnh xóa trên R2 trả về thành công ngay cả khi file không tồn tại (`NoSuchKey`), đảm bảo Supabase Webhook retry không sinh lỗi giả.

---

## 5. Chiến Lược Kiểm Thử (Testing Strategy)
- Unit test S3 Primitives: `deleteObject`, `deleteObjectsByPrefix` (xử lý > 1000 keys pagination), `extractR2KeyFromUrl`.
- Integration test Webhook Route: Mock S3 client, verify dispatch đúng prefix cho DELETE `stories` (gồm cả cover và chapters prefix) và DELETE `chapters`.
- An ninh test: Test invalid signature -> 401, test expired timestamp -> 401, test invalid prefix traversal -> 400.
- Kiểm tra toàn diện Monorepo Doctor: Đảm bảo 18/18 checks PASS.
