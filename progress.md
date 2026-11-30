# PROGRESS — Sprint 1 (tags-drift view + migration framework)
HARNESS: three-agent-harness · REPO: Light-Story · BRANCH: fix/tags-drift-migration-framework (base preview@43bc6f5)
BAR (Huy duyệt): 10/10 chức năng · 8/10 design · 8/10 code · 0 bug P0/P1
CI run: 46429338570 (Supabase Database Tests, pushed 2026-11-30T13:31Z)

## Sprint 1 — status: GENERATOR done · EVALUATOR in-flight
DONE (bằng chứng):
- Migration 20261130000001_stories_with_tags_view.sql + .down.sql (additive, view + RLS invoker + policy mirror)
- Comic detail page + worker /stories list & count → query view; tag filter `like` on text[]
- production.yml: `db push` → `supabase migration up` (tracked/schema_migrations); drift = hard fail (xóa 2 dòng `repair || true`)
- ci.yml: gate "Migration hygiene" (down-file required for migrations > 20261120 + ledger present)
- Removed dead: apply_migrations.sh/.ps1 (endpoint /rpc/sql không tồn tại), migrate_story_tags.ts (query cột đã drop, 0 tham chiếu)
- Ledger: Agent_system/docs/MIGRATION-LOG.md (canonical) + pointer migrations/MIGRATION-LOG.md

EVALUATOR (đo thật, chưa đoán):
- PASS  worker `tsc --noEmit` -> exit 0
- PASS  frontend `tsc --noEmit` (tsc 7.0.2 local) -> exit 0, 0 error ở comicId/stories_with_tags
- PASS  worker vitest: 18 files, 166/166 tests (715ms)
- CI run 46429338570 (lần 1) FAILED at step "Install Supabase CLI" — Node/npm 'missing' — BEFORE any migration step. NOT my change: I never touched supabase-tests.yml (diff proves it); this same workflow passed 8× in last 5 days (11-29/11-28/11-26/11-23). Runner/setup flake → RE-RUN (in_progress).
- PENDING  SQL-on-Postgres: CI `supabase db reset` (chạy migration) + `test db` + rls-integration  <- rerun of 46429338570
- NOTE  live-prod "tags=400" test ban đầu INVALID (worker route bỏ qua param select=; luôn chạy query cố định của nó). Không dùng làm bằng chứng.

OPEN (chờ CI / cần Huy):
- O1: CI Supabase-DB-Tests conclusion (view tạo OK, RLS anon-only ongoing/completed, seed rows) — đang poll
- O2: live-prod verify sau khi merge→main→Deploy (T5 curl worker API 200 + tags array) — token CI secrets, Pixi curl read-only (đã duyệt #1=yes)
- O3: prod hiện trả mọi read rỗng (categories cũng []) — nghi RLS anon hoặc DB trống; cần key hợp lệ (CI có) để xác định. KHÔNG bịa.

## Rollback
- Code: branch chưa merge → vô hiệu. Đã merge → git revert <merge-sha>.
- Migration: 20261130000001_stories_with_tags_view.down.sql (drop view) — additive nên an toàn.
