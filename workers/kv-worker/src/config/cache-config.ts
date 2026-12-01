// Central cache configuration for KV Worker
// Ponytail: minimal constants, no extra dependencies
export const DEFAULT_TTL_SEC = 60; // 1 minute default TTL
export const MAX_TTL_SEC = 3600; // 1 hour max TTL
export const CACHE_CONTROL_PUBLIC = (ttlSec: number) => {
  const browserMaxAge = Math.min(60, ttlSec);
  const swr = Math.min(30, Math.floor(ttlSec / 2));
  return `public, max-age=${browserMaxAge}, s-maxage=${ttlSec}, stale-while-revalidate=${swr}`;
};

/**
 * KV (L2) TTL must outlive the CDN (L0) lifetime for the same entry:
 *
 *   CDN lifetime = s-maxage + stale-while-revalidate = ttl + min(30, ttl/2)
 *
 * During the stale-while-revalidate window the CDN revalidates at the edge.
 * If the KV entry has already expired by then, that revalidation falls
 * through to the database — one DB query per edge PoP per expiry, i.e. a
 * systematic stampede on hot keys (the list endpoints, every 60s).
 *
 * Deriving the KV TTL from the CDN TTL makes the invariant unbreakable at
 * the call site: `withCache(..., { ttlSec: cdnSafeTtl(60) })` +
 * `cachedJson(data, 60, token)` — change the CDN TTL, the KV follows.
 */
export function cdnSafeTtl(cdnTtlSec: number): number {
  return cdnTtlSec + Math.min(30, Math.floor(cdnTtlSec / 2));
}
