import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleStoriesRequest } from '../routes/stories';
import { handleComicsRequest } from '../routes/comics';
import { l1Cache } from '../middleware/cache';
import { fakeKV } from './helpers/fake-kv';

function envWith(kv: KVNamespace): Env {
  return { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon', APP_KV: kv } as unknown as Env;
}
afterEach(() => { vi.unstubAllGlobals(); l1Cache.clear(); });

/** Stub upstream so sbGetWithCount sees an array + a content-range total. */
function stubUpstream(rows: unknown[], total: number) {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(rows), {
    status: 200, headers: { 'Content-Type': 'application/json', 'Content-Range': `0-${rows.length - 1}/${total}` },
  }));
}

describe('GET /stories (unified pagination envelope)', () => {
  it('returns the standard envelope as a superset of { items, total }', async () => {
    const env = envWith(fakeKV());
    stubUpstream([{ id: 's1' }, { id: 's2' }], 42);

    const res = await handleStoriesRequest(new Request('https://g.test/api/stories?page=2&limit=20'), env, null, '/stories');
    const body: any = await res!.json();

    // Back-compat: existing consumers still read items + total.
    expect(body.items).toHaveLength(2);
    expect(body.total).toBe(42);
    // New unified metadata derived from total.
    expect(body).toMatchObject({ page: 2, limit: 20, has_more: true, next_page: 3, last_page: 3 });
  });

  it('clamps an oversized limit to the server max (100)', async () => {
    const env = envWith(fakeKV());
    stubUpstream([{ id: 's1' }], 1);
    const res = await handleStoriesRequest(new Request('https://g.test/api/stories?limit=99999'), env, null, '/stories');
    const body: any = await res!.json();
    expect(body.limit).toBe(100);
    expect(body.has_more).toBe(false);
  });
});

describe('GET /comics (unified pagination envelope)', () => {
  it('returns the standard envelope', async () => {
    const env = envWith(fakeKV());
    stubUpstream([{ id: 'c1' }], 5);
    const res = await handleComicsRequest(new Request('https://g.test/api/comics?limit=3'), env, null, '/comics');
    const body: any = await res!.json();
    expect(body).toMatchObject({ items: [{ id: 'c1' }], total: 5, limit: 3, has_more: true, next_page: 2, last_page: 2 });
  });

  it('sort=alphabet still orders by title ascending (behavior preserved)', async () => {
    const env = envWith(fakeKV());
    let seenQuery = '';
    vi.stubGlobal('fetch', async (input: any) => {
      const u = typeof input === 'string' ? input : input?.url ?? '';
      seenQuery = u;
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/0' } });
    });
    await handleComicsRequest(new Request('https://g.test/api/comics?sort=alphabet'), env, null, '/comics');
    expect(seenQuery).toContain('order=title.asc');
  });
});
