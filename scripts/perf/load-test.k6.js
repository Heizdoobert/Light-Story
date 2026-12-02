import http from 'k6/http';
import { check, sleep } from 'k6';

// Load-1 (performance audit 2026-12-03).
//
// IMPORTANT — rate limit is the load ceiling: the gateway rate-limits per
// client IP at 300 req/min anon (rateLimitKV.ts getLimit). From ONE IP you
// cannot exceed ~5 rps before 429s are BY DESIGN. So:
//   - this script is a REGRESSION GATE (p95/p99 + error rate on the hot
//     endpoints), not a saturation test;
//   - a real stress test needs distributed load (cloud k6 / multiple IPs)
//     or a deliberately raised limit in a staging env.
// The script was previously un-runnable (BASE_URL default port was wrong,
// storyId was not a UUID) — both fixed here.
export const options = {
  stages: [
    { duration: '20s', target: 1 }, // warm: cold isolate + cache fill
    { duration: '2m', target: 1 },  // steady ~3 rps (< 300/min limit)
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_waiting: ['p(95)<2000', 'p(99)<5000'], // TTFB split from body
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.97'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://kv-worker.hhhuygiau.workers.dev';
const TOKEN = __ENV.TOKEN || '';

// Deterministic REAL uuid so POST /stories/views validates even on an empty
// env (404 from DB still exercises the un-cached write path).
const FALLBACK_STORY_ID = 'a0000000-0000-0000-0000-000000000001';

export default function () {
  const headers = {
    'Content-Type': 'application/json',
    ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
  };

  // Hot list endpoint (KV 90s TTL + CDN SWR after F-T1).
  const storiesRes = http.get(`${BASE_URL}/api/stories?page=1&pageSize=20`, {
    headers,
  });
  let storyId = FALLBACK_STORY_ID;
  let total = -1;
  try {
    const body = JSON.parse(storiesRes.body);
    const items = body?.data?.items || body?.items || [];
    total = body?.data?.total ?? body?.total ?? 0;
    if (items.length > 0 && items[0]?.id) storyId = items[0].id;
  } catch {
    // keep fallback
  }
  check(storiesRes, {
    'GET /stories 200': (r) => r.status === 200,
    'GET /stories envelope': (r) => {
      try {
        const b = JSON.parse(r.body);
        return (b?.data ?? b) != null;
      } catch {
        return false;
      }
    },
  });

  // Categories (600s TTL — pure cache-hit path).
  const catRes = http.get(`${BASE_URL}/api/categories`, { headers });
  check(catRes, { 'GET /categories 200': (r) => r.status === 200 });

  // View counter (write path — KV-buffered counter + rate limiter).
  const viewRes = http.post(
    `${BASE_URL}/api/stories/views`,
    JSON.stringify({ storyId }),
    { headers },
  );
  check(viewRes, {
    'POST /stories/views not 429/5xx': (r) =>
      r.status < 429 || r.status === 404,
  });

  sleep(1); // 3 req/iteration × 1 it/s = 3 rps ≈ 180/min — under the limit
}
