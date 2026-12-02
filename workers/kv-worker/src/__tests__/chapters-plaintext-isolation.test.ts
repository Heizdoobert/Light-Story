import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleComicsRequest } from '../routes/comics';
import { l1Cache } from '../middleware/cache';
import { encryptField } from '../utils/encryption';
import { fakeKV } from './helpers/fake-kv';

// F-A (P0): the CACHED chapter list must not carry chapter `content` —
// neither in the response body nor in the L1/KV cache layers. Content is
// only decrypted on the per-chapter (uncached) path.
const ENC_KEY = 'test-enc-key-test-enc-key-test-enc';
const COMIC_ID = 'a0000000-0000-0000-0000-000000000042';

function envWith(kv: KVNamespace): Env {
  return {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    APP_KV: kv,
    ENC_KEY,
  } as unknown as Env;
}

afterEach(() => {
  vi.unstubAllGlobals();
  l1Cache.clear();
});

describe('F-A: cached chapter list must never hold plaintext content', () => {
  it('omits content from the response body AND from every cache layer', async () => {
    const kv = fakeKV();
    const env = envWith(kv);
    const plaintext = 'Secret chapter prose that must not leave the worker.';
    const encrypted = await encryptField(plaintext, ENC_KEY);

    let upstreamCalls = 0;
    vi.stubGlobal(
      'fetch',
      async (url: string | URL | Request) => {
        const urlStr = url.toString();
        // The list endpoint must stop selecting content; assert the request
        // itself no longer asks for it.
        expect(urlStr).not.toMatch(/select=[^&]*\bcontent\b/);
        upstreamCalls++;
        return Response.json([
          {
            id: 'c-1',
            story_id: COMIC_ID,
            chapter_number: 1,
            title: 'Chapter One',
            content: encrypted, // upstream WOULD return it if asked
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ]);
      },
    );

    const req = new Request(`https://gateway.test/api/comics/${COMIC_ID}/chapters`);
    const res = await handleComicsRequest(req, env, null, `/comics/${COMIC_ID}/chapters`);
    expect(res?.status).toBe(200);

    const body = (await res!.json()) as any[];
    expect(Array.isArray(body)).toBe(true);
    expect(body[0].id).toBe('c-1');
    expect(body[0].title).toBe('Chapter One');
    // The leak, precisely: no plaintext in the body…
    expect(JSON.stringify(body)).not.toContain(plaintext);
    // …and none ever written to KV (the persistent layer).
    const kvDump = JSON.stringify(Array.from(kv.store.values()));
    expect(kvDump).not.toContain(plaintext);
    // …nor into the in-memory L1.
    const l1Value = l1Cache.get<unknown>(`cache:chapters:${COMIC_ID}`);
    expect(JSON.stringify(l1Value)).not.toContain(plaintext);

    // Cache still works (metadata is cached, second call is served from cache).
    const second = await handleComicsRequest(req, env, null, `/comics/${COMIC_ID}/chapters`);
    expect(second?.status).toBe(200);
    expect(await second!.json()).toEqual(body);
    expect(upstreamCalls).toBe(1);
  });

  it('still decrypts content on the per-chapter (uncached) endpoint', async () => {
    const kv = fakeKV();
    const env = envWith(kv);
    const plaintext = 'Readable by the reader on the singular path.';
    const encrypted = await encryptField(plaintext, ENC_KEY);
    const CHAPTER_ID = 'b0000000-0000-0000-0000-000000000077';

    vi.stubGlobal(
      'fetch',
      async () => Response.json([{ id: CHAPTER_ID, title: 'Ch', content: encrypted }]),
    );

    const req = new Request(`https://gateway.test/api/comics/${COMIC_ID}/chapters/${CHAPTER_ID}`);
    const res = await handleComicsRequest(req, env, null, `/comics/${COMIC_ID}/chapters/${CHAPTER_ID}`);
    expect(res?.status).toBe(200);
    const item = (await res!.json()) as any;
    expect(item.content).toBe(plaintext);
    // …and it is NOT cached (singular endpoint writes nothing to KV).
    expect(Array.from(kv.store.values()).join('')).not.toContain(plaintext);
  });
});
