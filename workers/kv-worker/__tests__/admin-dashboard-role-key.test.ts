import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/utils/infra', () => ({ getInfrastructurePayload: vi.fn(async () => null) }));

import { handleAdminRequest } from '../src/routes/admin';
import { l1Cache as l1 } from '../src/middleware/cache';
import { fakeKV } from '../src/__tests__/helpers/fake-kv';

function createEnv(kv: ReturnType<typeof fakeKV>): Env {
  return {
    APP_KV: kv,
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'test-anon-key',
  } as unknown as Env;
}

const summaryPayload = {
  stories: [{ id: 's1', title: 't' }],
  stats: { totalStories: 1, totalChapters: 0, activeStories: 1, totalViews: 0 },
  recentSettingsChanges: [{ id: 'c1', action: 'update', actor_email: 'alice@example.com' }],
};

describe('admin dashboard role-tier cache key (F1/PII)', () => {
  let kv: ReturnType<typeof fakeKV>;
  const realFetch = globalThis.fetch;

  beforeEach(() => {
    kv = fakeKV();
    l1.clear();
    // The summary RPC returns PII-bearing rows; everything else (engagement,
    // infra) fails so the route takes its null/fallback paths deterministically.
    globalThis.fetch = vi.fn(async (input: any) => {
      const u = String(input);
      if (u.includes('get_admin_dashboard_summary')) {
        return new Response(JSON.stringify(summaryPayload), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('nf', { status: 500 });
    }) as any;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = realFetch;
    l1.clear();
  });

  it('caches under a superadmin-scoped key (unmasked email in payload)', async () => {
    const env = createEnv(kv);
    const req = new Request('http://x/admin/analytics/dashboard?timeRange=30d', {
      method: 'GET',
      headers: { 'x-user-role': 'superadmin' },
    });
    const res = await handleAdminRequest(req, env, null, '/admin/analytics/dashboard');
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    // Superadmin sees the raw email (masking is skipped for superadmin).
    expect(body.recentSettingsChanges[0].actor_email).toBe('alice@example.com');

    // The cached key is role-scoped to the superadmin tier.
    const keys = [...kv.store.keys()];
    expect(keys.some((k) => k.includes('overview:raw:30d'))).toBe(true);
    expect(keys.some((k) => k.includes('overview:masked:30d'))).toBe(false);
  });

  it('caches under a distinct admin-scoped key (masked email) — does NOT reuse the superadmin entry', async () => {
    const env = createEnv(kv);
    // Seed a superadmin-tier entry first (as if a superadmin read it).
    const raw = new Request('http://x/admin/analytics/dashboard?timeRange=30d', {
      method: 'GET', headers: { 'x-user-role': 'superadmin' },
    });
    await handleAdminRequest(raw, env, null, '/admin/analytics/dashboard');
    l1.clear(); // force the admin read to consult KV, not L1

    const admin = new Request('http://x/admin/analytics/dashboard?timeRange=30d', {
      method: 'GET', headers: { 'x-user-role': 'admin' },
    });
    const res = await handleAdminRequest(admin, env, null, '/admin/analytics/dashboard');
    const body = (await res.json()) as any;
    // Admin MUST receive the masked email, never the superadmin's unmasked payload.
    expect(body.recentSettingsChanges[0].actor_email).toBe('ali***@example.com');

    // A second, admin-scoped key now exists alongside the superadmin one.
    const keys = [...kv.store.keys()];
    expect(keys.some((k) => k.includes('overview:masked:30d'))).toBe(true);
    expect(keys.some((k) => k.includes('overview:raw:30d'))).toBe(true);
  });
});
