# MIGRATION LEDGER — canonical location: **Agent_system** repo (Huy's decision 2026-11-30)
# Canonical ledger: github.com/Heizdoobert/Agent_update_smart_working → docs/MIGRATION-LOG.md
# This pointer exists so the CI gate in Light-Story ci.yml (job `backend-supabase`, step
# "Migration hygiene") has a stable file to check at the migrations root.

## House rules (enforced by CI since 20261130)
1. One migration = one timestamped file `NNNNNNNNNNNNNN_name.sql` + mandatory `NNNNNNNNNNNNNN_name.down.sql` (baseline: migrations after 20261120).
2. Every migration gets a row in the canonical ledger (Agent_system/docs/MIGRATION-LOG.md): date | migration | ticket | author | blast radius | verified | rollback.
3. Deploy path = `supabase migration up` (tracked, recorded in `schema_migrations`). `supabase db push` is FORBIDDEN against production — it applies an untracked diff.
4. Never edit a committed migration — add a new one (expand → backfill → contract).

## Light-Story migrations (this repo)
| date | migration | purpose | down |
|---|---|---|---|
| 2026-11-30 | 20261130000001_stories_with_tags_view | view `stories_with_tags` (tags text[] from story_tags) + RLS; additive | .down.sql |
| 2026-12-03 | 20261203000001_harden_user_reading_progress_idor | IDOR guard on get_user_reading_progress (conflict-audit 6d/6e/6l) | Pixi | 1 fn (create or replace, no data) | local pg + CI fresh-stack | rollback/20261203000001_harden_user_reading_progress_idor.sql |
