/**
 * Unified sorting + filtering helpers for PostgREST query strings.
 *
 * These centralize two things every list endpoint currently does by hand:
 *
 *   1. `parseSort`   — resolve a client `sort` param to a safe PostgREST
 *      `order=` value using an explicit per-endpoint allowlist (the allowlist
 *      IS the source of truth for both field and direction, so an endpoint can
 *      keep bespoke mappings like `alphabet -> title.asc`).
 *   2. `filterValue` — strip the PostgREST structural characters before a
 *      value is embedded in an `ilike` / `in` filter, so a client can't
 *      inject an extra filter clause into the query string.
 *
 * Values are additionally `encodeURIComponent`-wrapped by the caller (as they
 * already are today) — this module only owns the *shape* of the mapping.
 */

/** A sort allowlist maps client-facing alias -> full PostgREST `field.dir`. */
export type SortAllowlist = Record<string, string>;

/**
 * Parse `sort` into a PostgREST `order=` value.
 *
 * The `allowlist` is the single source of truth: each entry is a complete
 * `field.dir` string, so per-endpoint direction rules (e.g. `alphabet ->
 * title.asc`) are preserved exactly. Unknown aliases fall back to
 * `defaultAlias`, then the first allowlist entry — the query is always valid.
 */
export function parseSort(
  raw: string | null,
  allowlist: SortAllowlist,
  defaultAlias: string,
): string {
  const hit = raw ? allowlist[raw] : undefined;
  if (hit) return hit;
  const fallback =
    allowlist[defaultAlias] ??
    (allowlist[Object.keys(allowlist)[0]] as string | undefined);
  return fallback ?? 'id.desc';
}

/**
 * Neutralize PostgREST filter delimiters in a client-supplied value.
 *
 * PostgREST treats `(`, `)`, `,`, `&` as structural characters; removing them
 * from *values* stops a string like `x,or=(secret=eq.1)` from becoming an
 * injected filter. Matches the existing inline sanitization, now reusable.
 */
export function filterValue(value: string): string {
  return value.replace(/[\(\),&]/g, '').trim();
}
