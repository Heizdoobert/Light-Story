/** Stories endpoint handler */

import {
  err,
  sbGet,
  sbGetWithCount,
  sbPost,
  sb,
  handleRes,
  upstreamError,
  json,
} from '../utils/supabase-client';
import { incrementStoryView } from '../counters';
import { validateBody, sanitizeBody, VALID_STATUSES, isValidUuid, STORY_ID_PATTERN } from '../utils/validation';
import { withCache, buildCacheKey, invalidateCache, cachedJson, publicCache, storyCachePrefixes } from '../middleware/cache';
import { cdnSafeTtl } from '../config/cache-config';
import { purgeCloudflareEdge } from '../middleware/cdn-purge';
import { parsePagination, listEnvelope, pageOffset } from '../api/pagination';
import { parseSort, filterValue } from '../api/sort-filter';

const slugify = (value: string) =>
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');

async function uniqueSlug(env: Env, token: string | null, base: string): Promise<string> {
  let candidate = base || 'story';
  for (let i = 2; ; i++) {
    const res = await sbGet('stories', `select=id&slug=eq.${encodeURIComponent(candidate)}`, env, token);
    if (!res.ok) return candidate;
    const rows = (await res.json()) as Array<{ id: string }>;
    if (rows.length === 0) return candidate;
    candidate = `${base}-${i}`;
  }
}

export async function handleStoriesRequest(
  request: Request,
  env: Env,
  token: string | null,
  pathname: string,
): Promise<Response | null> {
  const url = new URL(request.url);
  const method = request.method;

  try {
    if (method === 'GET' && pathname === '/categories') {
      const data = await withCache(publicCache(env, token), 'categories', { ttlSec: cdnSafeTtl(600) }, async () => {
        const res = await sbGet(
          'categories',
          'select=id,name&order=name.asc',
          env,
          token,
        );
        // Only decoded rows are cacheable. handleRes returns a Response, which
        // withCache passes through uncached — correct for the error path.
        if (!res.ok) return handleRes(res);
        return await res.json();
      });
      return cachedJson(data, 600, token);
    }

    if (method === 'GET' && pathname === '/stories') {
      const { page, limit: pageSize } = parsePagination(url, { defaultLimit: 10, maxLimit: 100 });
      const keyword = filterValue(url.searchParams.get('keyword') || '');
      const rawCategory = url.searchParams.get('category') || '';
      const categories = rawCategory.split(',').map(c => filterValue(c)).filter(Boolean);
      const tag = filterValue(url.searchParams.get('tag') || '');
      const rawSort = url.searchParams.get('sort') || 'newest';

      const sortAllowlist: Record<string, string> = {
        newest: 'created_at.desc',
        popular: 'views.desc',
        alphabet: 'title.asc',
        newest_update: 'updated_at.desc',
      };
      const order = parseSort(rawSort, sortAllowlist, 'newest');

      const normalizedCategory = categories.sort().join(',');
      const cacheKey = buildCacheKey('stories:list', { keyword, category: normalizedCategory, tag, sort: rawSort, page, pageSize });
      const data = await withCache(publicCache(env, token), cacheKey, { ttlSec: cdnSafeTtl(60) }, async () => {
        const offset = pageOffset(page, pageSize);
        const allowedStatuses = ['published', 'ongoing', 'completed'];

        let q = `select=id,title,author,description,cover_url,category,tags,status,views,like_count,created_at,updated_at&status=in.(${allowedStatuses.join(',')})&order=${order}&limit=${pageSize}&offset=${offset}`;
        const orParts: string[] = [];
        if (keyword) {
          orParts.push(`title.ilike.*${encodeURIComponent(keyword)}*`);
          orParts.push(`author.ilike.*${encodeURIComponent(keyword)}*`);
        }
        if (categories.length > 0) {
          categories.forEach(c => orParts.push(`category.ilike.*${encodeURIComponent(c)}*`));
        }
        if (orParts.length > 0) {
          q += `&or=(${orParts.join(',')})`;
        }
        if (tag) {
          q += `&tags=ilike.*${encodeURIComponent(tag)}*`;
        }
        const { res, items, total } = await sbGetWithCount('stories_with_tags', q, env, token);
        if (!res.ok) return handleRes(res);
        return listEnvelope(items, total, { page, limit: pageSize });
      });
      return cachedJson(data, 60, token);
    }

    if (method === 'GET' && pathname.match(/^\/stories\/[^\/]+$/)) {
      const id = pathname.split('/')[2];
      if (!isValidUuid(id))
        return err('VALIDATION_ERROR', 'Invalid story id', 400);
      const data = await withCache(publicCache(env, token), `story:${id}`, { ttlSec: cdnSafeTtl(300) }, async () => {
        const res = await sbGet('stories', `id=eq.${id}&select=*`, env, token);
        const data = await res.json();
        if (!res.ok)
          return upstreamError(res.status, data);
        return Array.isArray(data) ? data[0] || null : data;
      });
      return cachedJson(data, 300, token);
    }

    if (method === 'POST' && pathname === '/stories') {
      const body = (await request.json()) as Record<string, unknown>;
      const rules = [
        { field: 'title', type: 'required-string', maxLength: 200 },
        { field: 'author', type: 'required-string', maxLength: 120 },
        { field: 'description', type: 'optional-string', maxLength: 5000 },
        { field: 'cover_url', type: 'optional-string', maxLength: 2000 },
        { field: 'category', type: 'optional-string', maxLength: 200 },
        { field: 'status', type: 'enum', enumValues: VALID_STATUSES },
      ] as const;
      const errors = validateBody(body, rules as any);
      if (errors.length > 0) {
        return err(
          'VALIDATION_ERROR',
          errors.map((e) => e.message).join('; '),
          422,
        );
      }
      const payload = sanitizeBody(body, rules as any) as Record<string, unknown>;
      if (Array.isArray(body.category)) {
        payload.category = (body.category as string[]).join(', ');
      }
      if (payload.cover_url === '') payload.cover_url = null;
      if (payload.description === '') payload.description = null;
      if (!payload.status) payload.status = 'draft';
      payload.slug = await uniqueSlug(env, token, slugify(String(payload.title)));
      const res = await sbPost('stories', payload, env, token);
      // F-1: story creation must purge the comics list too (comics are read
      // from the stories table) — previously only the comic-creation path did,
      // so a new story was absent from /comics for up to the 60s TTL.
      if (res.ok) {
        await invalidateCache(env.APP_KV, storyCachePrefixes());
        await purgeCloudflareEdge(new URL(request.url).hostname);
      }
      return handleRes(res);
    }

    if (method === 'GET' && pathname === '/chapters') {
      const id = url.searchParams.get('id');
      const storyId = url.searchParams.get('storyId');
      if (id) {
        if (!isValidUuid(id))
          return err('VALIDATION_ERROR', 'Invalid chapter id', 400);
        const res = await sbGet(
          'chapters',
          `id=eq.${id}&select=*`,
          env,
          token,
        );
        const data = await res.json();
        if (!res.ok)
          return upstreamError(res.status, data);
        return json(
          Array.isArray(data) ? data[0] || null : data,
        );
      }
      if (storyId) {
        if (!isValidUuid(storyId))
          return err('VALIDATION_ERROR', 'Invalid storyId', 400);
        const res = await sbGet(
          'chapters',
          `story_id=eq.${storyId}&select=*&order=chapter_number.asc`,
          env,
          token,
        );
        return handleRes(res);
      }
      return err(
        'BAD_REQUEST',
        'Missing id or storyId parameter',
        400,
      );
    }

    if (method === 'GET' && pathname.match(/^\/chapters\/[^\/]+$/)) {
      const id = pathname.split('/')[2];
      if (!isValidUuid(id))
        return err('VALIDATION_ERROR', 'Invalid chapter id', 400);
      const res = await sbGet(
        'chapters',
        `id=eq.${id}&select=*`,
        env,
        token,
      );
      const data = await res.json();
      if (!res.ok)
        return upstreamError(res.status, data);
      return json(
        Array.isArray(data) ? data[0] || null : data,
      );
    }

    if (method === 'PUT' && pathname.match(/^\/chapters\/[^\/]+$/)) {
      const id = pathname.split('/')[2];
      if (!isValidUuid(id))
        return err('VALIDATION_ERROR', 'Invalid chapter id', 400);
      const body = (await request.json()) as any;
      const payload: Record<string, unknown> = {};
      if (body.title !== undefined) payload.title = body.title;
      if (body.content !== undefined) payload.content = body.content;
      if (body.chapter_number !== undefined)
        payload.chapter_number = body.chapter_number;
      const res = await sb(
        `/rest/v1/chapters?id=eq.${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
          headers: { Prefer: 'return=representation' },
        },
        env,
        token,
      );
      if (res.ok && body.storyId) {
        await invalidateCache(env.APP_KV, [`cache:chapters:${body.storyId}`]);
      }
      return handleRes(res);
    }

    if (method === 'DELETE' && pathname.match(/^\/chapters\/[^\/]+$/)) {
      const id = pathname.split('/')[2];
      if (!isValidUuid(id))
        return err('VALIDATION_ERROR', 'Invalid chapter id', 400);
      // Look up story_id before delete for cache invalidation
      let storyId: string | null = null;
      try {
        const lookup = await sbGet('chapters', `id=eq.${id}&select=story_id`, env, token);
        if (lookup.ok) {
          const rows = await lookup.json() as Array<{ story_id: string }>;
          if (rows.length > 0) storyId = rows[0].story_id;
        }
      } catch { /* ignore */ }
      const res = await sb(
        `/rest/v1/chapters?id=eq.${id}`,
        { method: 'DELETE' },
        env,
        token,
      );
      if (res.ok && storyId) {
        await invalidateCache(env.APP_KV, [`cache:chapters:${storyId}`]);
      }
      return res.ok
        ? json({ success: true })
        : handleRes(res);
    }

    if (method === 'POST' && pathname === '/stories/views') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return err('VALIDATION_ERROR', 'invalid JSON body', 400);
      }
      if (typeof body?.storyId !== 'string' || !body.storyId.trim()) {
        return err('VALIDATION_ERROR', 'storyId is required', 422);
      }
      const storyId = body.storyId.trim();
      if (!STORY_ID_PATTERN.test(storyId)) {
        return err('VALIDATION_ERROR', 'storyId is invalid', 422);
      }
      if (env.APP_KV) {
        return await incrementStoryView(env, storyId);
      }
      const res = await sb(
        '/rest/v1/rpc/increment_story_views',
        {
          method: 'POST',
          body: JSON.stringify({ story_id_param: storyId }),
        },
        env,
        token,
      );
      return handleRes(res);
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
