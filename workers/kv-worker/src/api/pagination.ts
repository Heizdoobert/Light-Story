/**
 * Unified pagination + list-envelope standard for the gateway.
 *
 * One source of truth for:
 *   - parsing `page` / `limit` (with a transitional `pageSize` alias)
 *   - clamping to safe server-side bounds
 *   - shaping a consistent list response envelope
 *
 * The envelope is a STRICT SUPERSET of the legacy `{ items, total }` shape so
 * existing frontends keep working unchanged; `has_more` / `next_page` /
 * `last_page` are derived from `total` and add a second query.
 */

export interface Pagination {
  page: number;
  limit: number;
}

export interface ListEnvelope {
  items: unknown[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
  next_page: number | null;
  last_page: number;
}

export interface ParsePaginationOptions {
  /** Default page size when neither `limit` nor `pageSize` is present. @default 20 */
  defaultLimit?: number;
  /** Hard upper bound the server will honor regardless of the client. @default 100 */
  maxLimit?: number;
}

function toInt(raw: string | null, fallback: number): number {
  const n = raw === null ? NaN : parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Parse `page` and `limit` from a URL, clamped to safe bounds.
 *
 * - `page`  defaults to 1, clamped to >= 1.
 * - `limit` defaults to `defaultLimit`, clamped to `[1, maxLimit]`.
 *   `pageSize` is read as a transitional alias so we can migrate endpoints
 *   without breaking current clients in the same release.
 */
export function parsePagination(
  url: URL,
  opts: ParsePaginationOptions = {},
): Pagination {
  const { defaultLimit = 20, maxLimit = 100 } = opts;

  const page = Math.max(1, toInt(url.searchParams.get('page'), 1));

  const rawLimit =
    url.searchParams.get('limit') ??
    url.searchParams.get('pageSize') ??
    String(defaultLimit);
  const limit = Math.min(maxLimit, Math.max(1, toInt(rawLimit, defaultLimit)));

  return { page, limit };
}

/**
 * Parse a top-N `limit` (no page). Used by "top stories", "bookmarks", etc.
 * Returns a clamped, always-positive integer.
 */
export function parseLimit(url: URL, fallback = 10, max = 100): number {
  const raw = url.searchParams.get('limit') ?? url.searchParams.get('pageSize');
  return Math.min(max, Math.max(1, toInt(raw, fallback)));
}

/**
 * Build the standard list envelope from a result set + its total.
 *
 * `total` is the authoritative server-side count (from `count=exact`), so no
 * extra round-trip is needed to compute `has_more` / `next_page` / `last_page`.
 */
export function listEnvelope(
  items: unknown[],
  total: number,
  p: Pagination,
): ListEnvelope {
  const safeTotal = Math.max(0, total);
  const last_page = Math.max(1, Math.ceil(safeTotal / p.limit));
  const has_more = p.page < last_page;
  return {
    items,
    total: safeTotal,
    page: p.page,
    limit: p.limit,
    has_more,
    next_page: has_more ? p.page + 1 : null,
    last_page,
  };
}

/** Compute the SQL/PostgREST `offset` for a 1-based page. */
export function pageOffset(page: number, limit: number): number {
  return (Math.max(1, page) - 1) * Math.max(1, limit);
}
