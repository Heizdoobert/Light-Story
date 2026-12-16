/**
 * Normalize story tags from any API/supabase shape to a clean `string[]`.
 *
 * The gateway (`stories_with_tags` view) aggregates tags as `text[]`, so
 * `/api/stories` returns `tags: string[]`. Legacy rows/flows may still carry
 * a comma-joined string ("Hot, New"). Both shapes must render identically -
 * calling `.split()` directly on the gateway array crashed /search.
 */
export function normalizeTags(
  input: string | string[] | null | undefined,
): string[] {
  if (!input) return [];
  const raw: unknown[] = Array.isArray(input) ? input : input.split(",");
  return raw
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim())
    .filter(Boolean);
}
