# Light-Story Workspace

Monorepo (npm workspaces): Next.js 15 frontend, Cloudflare Workers gateway
(`workers/kv-worker`), and shared packages (`packages/*`).

## Development

All commands run from the repository root.

### 1. Install dependencies

```bash
npm install
```

### 2. Verify the code base

```bash
npm run lint        # lint all workspaces
npm run typecheck   # type-check all workspaces
```

Run tests (per package):

```bash
npm --prefix packages/sdk test
npm --prefix packages/ui test
npm --prefix frontend run test:run
```

### 3. Build & run locally

```bash
npm run build   # build the frontend
npm run dev     # start the Next.js dev server (App Router)
```

### 4. Environment variables (local dev & CI)

Create a `.env.local` (or export) with the following keys:

```text
NEXT_PUBLIC_SITE_URL=https://lightstory.app
NEXT_PUBLIC_GATEWAY_URL_PRODUCTION=https://kv-worker.hhhuygiau.workers.dev
CLOUDFLARE_API_TOKEN=<your-token>   # required for the Deploy job
SUPABASE_ACCESS_TOKEN=<optional-token>
```

### 5. Quick sanity test

After a successful build, confirm the production worker is reachable:

```bash
curl -sf "https://kv-worker.hhhuygiau.workers.dev/api/stories?page=1&limit=5" && echo "OK"
```

### 6. CI / CD

The production pipeline is `.github/workflows/production.yml`
(jobs: `Lint Build Test` → `Deploy`).

```bash
gh run list --workflow production.yml --branch main    # recent runs
gh workflow run production.yml                          # trigger manually (optional)
```

## Release process

`main` deploys to production on every merge — **do not push to `main`
unless it is ready to ship.** A release is a version tag that captures the
state of `main` and publishes a GitHub Release.

1. **Ship to dev/prod** — merge the PR to `main`. CI runs
   `Lint Build Test` → Supabase migrations → `wrangler deploy` → smoke test.
   Production is now live.
2. **Bump the version** — update `version` in **all three** of
   `package.json`, `frontend/package.json`, `workers/kv-worker/package.json`
   to the next semver, and add a `## [X.Y.Z]` section to `CHANGELOG.md`.
   Commit as `chore(release): bump version to vX.Y.Z and update changelog`.
3. **Tag** — create and push an annotated tag on that commit:
   ```bash
   git tag -a vX.Y.Z -m "Release vX.Y.Z: <one-line summary>"
   git push origin vX.Y.Z
   ```
4. **Release CI** — `.github/workflows/release.yml` fires on the tag:
   it verifies the tag version matches all three `package.json` versions and
   that the tagged commit is on `main`, then publishes the GitHub Release
   (notes auto-extracted from `CHANGELOG.md`) and notifies Discord on failure.

A mismatching or off-`main` tag **fails the pipeline** — it does not publish.

## Packages

- **`@light-story/sdk`** (`packages/sdk`): isomorphic client for the gateway APIs,
  media storage, offline reader state, and formatters.
  Docs: [overview](packages/sdk/docs/index.md) ·
  [gateway clients](packages/sdk/docs/gateway-clients.md) ·
  [storage](packages/sdk/docs/storage.md) ·
  [reader state](packages/sdk/docs/reader-state.md) ·
  [formatters](packages/sdk/docs/formatters.md)
- **`@light-story/ui`** (`packages/ui`): Ant Design v5 components.
- **`@light-story/support-utility`** (`packages/support-utility`): in-process
  issue tracking, diagnosis, and support helpers.
- **`@light-story/ci-sdk`** (`packages/ci-sdk`): CI helper library.
- **`@light-story/api-types`** (`packages/api-types`): generated API types.
- **`light-story-worker`** (`workers/kv-worker`): Cloudflare Workers gateway
  (REST API, cache layer, Supabase storage).
