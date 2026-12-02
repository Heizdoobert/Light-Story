import http from 'k6/http';
import { check } from 'k6';

// Load-2 (performance audit 2026-12-03): READ-ONLY production regression gate
// for CI. Deliberately EXCLUDES the POST /stories/views write path so a PR
// gate never pollutes production view counters. Run from the GitHub runner
// (single IP) → must stay under the anon rate limit of 300 req/min
// (rateLimitKV.ts): 1 VU × 1 it/s × 2 GETs ≈ 120/min.
export const options = {
  stages: [
    { duration: '20s', target: 1 },
    { duration: '2m', target: 1 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_waiting: ['p(95)<2500', 'p(99)<6000'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.97'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://kv-worker.hhhuygiau.workers.dev';

export default function () {
  const headers = { 'Content-Type': 'application/json' };

  const storiesRes = http.get(`${BASE_URL}/api/stories?page=1&pageSize=20`, {
    headers,
  });
  check(storiesRes, {
    'GET /stories 200': (r) => r.status === 200,
    'GET /stories envelope': (r) => {
      try {
        return (JSON.parse(r.body)?.data ?? JSON.parse(r.body)) != null;
      } catch {
        return false;
      }
    },
  });

  const catRes = http.get(`${BASE_URL}/api/categories`, { headers });
  check(catRes, { 'GET /categories 200': (r) => r.status === 200 });

  // 1 req/s pacing → ~120/min, under the 300/min anon limit.
  // (k6 runs one iteration per second at 1 VU by default pacing.)
}
