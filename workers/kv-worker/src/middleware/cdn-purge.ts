/**
 * Best-effort Cloudflare edge (L0) cache purge after a mutation.
 *
 * Why: L1/L2 invalidation happens at the origin, but the Cloudflare edge may
 * still serve a stale response for its max-age window (60s). Purging the host
 * makes an admin edit visible at the edge immediately instead of after 60s.
 *
 * Why best-effort / why it no-ops by default: the CF API token is a CI
 * secret (used to deploy), NOT bound into the worker (see wrangler.jsonc —
 * no `vars`/secret binding for it). Read via the codebase's unbound-env
 * convention `(globalThis as any).NAME` so binding it in production later
 * activates this with zero code change. Until then: no token → no-op, and
 * the 60s max-age bound still applies. A purge failure never fails the
 * mutation and never throws.
 */
let zonePromise: Promise<string | null> | null = null;

function resolveZoneId(token: string, host: string): Promise<string | null> {
  if (!zonePromise) {
    zonePromise = (async () => {
      try {
        const res = await fetch(
          'https://api.cloudflare.com/client/v4/zones?status=active',
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!res.ok) return null;
        const body: any = await res.json();
        const zone = Array.isArray(body?.result)
          ? body.result.find((z: any) => z.name === host)
          : null;
        return zone?.id ?? null;
      } catch {
        return null;
      }
    })();
    zonePromise.catch(() => {}); // don't cache a failed lookup as negative
  }
  return zonePromise;
}

/**
 * Purge `host` from the Cloudflare edge cache. No-ops when no token is
 * available or on any error. Never throws.
 */
export async function purgeCloudflareEdge(host: string): Promise<void> {
  const token: string | undefined =
    (globalThis as any).CLOUDFLARE_API_TOKEN;
  if (!token || !host) return;
  try {
    const zoneId = await resolveZoneId(token, host);
    if (!zoneId) return;
    await fetch(
      `https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ files: [`https://${host}/`] }),
      },
    );
  } catch {
    // best-effort — the 60s max-age bound still applies
  }
}
