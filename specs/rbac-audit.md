# Spec: Light-Story RBAC audit and regression verification

**Author:** Codex with user-confirmed intent
**Date:** 2026-11-29
**Status:** Approved
**Reviewers:** Project owner
**Baseline:** 03da33c8949da83a3ea34f42e6db464b8cb6a91b
**Approval:** After reviewing the specification and revised plan, the user invoked incremental-implementation to execute the RBAC work. Execution proceeds in bounded, verified slices. The settings admin-versus-superadmin conflict remains blocked; production testing and deployment remain excluded.

## Context

The owner wants evidence that Light-Story enforces its intended permissions across frontend actions/routes, the Cloudflare Worker gateway, and Supabase RLS. The confirmed outcome includes fixing confirmed bypasses, adding regression tests, verifying deployed preview with controlled accounts/data using Postman and Cloudflare, and reporting the evidence in chat through the AHE harness.

The baseline adds 32 frontend policy cases. Historical evidence records 60 passing frontend security cases and a prior Worker baseline of 192 passing cases. These counts describe bounded suites at their recorded snapshots; they do not establish application-wide RBAC coverage or deployed enforcement. See frontend/src/__tests__/security/rbac-policy.test.ts and the local .agent/ahe/rbac-frontend-increment/report.md.

Current sources disagree about settings: frontend/src/lib/security/permission.ts and backend-supabase/docs/rls-policies.md permit admin/superadmin settings writes, while workers/kv-worker/src/routes/admin.ts restricts non-public site-settings access to superadmin. The audit must expose this discrepancy before changing permissions. The production workflow and frontend example configuration reference the production gateway; a preview Git branch alone does not prove isolated preview infrastructure.

Discovery provenance: AHE task 557c596a5778499fa7cbff8b35331f7e stopped with budget_exhausted at 30 decisions (874102 request bytes); its main role was isolated in session 74e2f5e0973d4df0b45a8d65f2321311. Token usage was unavailable, no child sessions or acceptance checks completed, and no product files were changed by the task. Its report is .agent/ahe/sessions/557c596a5778499fa7cbff8b35331f7e/report.md. Native read-only source inspection supplemented the draft; complete discovery is an acceptance obligation, not a completed claim. Spec-format validation is separate from authorization verification.

## Functional Requirements

- FR-1: The audit MUST enumerate every discovered authorization-bearing frontend action/route, Worker operation (including legacy aliases and bootstrap promotion), database table policy, storage policy, and privileged RPC in a versioned permission matrix with source references.
- FR-2: Each matrix operation MUST have an independent expected decision for anonymous, user, employee, admin, superadmin, unknown role, and applicable internal-service identities; ownership-dependent operations MUST distinguish self from another user.
- FR-3: Frontend privileged actions MUST derive identity from the verified session and trusted app metadata; mutable user metadata and supplied identity headers MUST NOT grant access.
- FR-4: Worker authorization MUST verify credentials before trusted role resolution or privileged effects and MUST discard client-supplied identity headers before injecting verified identity downstream.
- FR-5: Protected operations MUST deny missing/invalid identity and authenticated identities lacking the operation's grant before protected reads, writes, storage access, or cache invalidation.
- FR-6: Direct database access MUST enforce published-content visibility, self-owned records, staff content permissions, and privileged role/RPC boundaries using the effective migration chain, independently of service-key gateway success.
- FR-7: The audit MUST turn each reproducible confirmed bypass into a regression test that fails on the vulnerable behavior, apply the minimum compatible fix, and verify the corrected behavior plus relevant regressions.
- FR-8: Live checks MUST use a verified preview origin and isolated backing resources, controlled accounts, run-owned fixtures, a scoped cleanup list, and redacted evidence through Postman/Cloudflare capabilities available to the session.
- FR-9: The report MUST compute the agreed finite-case score, preserve blocked/untested/failed cases in its denominator, and prevent a passing verdict while any confirmed bypass remains unresolved.
- FR-10: The audit MUST record AHE task/role evidence, source revision or content hashes, commands, check outcomes, artifact locations, and available usage; unknown usage MUST remain unavailable.
- FR-11: Conflicting policy expectations MUST be recorded as blocked decisions; implementation MUST NOT silently widen grants. Specifically, settings access stays unchanged pending owner resolution of admin versus superadmin privileges.
- FR-12: The final report MUST be posted in this conversation with findings, fixes, residual gaps, mathematical inputs, and clickable evidence references.

### Policy basis and inventory rules

| Operation family | Expected policy basis | Required distinction |
|---|---|---|
| Staff content actions | employee, admin, superadmin | Published/draft reads; create/update/delete/bulk and aliases |
| Settings and ads | Frontend permits admin/superadmin | Site-settings conflict is blocked; do not infer all ads use identical policy |
| User/role management and audit reads | superadmin | Creation/deletion, valid role values, self-promotion and RPC paths |
| Personal profiles/likes | Authenticated owner | Self versus other; role fields are not self-editable privileges |
| Public content | Anonymous published read | Draft/private visibility, writes, cache separation |
| Internal route access | Valid configured service credential on explicit routes | Missing/wrong secret; no general service-role assumption |
| Initial promotion | Explicit first-admin bootstrap exception in source | Existing staff, unavailable count, repeated/concurrent requests |

Discovery expands the matrix, not the product scope. Every new operation is classified before execution. Existing behavior is evidence, not automatically the intended policy. Unclear operations remain blocked until resolved. The matrix MUST NOT be reduced after failures to improve its score.

## Non-Functional Requirements

- NFR-1: Security evidence MUST contain zero usable passwords, bearer tokens, API keys, service credentials, or sensitive user payloads.
- NFR-2: The run MUST make zero test requests to production and zero fixture writes outside verified isolated preview/test resources. If isolation cannot be proved, live cases are blocked.
- NFR-3: Every required case MUST have exactly one terminal status: passed, failed, blocked, or untested, with a stable ID and evidence or a specific blocking reason; automated reconciliation MUST find zero missing or duplicate IDs.
- NFR-4: All applicable frontend security tests, the complete Worker unit suite, and both TypeScript checks MUST exit 0 at the final tested revision. Every new bypass regression MUST demonstrate red and green results. Existing passing tests need no artificial red phase.
- NFR-5: Unit checks MUST run under configured AHE isolation, named checks, budgets, and role routing without model fallback or self-approved permissions.
- NFR-6: Live execution MUST cap concurrency at 1, initial attempts at 1 per case, and request timeout at 30 seconds; at most 1 retry is permitted for a recorded transport failure, never for an authorization denial. Load/performance benchmarking is excluded.
- NFR-7: Cleanup MUST account for 100% of created fixture IDs; leftovers or unavailable cleanup MUST be reported explicitly and prevent a complete-run verdict.

## Acceptance Criteria

### AC-1: Complete operation inventory (FR-1, FR-2; NFR-3)
Given the baseline and all discovered entry points, When the audit enumerates source guards and effective policies, Then each operation and alias has a stable ID, source, expected grants, ownership variants, and a mapped local/live/database test obligation or explicit blocked reason.

### AC-2: Frontend trust boundaries (FR-3, FR-5)
Given each applicable role and absent, malformed, errored, or user-metadata-only identities, When the real action/route guard and representative operation run, Then the expected identity/role decision is asserted and every denied operation makes zero protected transport/cache calls.

### AC-3: Worker entry-point verification (FR-4, FR-5)
Given missing, malformed, expired, future-valid, forged, wrong-project tokens and spoofed identity headers, When requests enter the actual Worker dispatcher, Then protected operations deny access without privileged effects, and a valid request propagates only its verified identity. Handler-only tests do not satisfy dispatcher obligations.

### AC-4: Role and operation decisions (FR-2, FR-5)
Given each unblocked matrix grant and denial, When the real handler executes with controlled dependency responses, Then the exact documented response contract and protected effect count match the independent expectation, including aliases, audit reads, role management and bootstrap promotion.

### AC-5: Database isolation (FR-6)
Given an isolated database using the effective migrations and separate owner/non-owner/staff identities, When direct reads, writes, role updates and privileged RPC calls run without an unintended service-key bypass, Then published visibility, ownership and privileged grants match the matrix. Missing database access produces blocked cases rather than inferred passes.

### AC-6: Reproduced and repaired bypasses (FR-7; NFR-4)
Given a confirmed unauthorized grant or protected effect, When the regression runs against vulnerable and corrected behavior, Then preserved evidence shows the relevant assertion failing before the fix and passing afterward, and all required applicable regression/type checks exit 0.

### AC-7: Deployed preview verification (FR-8; NFR-1, NFR-2, NFR-6, NFR-7)
Given verified preview host, backend/bucket isolation, deployment revision, controlled role accounts and run-owned fixtures, When Postman requests exercise the live matrix and Cloudflare inspects deployment/configuration evidence, Then results are associated with that deployment, sanitized, bounded, and cleaned up. An absent prerequisite blocks dependent cases before requests.

### AC-8: Honest mathematical evidence (FR-9; NFR-3)
Given a frozen case manifest with N required obligations and counts P, F, B, U, When the report is generated, Then N = P + F + B + U and score = 100 * P / N, displayed to two decimals; N = 0 yields unmeasured, never 100%. Retries and duplicate assertions do not increase N or P.

### AC-9: Harness provenance (FR-10; NFR-5)
Given an executed audit increment, When its results are reviewed, Then evidence identifies AHE task/role sessions, actual status, revision/hash, exact checks and available usage; failed or incomplete child execution is disclosed.

### AC-10: Policy discrepancy handling (FR-11)
Given the current settings policy conflict or another unresolved grant, When its cases are evaluated, Then they remain blocked and count as zero in the numerator until the owner resolves the policy and the spec/matrix is updated before implementation.

### AC-11: Report delivery (FR-12; NFR-1, NFR-7)
Given completed or blocked execution, When reporting to the owner here, Then the report lists concrete findings/fixes, required and terminal counts, remaining bypasses, cleanup results, limits and clickable artifacts without exposing credentials or claiming application security from a suite pass rate.

### AC-12: External dependency failures (FR-4, FR-5, FR-8; NFR-1, NFR-2, NFR-6)
Given each EC-1 through EC-8 condition below, When its relevant case is executed or prerequisites are checked, Then authorization fails closed where applicable, no unintended protected effect occurs, and dependency/tool unavailability is recorded as blocked with sanitized evidence rather than a passing authorization result.

### Scoring and verdict contract

An obligation is one uniquely identified environment/layer, operation, identity/trust variant and ownership condition with an independent expected decision. A local pass cannot stand in for a deployed or database obligation. The initial matrix is frozen and hashed before execution; later discoveries are appended with a new version and reconciled counts. There is no numerical whole-application claim until discovery is closed and all obligations are enumerated.

Report local, preview and database P/F/B/U/N subtotals, their combined score, and a separate suite pass rate. A PASS verdict requires P = N > 0, zero unresolved confirmed bypasses, all NFR-4 checks passing and complete fixture cleanup. Otherwise the verdict is FAIL when failures/bypasses exist, or INCOMPLETE when only blocked/untested obligations or prerequisites remain. A bypass subsequently fixed remains in the findings history and is marked resolved with regression evidence.

## Edge Cases

- EC-1: Session provider rejects, times out, or returns a user plus an error: deny protected access; never convert an auth failure to a staff identity.
- EC-2: JWKS fetch fails, key rotates, key is missing, algorithm/project mismatches, or token is malformed: no privileged role lookup/cache mutation based on unverified claims; fail closed and preserve sanitized evidence.
- EC-3: Supabase/profile/RPC/bootstrap-count dependency returns 5xx, malformed data, missing counts, or stale role data: never grant promotion on uncertainty; test role-cache expiry at its configured boundary and do not claim immediate revocation unless specified.
- EC-4: R2/KV/cache dependency fails or contains prior privileged output: deny unauthorized access before touching protected storage, and test that a lower privilege request cannot receive cached privileged data.
- EC-5: Postman/Cloudflare connection, account access or deployment metadata is unavailable: block live obligations; never use production URLs as fallback.
- EC-6: Database tooling, isolated database or required test identities is unavailable: block direct-RLS cases; a service-key query is not evidence that RLS protects an ordinary user.
- EC-7: Fixture cleanup fails or the target is not run-owned: do not delete unrelated data; record leftovers and block complete-run verdict.
- EC-8: AHE provider/check execution stops, exceeds its budget, or returns partial output: retain actual status and verified evidence only; do not infer success or switch models automatically.

## API Contracts

The audit preserves existing public contracts. It adds no production endpoint. The operation manifest expands these observed examples to every discovered route; an unresolved contract is blocked before its test is implemented.

| Observed surface | Request | Success contract | Denial contract |
|---|---|---|---|
| POST /api/admin/categories | JSON category payload and verified bearer identity | Existing route-defined 2xx; record exact body from source in matrix | Worker JSON envelope, 401 invalid/missing auth or 403 insufficient role |
| POST /api/admin/profiles | Role-update action payload with target UUID/role | Existing route-defined 2xx | 403 non-superadmin; 400 invalid target/role |
| POST /api/admin/users | Existing create/delete action payload | Existing route-defined 2xx | 403 non-superadmin |
| POST /api/admin/promote | Verified identity; existing bootstrap request contract | Existing success envelope when legitimate empty bootstrap state is proven | 401 unauthenticated, 403 staff already exist, 503 upstream count unavailable |
| GET /api/admin/site-settings | Existing query parameters including scope | Existing route-specific shape | Non-public admin grant disputed; classify blocked until resolved |
| Frontend requireRouteAuthorization | Existing NextRequest and allowedRoles options | Requester identity result | Default HTTP 401/403 with `{ error: string }`; explicit route overrides recorded |
| Frontend category actions | Existing validated action arguments | ActionResult with operation data | ActionResult with success=false and sanitized error; denied operation has no transport/cache effect |

```typescript
interface WorkerFailure {
  success: false;
  error: { code: string; message: string; requestId?: string };
  timestamp?: string;
  correlationId?: string;
}
interface RouteFailure { error: string }
interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
  details?: unknown;
  requestId?: string;
}
interface PermissionCase {
  id: string;
  requirementIds: string[];
  source: string;
  layer: 'frontend' | 'worker' | 'database';
  environment: 'isolated-local' | 'preview';
  operation: string;
  identityVariant: string;
  ownership: 'self' | 'other' | 'not-applicable';
  expected: 'allow' | 'deny' | 'policy-blocked';
  expectedStatus?: number;
  expectedProtectedEffects?: number; // Required unless expected is policy-blocked.
  status: 'passed' | 'failed' | 'blocked' | 'untested';
  evidence: string[];
  blockingReason?: string;
}
```

The declared envelopes describe observed audited surfaces, not a promise that all legacy endpoints share one envelope. Case contracts must capture exact per-operation differences without changing APIs merely for test convenience. For policy-blocked cases, expected effects/status remain unresolved in the matrix and are never executed as allow cases.

## Data Models

No schema migration is proposed. Existing entities below define ownership/privilege subjects; inventory records exact table/column policy expressions from effective migrations before database execution.

| Entity | Field | Type | Constraints |
|---|---|---|---|
| Principal | userId | string or absent | Verified identity only; absence is anonymous |
| Principal | role | string or absent | App roles user/employee/admin/superadmin; unknown and internal identities separately classified |
| Profile | id / role | UUID / app role | Self-management cannot grant role mutation |
| Story/chapter | author/parent/status | Source-defined IDs and status | Published visibility and staff writes; owner rules from effective policies |
| Like | user_id / story_id | Source-defined IDs | Ordinary users affect only their own records |
| Site setting | key / value | Source-defined setting data | Public-read scope distinguished from privileged settings; conflicting grants blocked |
| Audit event | actor / operation | Source-defined fields | Reads superadmin; write actor integrity tested |
| Storage object | key / bucket | string | Preview isolation and run-owned fixture prefix required |
| PermissionCase | id / expectation / source | strings | Unique stable ID, independent oracle and source traceability |
| Case result | status / evidence / revision | enum / path list / string | Exactly one terminal status; no secret values |
| Run manifest | version / hash / N | string / SHA-256 / integer | Frozen before execution; append discoveries without deleting failures |
| Fixture | runId / resource / createdId / cleanup | strings and outcome | Controlled owner; every created fixture accounted for |
| Finding | caseId / impact / state / redGreenEvidence | strings and paths | Confirmed versus suspected separated; resolved requires regression evidence |

## Out of Scope

- OS-1: Production testing or deployment; only verified isolated preview and local resources are authorized.
- OS-2: Unrelated refactoring, new product features, UI redesign, dependency upgrades or performance/load testing; they do not establish the agreed RBAC outcome.
- OS-3: Broad penetration testing, credential harvesting, or testing third-party infrastructure outside the application's authorized boundaries.
- OS-4: Public API/schema redesign, new role hierarchy, or silent privilege expansion; disputed grants require owner resolution before changes.
- OS-5: A percentage-secure claim, inferred RLS enforcement, or mathematical confidence interval; the score measures enumerated case verification only.
- OS-6: New commit/push/deploy actions for this specification or later changes without applicable user authorization; the previous preview push is historical evidence.
