/** Comics endpoint handler */

import {
  err,
  sbGet,
  sbGetWithCount,
  sbPost,
  handleRes,
  upstreamError,
  json,
} from '../utils/supabase-client';
import { encryptField, decryptField } from '../utils/encryption';
import { withCache, buildCacheKey, invalidateCache, publicCache, cachedJson, storyCachePrefixes } from '../middleware/cache';
import { cdnSafeTtl } from '../config/cache-config';
import { purgeCloudflareEdge } from '../middleware/cdn-purge';
import { parsePagination, listEnvelope, pageOffset } from '../api/pagination';
import { parseSort, filterValue } from '../api/sort-filter';
import {
  validateBody,
  sanitizeBody,
  getAuthRole,
  requireRole,
  VALID_STATUSES,
  isValidUuid,
} from '../utils/validation';

const slugify = (value: string) =>
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');

async function uniqueSlug(env: Env, token: string | null, base: string): Promise<string> {
  let candidate = base || 'comic';
  for (let i = 2; ; i++) {
    const res = await sbGet('stories', `select=id&slug=eq.${encodeURIComponent(candidate)}`, env, token);
    if (!res.ok) return candidate;
    const rows = (await res.json()) as Array<{ id: string }>;
    if (rows.length === 0) return candidate;
    candidate = `${base}-${i}`;
  }
}

export async function handleComicsRequest(
  request: Request,
  env: Env,
  token: string | null,
  pathname: string,
): Promise<Response | null> {
  const ENC_KEY = env.ENC_KEY;
  const url = new URL(request.url);
  const method = request.method;

  try {
    if (method === 'GET' && pathname === '/comics/recommendations') {
      return handleComicRecommendations(url, env, token);
    }

    if (method === 'GET' && pathname === '/comics') {
      const { page, limit: pageSize } = parsePagination(url, { defaultLimit: 10, maxLimit: 100 });
      const keyword = filterValue(url.searchParams.get('keyword') || '');
      const rawSort = url.searchParams.get('sort') || 'newest';

      const sortAllowlist: Record<string, string> = {
        newest: 'created_at.desc',
        popular: 'views.desc',
        most_viewed: 'views.desc',
        alphabet: 'title.asc',
        newest_update: 'updated_at.desc',
      };
      const order = parseSort(rawSort, sortAllowlist, 'newest');

      const cacheKey = buildCacheKey('comics:list', { keyword, sort: rawSort, page, pageSize });
      const data = await withCache(publicCache(env, token), cacheKey, { ttlSec: cdnSafeTtl(60) }, async () => {
        const offset = pageOffset(page, pageSize);

        let q = `select=id,title,author,description,cover_url,category,status,views,created_at,updated_at&status=neq.archived&order=${order}&limit=${pageSize}&offset=${offset}`;
        if (keyword) {
          const filter = `or=(title.ilike.*${encodeURIComponent(keyword)}*,author.ilike.*${encodeURIComponent(keyword)}*)`;
          q += `&${filter}`;
        }
        const { res, items, total } = await sbGetWithCount('stories', q, env, token);
        if (!res.ok) return handleRes(res);
        return listEnvelope(items, total, { page, limit: pageSize });
      });
      return cachedJson(data, 60, token);
    }

    if (method === 'GET' && pathname.match(/^\/comics\/[^\/]+$/)) {
      const id = pathname.split('/')[2];
      if (!isValidUuid(id))
        return err('VALIDATION_ERROR', 'Invalid comic id', 400);
      const data = await withCache(publicCache(env, token), `comic:${id}`, { ttlSec: cdnSafeTtl(300) }, async () => {
        const res = await sbGet(
          'stories',
          `id=eq.${id}&select=*`,
          env,
          token,
        );
        const data = await res.json();
        if (!res.ok) return handleRes(res);
        return Array.isArray(data) ? data[0] || null : data;
      });
      return cachedJson(data, 300, token);
    }

    if (method === 'POST' && pathname === '/comics') {
      const role = getAuthRole(request);
      if (!requireRole(role, ['superadmin', 'admin', 'employee'])) {
        return err('FORBIDDEN', 'Staff role required', 403);
      }

      const body = (await request.json()) as Record<string, unknown>;
      const errors = validateBody(body, [
        { field: 'title', type: 'required-string', maxLength: 200 },
        { field: 'author', type: 'optional-string', maxLength: 100 },
        { field: 'description', type: 'optional-string', maxLength: 2000 },
        { field: 'cover_url', type: 'optional-string', maxLength: 1000 },
        { field: 'status', type: 'enum', enumValues: VALID_STATUSES },
        { field: 'category', type: 'optional-array' },
      ]);
      if (errors.length > 0) {
        return err('VALIDATION_ERROR', errors.map(e => `${e.field}: ${e.message}`).join('; '), 400);
      }

      const s = sanitizeBody(body, [
        { field: 'title', type: 'required-string', maxLength: 200 },
        { field: 'author', type: 'optional-string', maxLength: 100 },
        { field: 'description', type: 'optional-string', maxLength: 2000 },
        { field: 'cover_url', type: 'optional-string', maxLength: 1000 },
        { field: 'status', type: 'enum', enumValues: VALID_STATUSES },
      ]);

      const payload: Record<string, unknown> = {
        title: s.title,
        author: (s.author as string) || '',
        description: (s.description as string) || null,
        cover_url: (s.cover_url as string) || null,
        status: s.status || 'draft',
      };
      payload.slug = await uniqueSlug(env, token, slugify(String(s.title)));
      if (body.category)
        payload.category = Array.isArray(body.category)
          ? (body.category as string[]).join(', ')
          : String(body.category);
      const res = await sbPost('stories', payload, env, token);
      // F-1/F-2: shared invalidation set — both list caches, categories,
      // recommendations, and the admin dashboard overview.
      if (res.ok) {
        await invalidateCache(env.APP_KV, storyCachePrefixes());
        await purgeCloudflareEdge(new URL(request.url).hostname);
      }
      return handleRes(res);
    }

    if (method === 'GET' && pathname === '/comics/chapters/batch') {
      const comicIds = url.searchParams.get('comicIds');
      if (!comicIds) return json([]);
      const ids = comicIds.split(',').filter(Boolean);
      if (ids.length === 0) return json([]);
      const res = await sbGet('chapters', `story_id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,story_id,chapter_number,title,created_at,updated_at&order=chapter_number.desc`, env, token);
      if (!res.ok) return handleRes(res);
      const items = (await res.json()) as any[];
      const map: Record<string, any> = {};
      for (const item of items) {
        if (!map[item.story_id]) map[item.story_id] = item;
      }
      return json(Object.values(map));
    }

    if (
      method === 'GET' &&
      pathname.match(/^\/comics\/[^\/]+\/chapters$/)
    ) {
      const comicId = pathname.split('/')[2];
      if (!isValidUuid(comicId))
        return err('VALIDATION_ERROR', 'Invalid comic id', 400);
      // F-A (P0 security fix): this is a CACHED list (L1 + KV + CDN). Selecting
      // and decrypting `content` here wrote PLAINTEXT chapter content into all
      // three layers, defeating the ENC_KEY at-rest encryption. The reader gets
      // chapter content from the per-chapter (singular, UNcached) endpoint, and
      // navigation only needs the metadata below. So never select or decrypt
      // content in a cached path — keep `content` out of the cache by design.
      const data = await withCache(publicCache(env, token), `chapters:${comicId}`, { ttlSec: cdnSafeTtl(120) }, async () => {
        const res = await sbGet(
          'chapters',
          `story_id=eq.${comicId}&select=id,story_id,chapter_number,title,created_at,updated_at&order=chapter_number.asc`,
          env,
          token,
        );
        if (!res.ok) return handleRes(res);
        return (await res.json()) as any[];
      });
      return cachedJson(data, 120, token);
    }

    if (
      method === 'GET' &&
      pathname.match(/^\/comics\/[^\/]+\/chapters\/[^\/]+$/)
    ) {
      const parts = pathname.split('/');
      const chapterId = parts[4];
      if (!isValidUuid(chapterId))
        return err('VALIDATION_ERROR', 'Invalid chapter id', 400);
      const res = await sbGet(
        'chapters',
        `id=eq.${chapterId}&select=*`,
        env,
        token,
      );
      const data = await res.json();
      if (!res.ok)
        return upstreamError(res.status, data);
      const item = Array.isArray(data) ? data[0] || null : data;
      if (item && item.content) {
        item.content = await decryptField(item.content, ENC_KEY);
      }
      return json(item);
    }

    if (
      method === 'POST' &&
      pathname.match(/^\/comics\/[^\/]+\/chapters$/)
    ) {
      const comicId = pathname.split('/')[2];
      const body = (await request.json()) as any;
      const rawContent = typeof body.content === 'object' ? JSON.stringify(body.content) : (body.content || '');
      const encryptedContent = await encryptField(rawContent, ENC_KEY);
      const payload = {
        story_id: body.storyId || comicId,
        chapter_number:
          body.chapterNumber || body.chapter_number || 1,
        title: body.title,
        content: encryptedContent,
      };
      const res = await sbPost('chapters', payload, env, token);
      if (!res.ok) return handleRes(res);
      await invalidateCache(env.APP_KV, [`cache:chapters:${comicId}`]);
      const created = await res.json();
      const item = Array.isArray(created) ? created[0] || created : created;
      if (item && item.content) {
        item.content = await decryptField(item.content, ENC_KEY);
      }
      return json(item);
    }

    return null;
  } catch (e: any) {
    return err(
      'INTERNAL_ERROR',
      e.message || 'Unknown error',
      500,
    );
  }
}

export async function handleComicRecommendations(
  url: URL,
  env: Env,
  token: string | null,
): Promise<Response> {
  const comicId = url.searchParams.get('comicId');
  const limitStr = url.searchParams.get('limit') || '6';
  const limit = parseInt(limitStr, 10) || 6;

  // comicId is interpolated into id=eq. and id=neq. filters below, and into the
  // cache key on the next line. Guard before either, so a junk id neither
  // reaches PostgREST nor becomes a cache key. Absent is allowed — that is the
  // generic-recommendations path.
  if (comicId !== null && !isValidUuid(comicId)) {
    return err('VALIDATION_ERROR', 'Invalid comicId', 400);
  }

  const cacheKey = `recs:${comicId || 'generic'}:${limit}`;
  const data = await withCache(publicCache(env, token), cacheKey, { ttlSec: cdnSafeTtl(300) }, async () => {

  if (!comicId) {
    // Return generic recommendations (top viewed/liked) if no comicId is provided
    const genericRes = await sbGet('stories', `status=neq.archived&order=views.desc,like_count.desc&limit=${limit}`, env, token);
    const genericData = genericRes.ok ? await genericRes.json() : [];
    return { success: true, data: genericData };
  }

  const targetRes = await sbGet('stories', `id=eq.${comicId}&select=*`, env, token);
  if (!targetRes.ok) {
    return { success: true, data: [] };
  }
  const targetData = (await targetRes.json()) as any[];
  const targetComic = Array.isArray(targetData) && targetData.length > 0 ? targetData[0] : null;

  if (!targetComic) {
    return { success: true, data: [] };
  }

  const candidatesRes = await sbGet('stories', `id=neq.${comicId}&status=neq.archived&select=*&limit=50`, env, token);
  const candidatesData = candidatesRes.ok ? ((await candidatesRes.json()) as any[]) : [];
  const candidates = Array.isArray(candidatesData) ? candidatesData : [];

  const targetCategories: string[] = Array.isArray(targetComic.category)
    ? targetComic.category
    : typeof targetComic.category === 'string'
    ? (() => { try { return JSON.parse(targetComic.category); } catch { return []; } })()
    : [];

  const scored = candidates.map((c) => {
    const cCategories: string[] = Array.isArray(c.category)
      ? c.category
      : typeof c.category === 'string'
      ? (() => { try { return JSON.parse(c.category); } catch { return []; } })()
      : [];

    const overlap = cCategories.filter((cat) => targetCategories.includes(cat)).length;
    const authorBonus = c.author && targetComic.author && c.author === targetComic.author ? 0.5 : 0;
    return { ...c, _score: overlap + authorBonus };
  });

  scored.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    const viewsA = a.views || a.view_count || 0;
    const viewsB = b.views || b.view_count || 0;
    return viewsB - viewsA;
  });

  const recommendations = scored.slice(0, limit).map(({ _score, ...rest }) => rest);
  return { success: true, data: recommendations };
  });
  return cachedJson(data, 300, token);
}
