/**
 * F-5 (performance audit 2026-12-03): one structured line per request in
 * Workers Logs + a best-effort Analytics Engine data point.
 *
 * Why structured: JSON lines with STABLE field names (`event: 'request'`,
 * `duration_ms`, `method`, `route`, `status`) are directly queryable in
 * Workers Logs / Logpush and keep log cardinality bounded (route IDs are
 * normalized to `:id`). This is the missing observability layer — without
 * it, per-request latency cannot be attributed (cache hit vs DB vs upstream)
 * and no performance regression is detectable.
 *
 * Why best-effort: the `ANALYTICS_DATA` binding is not enabled on the
 * production worker yet, so the data point is a no-op until it is — the
 * structured log line is the durable channel today.
 */
import { recordAnalyticsEngineEvent } from './supabase-client';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUM_RE = /^\d+$/;

/** Collapse UUID/numeric path segments to `:id` so log cardinality stays bounded. */
export function normalizeRoute(pathname: string): string {
  const segs = pathname
    .split('/')
    .filter(Boolean)
    .map((s) => (UUID_RE.test(s) || NUM_RE.test(s) ? ':id' : s));
  return segs.length ? `/${segs.join('/')}` : '/';
}

export function recordRequestMetric(
  request: Request,
  res: Response | null,
  durationMs: number,
  env: { ANALYTICS_DATA?: unknown },
): void {
  let route = 'unknown';
  try {
    route = normalizeRoute(new URL(request.url).pathname);
  } catch {
    // malformed url — keep 'unknown'
  }
  const method = request.method;
  const status = res?.status ?? 500;
  console.log(
    JSON.stringify({
      event: 'request',
      method,
      route,
      status,
      duration_ms: durationMs,
      ts: new Date().toISOString(),
    }),
  );
  try {
    recordAnalyticsEngineEvent(env as any, {
      indexes: ['request'],
      blobs: [method, route, String(status)],
      doubles: [durationMs, Date.now()],
    });
  } catch {
    // never let telemetry break a request
  }
}
