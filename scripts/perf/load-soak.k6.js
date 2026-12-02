import http from 'k6/http';
import { check, sleep } from 'k6';

// Load-1 soak (performance audit 2026-12-03): long, steady load to surface
// memory growth (L1 cache, rate-limiter ipStore) and connection stalls that
// a 3-minute gate run cannot show.
//
// Ceiling note: anon rate limit is 300 req/min per IP (rateLimitKV.ts) —
// 1 VU × 1 it/s × 3 req ≈ 180/min stays under it. For a true soak above the
// limit, run from multiple IPs (cloud k6) or against a staging env with a
// raised limit.
export const options = {
  vus: 1,
  duration: __ENV.DURATION || '30m',
  thresholds: {
    http_req_waiting: ['p(95)<2500'],
    http_req_failed: ['rate<0.02'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://kv-worker.hhhuygiau.workers.dev';
const FALLBACK_STORY_ID = 'a0000000-0000-0000-0000-000000000001';

export default function () {
  const headers = { 'Content-Type': 'application/json' };

  const storiesRes = http.get(`${BASE_URL}/api/stories?page=1&pageSize=20`, {
    headers,
  });
  let storyId = FALLBACK_STORY_ID;
  try {
    const body = JSON.parse(storiesRes.body);
    const items = body?.data?.items || body?.items || [];
    if (items.length > 0 && items[0]?.id) storyId = items[0].id;
  } catch {
    // keep fallback
  }
  check(storiesRes, { 'stories 200': (r) => r.status === 200 });

  http.get(`${BASE_URL}/api/categories`, { headers });
  http.post(
    `${BASE_URL}/api/stories/views`,
    JSON.stringify({ storyId }),
    { headers },
  );

  sleep(1);
}
