import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { incrementStoryView } from '../src/counters';
import { fakeKV } from '../src/__tests__/helpers/fake-kv';

function createEnv(kv: ReturnType<typeof fakeKV>): Env {
  return {
    APP_KV: kv,
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'test-anon-key',
  } as unknown as Env;
}

const okRpc = () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('view counter threshold flush (F2/W2)', () => {
  let kv: ReturnType<typeof fakeKV>;
  let env: Env;
  const realFetch = globalThis.fetch;

  beforeEach(() => {
    kv = fakeKV();
    env = createEnv(kv);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = realFetch;
  });

  it('on RPC success, flushes the exact delta and clears the counter', async () => {
    await kv.put('view:story-x', '999'); // one more increment hits the 1000 threshold
    const fetchSpy = vi.fn(async () => okRpc());
    globalThis.fetch = fetchSpy as any;

    const res = await incrementStoryView(env, 'story-x');
    expect(res.status).toBe(200);
    expect((await res.json()) as any).toMatchObject({ success: true, synced: 1000 });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/rest/v1/rpc/increment_story_views');
    expect(JSON.parse((init as any).body)).toEqual({ story_id_param: 'story-x', inc: 1000 });

    // Counter reset so subsequent views rebuild from 1 (no double-send next threshold).
    expect(await kv.get('view:story-x')).toBe(null);
  });

  it('on RPC failure, restores the counter so cron syncViews re-flushes (no lost views)', async () => {
    await kv.put('view:story-y', '999');
    const fetchSpy = vi.fn(async () => new Response('boom', { status: 500 }));
    globalThis.fetch = fetchSpy as any;

    const res = await incrementStoryView(env, 'story-y');
    expect(res.status).toBe(200);
    expect((await res.json()) as any).toMatchObject({ success: true, synced: 1000 });

    // Failed flush must NOT leave the counter empty: it is restored to the flushed
    // value so the scheduled cron sync can retry it instead of dropping 1000 views.
    // (fakeKV.get JSON-parses the stored string, so 1000 comes back as a number.)
    expect(Number(await kv.get('view:story-y'))).toBe(1000);
  });

  it('does not clobber a fresh increment that lands in the delete-to-restore window', async () => {
    await kv.put('view:story-z', '999');
    globalThis.fetch = vi.fn(async () => new Response('boom', { status: 500 })) as any;
    // A concurrent increment lands AFTER our reset, before the RPC returns.
    // Inject it exactly at the reset (delete) step, which is the real race window.
    kv.delete = vi.fn(async () => {
      kv.store.set('view:story-z', '1'); // fresh concurrent view
    }) as any;

    await incrementStoryView(env, 'story-z');
    // The restore guard saw the fresh value (1) and did NOT overwrite it with the
    // stale 1000 — otherwise the concurrent view's delta would be double-counted.
    // (fakeKV.get JSON-parses the stored string, so 1 comes back as a number.)
    expect(Number(await kv.get('view:story-z'))).toBe(1);
  });
});
