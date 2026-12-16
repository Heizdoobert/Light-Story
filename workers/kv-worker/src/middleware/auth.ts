import { logEvent } from '../utils/logger';

export interface AuthContext {
  userId: string;
  role: string;
  email?: string;
}

/** Bounded role cache. Previously an unbounded set of globalThis properties keyed on an unverified `sub`. */
export const MAX_CACHED_ROLES = 5_000;

/**
 * Max clock skew (seconds) tolerated when validating a JWT's `exp` / `nbf`.
 * Supabase's signing host and the worker's clock can drift by a few seconds;
 * a strict `now >= exp` would reject otherwise-valid tokens. 60s is the value
 * the auth test suite (auth-order, conflict-audit) asserts.
 */
export const CLOCK_SKEW_SEC = 60;

const ROLE_CACHE_TTL_MS = 60_000;
const roleCache = new Map<string, { role: string; fetchedAt: number }>();

function cachedRole(userId: string): string | null {
  const hit = roleCache.get(userId);
  if (!hit) return null;
  if (Date.now() - hit.fetchedAt >= ROLE_CACHE_TTL_MS) {
    roleCache.delete(userId);
    return null;
  }
  return hit.role;
}

function cacheRole(userId: string, role: string): void {
  if (roleCache.size >= MAX_CACHED_ROLES) {
    const oldest = roleCache.keys().next();
    if (!oldest.done) roleCache.delete(oldest.value);
  }
  roleCache.set(userId, { role, fetchedAt: Date.now() });
}

export class UnauthorizedError extends Error {
  status = 401;
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

function base64UrlDecode(input: string): string {
  // Replace URL-safe chars
  let str = input.replace(/-/g, "+").replace(/_/g, "/");
  // Pad with '='
  const pad = str.length % 4;
  if (pad === 2) str += "==";
  else if (pad === 3) str += "=";
  else if (pad !== 0) throw new Error("Invalid base64 string");
  // atob is available in Workers
  return atob(str);
}

function decodeJwtPayload(token: string): any {
  const parts = token.split(".");
  if (parts.length < 2) throw new Error("Malformed JWT");
  const payload = parts[1];
  const json = base64UrlDecode(payload);
  return JSON.parse(json);
}

function decodeJwtHeader(token: string): any {
  const parts = token.split(".");
  if (parts.length < 1) throw new Error("Malformed JWT");
  const header = parts[0];
  const json = base64UrlDecode(header);
  return JSON.parse(json);
}

async function fetchJWKS(jwksUrl: string) {
  // Simple in-memory cache on globalThis
  const cacheKey = "__JWKS_CACHE__";
  const now = Date.now();
  const cache: any = (globalThis as any)[cacheKey] ?? null;
  const defaultTtl =
    Number((globalThis as any).SUPABASE_JWKS_TTL_MS) || 3600 * 1000;
  if (
    cache &&
    cache.url === jwksUrl &&
    now - cache.fetchedAt < (cache.ttl || defaultTtl)
  ) {
    return cache.jwks;
  }

  const res = await fetch(jwksUrl, { method: "GET" });
  if (!res.ok) throw new Error(`Failed to fetch JWKS: ${res.status}`);
  const jwks = await res.json();
  (globalThis as any)[cacheKey] = {
    url: jwksUrl,
    jwks,
    fetchedAt: now,
    ttl: defaultTtl,
  };
  return jwks;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.padEnd(
    input.length + ((4 - (input.length % 4)) % 4),
    "=",
  );
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) arr[i] = raw.charCodeAt(i);
  return arr;
}

async function verifyJwtSignature(token: string, jwk: any): Promise<boolean> {
  let importAlg: any;
  let verifyAlg: any;
  if (jwk.kty === "EC") {
    importAlg = { name: "ECDSA", namedCurve: jwk.crv || "P-256" };
    verifyAlg = { name: "ECDSA", hash: { name: "SHA-256" } };
  } else {
    importAlg = { name: "RSASSA-PKCS1-v1_5", hash: { name: "SHA-256" } };
    verifyAlg = importAlg;
  }
  const keyUsages: KeyUsage[] = ["verify"];
  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      importAlg,
      false,
      keyUsages,
    );
  } catch {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const signingInput = `${parts[0]}.${parts[1]}`;
  const signature = base64UrlToUint8Array(parts[2]);
  const encoder = new TextEncoder();
  const data = encoder.encode(signingInput);

  return await crypto.subtle.verify(
    verifyAlg,
    cryptoKey,
    signature as unknown as ArrayBuffer,
    data,
  );
}

export async function validateJWT(
  token: string,
  env?: any,
): Promise<AuthContext> {
  if (!token) {
    await logEvent(env, 'auth_missing_token', {}, { level: 'warn' });
    throw new UnauthorizedError("Missing token");
  }
  const cleaned = token.trim().replace(/^Bearer\s+/i, "");
  let payload: any;
  try {
    payload = decodeJwtPayload(cleaned);
  } catch (e) {
    await logEvent(env, 'auth_invalid_payload', { tokenSnippet: cleaned.slice(0, 10) }, { level: 'warn' });
    throw new UnauthorizedError("Invalid token");
  }

  const now = Math.floor(Date.now() / 1000);
  if (!payload || !Number.isFinite(payload.exp)) {
    throw new UnauthorizedError("Missing or invalid token expiration");
  }
  if (now >= payload.exp + CLOCK_SKEW_SEC) {
    await logEvent(env, 'auth_token_expired', { exp: payload.exp, now }, { level: 'warn' });
    throw new UnauthorizedError("Token expired");
  }
  if (payload.nbf !== undefined && !Number.isFinite(payload.nbf)) {
    throw new UnauthorizedError("Invalid token not-before");
  }
  if (now < payload.nbf - CLOCK_SKEW_SEC) {
    await logEvent(env, 'auth_token_not_yet_valid', { nbf: payload.nbf, now }, { level: 'warn' });
    throw new UnauthorizedError("Token not yet valid");
  }

  const userId = payload.sub;
  if (typeof userId !== 'string' || !userId.trim()) {
    await logEvent(env, 'auth_missing_subject', {}, { level: 'warn' });
    throw new UnauthorizedError("Missing subject (sub) in token");
  }

  const email = payload.email ?? undefined;
  const sbUrl = env?.SUPABASE_URL || (globalThis as any).SUPABASE_URL;

  // ── Verify the signature BEFORE trusting anything in the payload. ────────
  // Role resolution used to run first, which meant a forged token drove a
  // service-key query to Supabase and populated a cache keyed on an
  // unverified `sub`. Real Supabase tokens carry role: 'authenticated', so
  // that path fired on essentially every request.
  const jwksUrl =
    env?.SUPABASE_JWKS_URL ||
    env?.JWKS_URL ||
    (globalThis as any).SUPABASE_JWKS_URL ||
    (globalThis as any).JWKS_URL ||
    (sbUrl ? `${sbUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json` : undefined);
  if (!jwksUrl) {
    await logEvent(env, 'auth_jwks_not_configured', {}, { level: 'error' });
    throw new UnauthorizedError("JWT verification not configured");
  }

  // The signature alone does not bind the token to this project. Supabase sets
  // iss to <SUPABASE_URL>/auth/v1.
  const jwksSuffix = '/.well-known/jwks.json';
  // Container networks can reach Supabase through a different URL than its public issuer.
  const expectedIss = env?.SUPABASE_JWT_ISSUER ?? (sbUrl
    ? `${String(sbUrl).replace(/\/$/, '')}/auth/v1`
    : jwksUrl.endsWith(jwksSuffix) && jwksUrl.slice(0, -jwksSuffix.length));
  if (!expectedIss || payload.iss !== expectedIss) {
    throw new UnauthorizedError("Token issuer mismatch");
  }
  const audience = payload.aud;
  if (audience !== 'authenticated' && !(Array.isArray(audience) &&
      audience.every(value => typeof value === 'string') && audience.includes('authenticated'))) {
    throw new UnauthorizedError("Token audience mismatch");
  }

  try {
    const header = decodeJwtHeader(cleaned);
    const kid = header.kid;
    let jwks = await fetchJWKS(jwksUrl);
    let key = null as any;
    if (Array.isArray(jwks.keys)) {
      key = kid ? jwks.keys.find((k: any) => k.kid === kid) : null;
      if (!key && jwks.keys.length === 1) key = jwks.keys[0];
    }
    if (!key) {
      console.warn(
        "validateJWT: JWK not found for token kid; jwks_keys=",
        Array.isArray(jwks.keys) ? jwks.keys.length : 0,
      );
      throw new UnauthorizedError("JWK not found for token kid");
    }

    const isRsa = key.kty === "RSA" && key.n && key.e;
    const isEc = key.kty === "EC" && key.crv && key.x && key.y;
    if (!isRsa && !isEc) {
      console.warn("validateJWT: Unsupported JWK type or missing parameters", {
        kty: key.kty,
      });
      throw new UnauthorizedError("Unsupported JWK");
    }

    const tokenAlg = header.alg ?? "";
    const keyAlg = key.alg ?? "";
    if (tokenAlg && keyAlg && tokenAlg !== keyAlg) {
      console.warn("validateJWT: algorithm mismatch", { tokenAlg, keyAlg });
      throw new UnauthorizedError("Token algorithm unsupported");
    }

    let ok = false;
    try {
      ok = await verifyJwtSignature(cleaned, key);
    } catch (e) {
      console.warn(
        "validateJWT: first signature verify attempt failed, will retry once",
        { err: (e as Error).message },
      );
    }
    if (!ok) {
      try {
        const cacheKey = "__JWKS_CACHE__";
        try {
          delete (globalThis as any)[cacheKey];
        } catch {}
        jwks = await fetchJWKS(jwksUrl);
        key = kid ? jwks.keys.find((k: any) => k.kid === kid) : jwks.keys[0];
        if (key) {
          ok = await verifyJwtSignature(cleaned, key);
        }
      } catch (e2) {
        console.warn("validateJWT: retry verify failed", {
          err: (e2 as Error).message,
        });
      }
    }
    if (!ok) {
      await logEvent(env, 'auth_invalid_signature', { userId }, { level: 'warn' });
      throw new UnauthorizedError("Invalid token signature");
    }
  } catch (e) {
    if (e instanceof UnauthorizedError) throw e;
    await logEvent(env, 'auth_jwks_error', { err: (e as Error).message }, { level: 'error' });
    console.error("validateJWT: unexpected failure during JWKS verification", {
      err: (e as Error).message,
    });
    throw new UnauthorizedError("JWT verification failed");
  }

  // ── Signature is good. Only now resolve the role. ───────────────────────
  const APP_ROLES = ["superadmin", "admin", "employee", "user", "haunt"];
  let role = payload.app_metadata?.role;
  if (!APP_ROLES.includes(role)) {
    role = "user";
    const sbKey =
      env?.SUPABASE_SERVICE_ROLE_KEY ||
      env?.SUPABASE_SERVICE_KEY ||
      env?.SUPABASE_ANON_KEY ||
      (globalThis as any).SUPABASE_ANON_KEY;
    if (sbUrl && sbKey) {
      const cacheKey = JSON.stringify([expectedIss, userId]);
      const hit = cachedRole(cacheKey);
      if (hit) {
        role = hit;
      } else {
        try {
          const profileRes = await fetch(
            `${sbUrl}/rest/v1/profiles?select=role&id=eq.${encodeURIComponent(userId)}&limit=1`,
            {
              headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
            },
          );
          if (profileRes.ok) {
            const profiles = (await profileRes.json()) as Array<{
              role: string;
            }>;
            if (
              Array.isArray(profiles) &&
              profiles.length > 0 &&
              APP_ROLES.includes(profiles[0]?.role)
            ) {
              role = profiles[0].role;
              cacheRole(cacheKey, role);
            }
          }
        } catch {}
      }
    }
  }

  await logEvent(env, 'auth_success', { userId, role, email }, { level: 'info' });

  return { userId, role, email };
}
