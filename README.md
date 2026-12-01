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
