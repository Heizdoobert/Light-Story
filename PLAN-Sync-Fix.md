# PLAN-Sync-Fix: Kế Hoạch Triển Khai Đồng Bộ Xóa Dữ Liệu (Supabase ↔ Cloudflare R2)

## 1. Mục Tiêu Thực Thi (Execution Goals)
Hiện thực hóa giải pháp được Hội đồng Kỹ thuật Aggressive Council (Code Reviewer, Security Auditor, Test Engineer) thông qua và đã được đặc tả trong `SPEC-Sync-Fix.md`.

---

## 2. Danh Sách Các Bước Triển Khai Chi Tiết (Task Breakdown)

### Task 1: Supabase Webhook Schema & Migration Contract
- **Mục tiêu**: Cập nhật Zod schema tiếp nhận payload từ Supabase Database Webhook và tạo migration trigger mẫu cho PostgreSQL.
- **Tệp chỉnh sửa / tạo mới**:
  - `frontend/src/lib/schemas/webhook.ts`: Bổ sung `old_record`, `record`, kiểu union `type: 'INSERT' | 'UPDATE' | 'DELETE'`.
  - `backend-supabase/supabase/migrations/20261105000003_r2_sync_webhook.sql`: Tạo trigger audit/webhook mẫu thông báo sự kiện xóa trên `stories` và `chapters`.
- **Lệnh xác thực**: `npm --prefix frontend run typecheck`

### Task 2: Shared R2 S3 Client Enhancements (S3 Primitives & Safe Prefix Guard)
- **Mục tiêu**: Bổ sung các primitives xóa an toàn (`deleteObject`, `deleteObjectsByPrefix` có xử lý phân trang > 1.000 keys) và bộ lọc regex an toàn chống full-bucket wipe.
- **Tệp chỉnh sửa**:
  - `frontend/src/lib/r2/s3.ts`:
    - Thêm `deleteObject(bucket, key): Promise<void>`.
    - Thêm `deleteObjectsByPrefix(bucket, prefix): Promise<{ deletedCount: number }>`.
    - Thêm `validateSafeDeletePrefix(prefix: string): boolean`.
    - Thêm `extractR2KeyFromUrl(url: string | null | undefined): string | null`.
  - `workers/kv-worker/src/utils/r2-keys.ts`:
    - Thêm regex validator `isValidPrefixForDeletion(prefix)`.
- **Lệnh xác thực**: `npx --prefix packages/sdk tsc --noEmit && npx --prefix workers/kv-worker tsc --noEmit`

### Task 3: Webhook Route Handler & Cloudflare Worker Edge Security
- **Mục tiêu**: Hoàn thiện logic xử lý sự kiện `DELETE` trong Webhook Route với đầy đủ lớp phòng thủ an ninh (HMAC fail-closed, Timestamp Replay Check, Safe Prefix Validation).
- **Tệp chỉnh sửa**:
  - `frontend/src/app/api/webhooks/supabase/route.ts`:
    - Tích hợp kiểm tra `x-supabase-timestamp` (dung sai 5 phút).
    - Dispatch sự kiện `DELETE` cho bảng `stories`: Xóa cover và purge prefix `chapters/${storyId}/`.
    - Dispatch sự kiện `DELETE` cho bảng `chapters`: Xóa prefix `chapters/${storyId}/chapter-${chapterNumber}/`.
    - Đảm bảo tính Idempotent và fail-safe logging.
  - `workers/kv-worker/src/routes/admin.ts`:
    - Thắt chặt kiểm tra `/admin/r2/cleanup` bằng `isValidPrefixForDeletion`.
- **Lệnh xác thực**: `npm --prefix frontend run typecheck`

### Task 4: Unit & Integration Testing
- **Mục tiêu**: Viết bộ test suite bao phủ 100% các kịch bản xóa, bảo mật và edge cases.
- **Tệp chỉnh sửa / tạo mới**:
  - `frontend/src/lib/r2/s3.test.ts`: Unit tests cho `deleteObject`, `deleteObjectsByPrefix`, phân trang > 1000 keys, `validateSafeDeletePrefix`, `extractR2KeyFromUrl`.
  - `frontend/src/__tests__/tier2/f_api_webhooks.test.ts`: Integration tests cho `DELETE stories`, `DELETE chapters`, chữ ký sai, timestamp hết hạn, prefix traversal, idempotency.
  - `workers/kv-worker/src/__tests__/r2-keys.test.ts`: Unit test kiểm tra regex an toàn.
- **Lệnh xác thực**: `npx vitest run --root frontend src/__tests__/tier2/f_api_webhooks.test.ts src/lib/r2/s3.test.ts`

### Task 5: Preview, Build & Doctor Shield Verification
- **Mục tiêu**: Kiểm tra build và chạy toàn diện 18/18 checks của Doctor Shield.
- **Lệnh thực thi**:
  - `npm --prefix frontend run build` (hoặc `preview`)
  - `npm run doctor` (Đạt 18/18 checks PASS 100%)

### Task 6: Code Simplification & Review
- **Mục tiêu**: Tinh giản code theo chuẩn Ponytail (loại bỏ abstraction thừa, code gọn gàng, trong sáng).
- **Lệnh xác thực**: `git diff` rà soát tự động.

### Task 7: Git Commit & Push Preview
- **Mục tiêu**: Commit đúng chuẩn Conventional Commit và push lên nhánh `preview`.
- **Lệnh thực thi**:
  - `git commit -m "fix(storage): implement resilient webhook-based r2 deletion sync and safety guards"`
  - `git push origin preview`
