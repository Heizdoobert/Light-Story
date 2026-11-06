# PATCH-Tags-M2M: Toàn Bộ Patch Triển Khai Many-to-Many Tags

Tài liệu này cung cấp đầy đủ mã nguồn chính xác từng dòng cho 10 tệp tin liên quan đến quan hệ Many-to-Many Tags giữa Story và Comic.

---

## 1. `packages/api-types/index.ts`
Bổ sung interface `Tag` và mở rộng `Story` / `Comic` với `tagIds?: string[]` và `tags?: Tag[]`.

```typescript
/**
 * Unified API response envelope for all endpoints.
 * Used by api-gateway, domain workers, edge functions, and frontend.
 *
 * Also re-exports flattened component schemas from the OpenAPI spec
 * so consumers can import entity/DTO types ergonomically.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  timestamp: string;
  correlationId?: string;
}

export function successResponse<T>(data: T, correlationId?: string): ApiResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString(),
    correlationId,
  };
}

export function errorResponse(
  code: string,
  message: string,
  details?: Record<string, any>,
  correlationId?: string
): ApiResponse {
  return {
    success: false,
    error: { code, message, details },
    timestamp: new Date().toISOString(),
    correlationId,
  };
}

// ── Generated types (paths, operations, components) ───────
import type { components, operations, paths } from './src/generated/index';
export type { paths, operations };

// ── Flattened schema types ────────────────────────────────
export type ApiError = components['schemas']['ApiError'];

// Taxonomy Entities & Augmentations
export interface Tag {
  id: string;
  name: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

// Entities with M2M Tag Support
export type Story = components['schemas']['Story'] & {
  tagIds?: string[];
  tags?: Tag[];
};

export type Comic = {
  id: string;
  title: string;
  slug?: string;
  cover_url?: string;
  author?: string;
  author_id?: string | null;
  description?: string;
  category?: string;
  category_id?: string | null;
  status?: "draft" | "published" | "ongoing" | "completed" | "archived";
  views?: number;
  tagIds?: string[];
  tags?: Tag[];
  created_at?: string;
  updated_at?: string;
};

export type Chapter = components['schemas']['Chapter'];
export type Category = components['schemas']['Category'];
export type Author = components['schemas']['Author'];
export type SiteSetting = components['schemas']['SiteSetting'];

// Story DTOs
export type StoryListRequest = components['schemas']['StoryListRequest'];
export type StoryCreateUpdateRequest = components['schemas']['StoryCreateUpdateRequest'] & {
  tagIds?: string[];
};
export type StoryManageRequest = components['schemas']['StoryManageRequest'];

// Chapter DTOs
export type ChapterListRequest = components['schemas']['ChapterListRequest'];
export type ChapterCreateUpdateRequest = components['schemas']['ChapterCreateUpdateRequest'];
export type ChapterManageRequest = components['schemas']['ChapterManageRequest'];

// Taxonomy DTOs
export type TaxonomyCreateRequest = components['schemas']['TaxonomyCreateRequest'];
export type TaxonomyUpdateRequest = components['schemas']['TaxonomyUpdateRequest'];
export type TaxonomyManageRequest = components['schemas']['TaxonomyManageRequest'];

// Admin DTOs
export type AdminProfileDto = components['schemas']['AdminProfileDto'];
export type AdminProfileUpdateRequest = components['schemas']['AdminProfileUpdateRequest'];
export type AdminAuditLogDto = components['schemas']['AdminAuditLogDto'];
export type AdminAuditLogCreateRequest = components['schemas']['AdminAuditLogCreateRequest'];

// RPC DTOs
export type RpcLikeStoryRequest = components['schemas']['RpcLikeStoryRequest'];
export type RpcUnlikeStoryRequest = components['schemas']['RpcUnlikeStoryRequest'];
export type RpcIncrementViewsRequest = components['schemas']['RpcIncrementViewsRequest'];

// Metrics DTOs
export type SiteMetricsResponse = components['schemas']['SiteMetricsResponse'];
export type RoleDistributionItem = components['schemas']['RoleDistributionItem'];
export type RoleDistributionResponse = components['schemas']['RoleDistributionResponse'];

// Auth DTOs
export type VerifyRecoveryRequest = components['schemas']['VerifyRecoveryRequest'];
export type VerifyRecoveryResponse = components['schemas']['VerifyRecoveryResponse'];

// Analytics types
export type AnalyticsDashboardResponse = components['schemas']['AnalyticsDashboardResponse'];
export type AnalyticsMeta = components['schemas']['AnalyticsMeta'];
export type UserEngagementMetrics = components['schemas']['UserEngagementMetrics'];
export type ContentPerformanceMetrics = components['schemas']['ContentPerformanceMetrics'];
export type InfrastructureMetrics = components['schemas']['InfrastructureMetrics'];
export type AnalyticsTrendPoint = components['schemas']['AnalyticsTrendPoint'];

// Wrapped response types
export type ApiResponse_Empty = components['schemas']['ApiResponse_Empty'];
export type ApiResponse_ErrorOnly = components['schemas']['ApiResponse_ErrorOnly'];
export type ApiResponse_Story = components['schemas']['ApiResponse_Story'];
export type ApiResponse_StoryListData = components['schemas']['ApiResponse_StoryListData'];
export type ApiResponse_Chapter = components['schemas']['ApiResponse_Chapter'];
export type ApiResponse_ChapterListData = components['schemas']['ApiResponse_ChapterListData'];
export type ApiResponse_CategoryList = components['schemas']['ApiResponse_CategoryList'];
export type ApiResponse_SiteMetrics = components['schemas']['ApiResponse_SiteMetrics'];
export type ApiResponse_RoleDistribution = components['schemas']['ApiResponse_RoleDistribution'];
export type ApiResponse_AdminProfileList = components['schemas']['ApiResponse_AdminProfileList'];
export type ApiResponse_AuditLogList = components['schemas']['ApiResponse_AuditLogList'];
export type ApiResponse_AnalyticsDashboard = components['schemas']['ApiResponse_AnalyticsDashboard'];
```

---

## 2. `packages/sdk/src/types.ts` (Trích đoạn cập nhật StoryItem, ComicItem, Tag)
Bổ sung `Tag`, `tagIds?: string[]`, `tags?: Tag[]` vào `packages/sdk/src/types.ts`:

```typescript
// Taxonomy Types
export interface Tag {
  id: string;
  name: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

// Comics Types
export interface ComicItem {
  id: string;
  title: string;
  slug?: string;
  cover_url?: string;
  author?: string;
  status?: string;
  views?: number;
  tagIds?: string[];
  tags?: Tag[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface ComicDetail extends ComicItem {
  description?: string;
  categories?: Array<{ id: string; name: string; slug: string }>;
  chapters?: Array<{ id: string; chapter_number: number; title?: string; created_at?: string }>;
}

// Stories & Category Types
export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
}

export interface StoryItem {
  id: string;
  title: string;
  slug?: string;
  author?: string;
  content?: string;
  status?: string;
  tagIds?: string[];
  tags?: Tag[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}
```

---

## 3. `packages/sdk/src/gateway/clients/stories.ts`
Cập nhật `create`, `update` và bổ sung `addTagToStory`, `removeTagFromStory`:

```typescript
import { HttpClient } from '../../client';
import { StoryItem, CategoryItem, RequestOptions } from '../../types';

export class StoriesClient {
  constructor(private http: HttpClient) {}

  /**
   * List categories across stories/comics.
   */
  public async getCategories(options?: RequestOptions): Promise<CategoryItem[]> {
    return this.http.get<CategoryItem[]>('/api/categories', options);
  }

  /**
   * Record a view event for a story.
   */
  public async recordView(storyId: string, options?: RequestOptions): Promise<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `/api/stories/${encodeURIComponent(storyId)}/view`,
      {},
      options,
    );
  }

  /**
   * List text stories with optional pagination and filters.
   */
  public async list(
    params?: { page?: number; limit?: number; keyword?: string; tag?: string },
    options?: RequestOptions,
  ): Promise<StoryItem[]> {
    return this.http.get<StoryItem[]>('/api/stories', {
      ...options,
      params: {
        ...(params as Record<string, string | number | undefined>),
        ...(options?.params || {}),
      },
    });
  }

  /**
   * Get story details by ID or slug.
   */
  public async getById(idOrSlug: string, options?: RequestOptions): Promise<StoryItem> {
    return this.http.get<StoryItem>(`/api/stories/${encodeURIComponent(idOrSlug)}`, options);
  }

  /**
   * Get a specific chapter of a story.
   */
  public async getChapter(
    storyId: string,
    chapterNumber: number | string,
    options?: RequestOptions,
  ): Promise<{ id: string; chapter_number: number; content: string; title?: string }> {
    return this.http.get(`/api/stories/${encodeURIComponent(storyId)}/chapters/${chapterNumber}`, options);
  }

  /**
   * Create a new story (supports tagIds array).
   */
  public async create(
    storyData: Partial<StoryItem> & { tagIds?: string[] },
    options?: RequestOptions,
  ): Promise<StoryItem> {
    return this.http.post<StoryItem>('/api/stories', storyData, options);
  }

  /**
   * Update an existing story (supports tagIds array).
   */
  public async update(
    storyId: string,
    updates: Partial<StoryItem> & { tagIds?: string[] },
    options?: RequestOptions,
  ): Promise<StoryItem> {
    return this.http.put<StoryItem>(`/api/stories/${encodeURIComponent(storyId)}`, updates, options);
  }

  /**
   * Associate a tag with a story.
   */
  public async addTagToStory(
    storyId: string,
    tagId: string,
    options?: RequestOptions,
  ): Promise<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `/api/stories/${encodeURIComponent(storyId)}/tags`,
      { tagId },
      options,
    );
  }

  /**
   * Remove a tag association from a story.
   */
  public async removeTagFromStory(
    storyId: string,
    tagId: string,
    options?: RequestOptions,
  ): Promise<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(
      `/api/stories/${encodeURIComponent(storyId)}/tags/${encodeURIComponent(tagId)}`,
      options,
    );
  }

  /**
   * Delete a story.
   */
  public async delete(storyId: string, options?: RequestOptions): Promise<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(`/api/stories/${encodeURIComponent(storyId)}`, options);
  }
}
```

---

## 4. `packages/sdk/src/gateway/clients/comics.ts`
Cập nhật `create`, `update` và bổ sung `addTagToComic`, `removeTagFromComic`:

```typescript
import { HttpClient } from '../../client';
import {
  ComicItem,
  ComicDetail,
  ChapterDetail,
  ComicListParams,
  RequestOptions,
} from '../../types';

export class ComicsClient {
  constructor(private http: HttpClient) {}

  /**
   * List comics with query parameters.
   */
  public async list(
    params?: ComicListParams & { tag?: string },
    options?: RequestOptions,
  ): Promise<ComicItem[]> {
    return this.http.get<ComicItem[]>('/api/comics', {
      ...options,
      params: {
        ...(params as Record<string, string | number | undefined>),
        ...(options?.params || {}),
      },
    });
  }

  /**
   * Get personalized or popular comic recommendations.
   */
  public async getRecommendations(options?: RequestOptions): Promise<ComicItem[]> {
    return this.http.get<ComicItem[]>('/api/comics/recommendations', options);
  }

  /**
   * Get detailed information for a specific comic by ID or slug.
   */
  public async getById(idOrSlug: string, options?: RequestOptions): Promise<ComicDetail> {
    return this.http.get<ComicDetail>(`/api/comics/${encodeURIComponent(idOrSlug)}`, options);
  }

  /**
   * Get chapters for a comic.
   */
  public async getChapters(comicId: string, options?: RequestOptions): Promise<ChapterDetail[]> {
    return this.http.get<ChapterDetail[]>(`/api/comics/${encodeURIComponent(comicId)}/chapters`, options);
  }

  /**
   * Get a specific chapter and its page assets.
   */
  public async getChapter(
    comicId: string,
    chapterNumber: number | string,
    options?: RequestOptions,
  ): Promise<ChapterDetail> {
    return this.http.get<ChapterDetail>(
      `/api/comics/${encodeURIComponent(comicId)}/chapters/${chapterNumber}`,
      options,
    );
  }

  /**
   * Create a new comic entry (supports tagIds array).
   */
  public async create(
    comicData: Partial<ComicDetail> & { tagIds?: string[] },
    options?: RequestOptions,
  ): Promise<ComicDetail> {
    return this.http.post<ComicDetail>('/api/comics', comicData, options);
  }

  /**
   * Update an existing comic entry (supports tagIds array).
   */
  public async update(
    comicId: string,
    updates: Partial<ComicDetail> & { tagIds?: string[] },
    options?: RequestOptions,
  ): Promise<ComicDetail> {
    return this.http.put<ComicDetail>(`/api/comics/${encodeURIComponent(comicId)}`, updates, options);
  }

  /**
   * Associate a tag with a comic.
   */
  public async addTagToComic(
    comicId: string,
    tagId: string,
    options?: RequestOptions,
  ): Promise<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `/api/comics/${encodeURIComponent(comicId)}/tags`,
      { tagId },
      options,
    );
  }

  /**
   * Remove a tag association from a comic.
   */
  public async removeTagFromComic(
    comicId: string,
    tagId: string,
    options?: RequestOptions,
  ): Promise<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(
      `/api/comics/${encodeURIComponent(comicId)}/tags/${encodeURIComponent(tagId)}`,
      options,
    );
  }

  /**
   * Delete a comic entry.
   */
  public async delete(comicId: string, options?: RequestOptions): Promise<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(`/api/comics/${encodeURIComponent(comicId)}`, options);
  }
}
```

---

## 5. `frontend/src/lib/schemas/comic.ts`
Bổ sung `tagIds?: string[]` vào Zod schema:

```typescript
import { z } from 'zod';

export const COMIC_STATUSES = [
  'draft',
  'published',
  'ongoing',
  'completed',
  'archived',
] as const;

export const createComicSchema = z.object({
  title: z.string().min(1, 'Tiêu đề không được để trống'),
  author: z.string().optional().default(''),
  author_id: z.string().optional().default(''),
  translator: z.string().optional().default(''),
  translator_id: z.string().optional().default(''),
  category: z.string().optional().default(''),
  tags: z.string().optional().default(''),
  tagIds: z.array(z.string().min(1)).optional(),
  description: z.string().optional().default(''),
  status: z.enum(COMIC_STATUSES).default('published'),
  cover_url: z.string().optional().default(''),
  slug: z.string().optional().default(''),
});

export const updateComicSchema = createComicSchema.partial();

export type CreateComicInput = z.input<typeof createComicSchema>;
export type UpdateComicInput = z.input<typeof updateComicSchema>;
```

---

## 6. `frontend/src/lib/schemas/story.ts`
Tạo mới schema quản lý Story độc lập:

```typescript
import { z } from 'zod';

export const STORY_STATUSES = [
  'draft',
  'published',
  'ongoing',
  'completed',
  'archived',
] as const;

export const createStorySchema = z.object({
  title: z.string().min(1, 'Tiêu đề không được để trống'),
  author: z.string().min(1, 'Tác giả không được để trống'),
  author_id: z.string().optional().default(''),
  description: z.string().optional().default(''),
  category: z.string().optional().default(''),
  tagIds: z.array(z.string().min(1)).optional(),
  status: z.enum(STORY_STATUSES).default('published'),
  cover_url: z.string().optional().default(''),
  slug: z.string().optional().default(''),
  content: z.string().optional().default(''),
});

export const updateStorySchema = createStorySchema.partial();

export type CreateStoryInput = z.input<typeof createStorySchema>;
export type UpdateStoryInput = z.input<typeof updateStorySchema>;
```

---

## 7. `frontend/src/lib/actions/comic.actions.ts`
Cập nhật xử lý Many-to-Many `story_tags`:

```typescript
'use server';

import { revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/lib/constants/cache-tags';
import { ACTION_ADMIN_ROLES, requireActionRole } from '@/lib/security/permission';
import { getServerSupabase } from '@/lib/supabase/server';
import { createComicSchema, updateComicSchema } from '@/lib/schemas/comic';
import type { CreateComicInput, UpdateComicInput } from '@/lib/schemas/comic';

import type { ActionResult } from '@/actions/result';

const slugify = (value: string) =>
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');

async function uniqueSlug(db: NonNullable<Awaited<ReturnType<typeof getServerSupabase>>>, base: string, excludeId?: string): Promise<string> {
  let candidate = base || 'comic';
  for (let i = 2; ; i++) {
    let query = db.from('stories').select('id').eq('slug', candidate);
    if (excludeId) query = query.neq('id', excludeId);
    const { data } = await query.limit(1);
    if (!data || data.length === 0) return candidate;
    candidate = `${base}-${i}`;
  }
}

export async function createComic(data: CreateComicInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const parsed = createComicSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
    }
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const slug = await uniqueSlug(db, (parsed.data.slug || slugify(parsed.data.title)).trim());
    const { data: row, error } = await db
      .from('stories')
      .insert({
        title: parsed.data.title,
        author: parsed.data.author,
        author_id: parsed.data.author_id || null,
        translator: parsed.data.translator,
        translator_id: parsed.data.translator_id || null,
        category: parsed.data.category,
        tags: parsed.data.tags,
        description: parsed.data.description,
        status: parsed.data.status,
        cover_url: parsed.data.cover_url,
        slug,
      })
      .select('id')
      .single();
    if (error || !row) {
      return { success: false, error: error?.message ?? 'Tạo truyện thất bại' };
    }

    // Gán Many-to-Many Tags vào story_tags
    if (parsed.data.tagIds && parsed.data.tagIds.length > 0) {
      const tagRows = parsed.data.tagIds.map((tagId) => ({
        story_id: row.id,
        tag_id: tagId,
      }));
      await db.from('story_tags').insert(tagRows);
    }

    revalidateTag(CACHE_TAGS.COMICS, 'max');
    return { success: true, data: { id: row.id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function updateComic(id: string, data: UpdateComicInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const parsed = updateComicSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
    }
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const { tagIds, ...fields } = parsed.data;
    const updateFields: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
    if (typeof updateFields.slug === 'string' && updateFields.slug.trim()) {
      updateFields.slug = await uniqueSlug(db, slugify(updateFields.slug), id);
    } else {
      delete updateFields.slug;
    }
    const { error } = await db
      .from('stories')
      .update(updateFields)
      .eq('id', id);
    if (error) return { success: false, error: error.message };

    // Cập nhật Many-to-Many Tags trên story_tags
    if (Array.isArray(tagIds)) {
      await db.from('story_tags').delete().eq('story_id', id);
      if (tagIds.length > 0) {
        const tagRows = tagIds.map((tagId) => ({
          story_id: id,
          tag_id: tagId,
        }));
        await db.from('story_tags').insert(tagRows);
      }
    }

    revalidateTag(CACHE_TAGS.COMICS, 'max');
    revalidateTag(CACHE_TAGS.COMIC_DETAIL(id), 'max');
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteComic(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const { error } = await db.from('stories').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidateTag(CACHE_TAGS.COMICS, 'max');
    revalidateTag(CACHE_TAGS.COMIC_DETAIL(id), 'max');
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
```

---

## 8. `frontend/src/lib/actions/story.actions.ts`
Tạo mới Server Actions cho Story:

```typescript
'use server';

import { revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/lib/constants/cache-tags';
import { ACTION_ADMIN_ROLES, requireActionRole } from '@/lib/security/permission';
import { getServerSupabase } from '@/lib/supabase/server';
import { createStorySchema, updateStorySchema } from '@/lib/schemas/story';
import type { CreateStoryInput, UpdateStoryInput } from '@/lib/schemas/story';

import type { ActionResult } from '@/actions/result';

const slugify = (value: string) =>
  value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');

async function uniqueSlug(db: NonNullable<Awaited<ReturnType<typeof getServerSupabase>>>, base: string, excludeId?: string): Promise<string> {
  let candidate = base || 'story';
  for (let i = 2; ; i++) {
    let query = db.from('stories').select('id').eq('slug', candidate);
    if (excludeId) query = query.neq('id', excludeId);
    const { data } = await query.limit(1);
    if (!data || data.length === 0) return candidate;
    candidate = `${base}-${i}`;
  }
}

export async function createStory(data: CreateStoryInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const parsed = createStorySchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
    }
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const slug = await uniqueSlug(db, (parsed.data.slug || slugify(parsed.data.title)).trim());
    const { data: row, error } = await db
      .from('stories')
      .insert({
        title: parsed.data.title,
        author: parsed.data.author,
        author_id: parsed.data.author_id || null,
        category: parsed.data.category,
        description: parsed.data.description,
        status: parsed.data.status,
        cover_url: parsed.data.cover_url,
        slug,
      })
      .select('id')
      .single();
    if (error || !row) {
      return { success: false, error: error?.message ?? 'Tạo truyện thất bại' };
    }

    if (parsed.data.tagIds && parsed.data.tagIds.length > 0) {
      const tagRows = parsed.data.tagIds.map((tagId) => ({
        story_id: row.id,
        tag_id: tagId,
      }));
      await db.from('story_tags').insert(tagRows);
    }

    revalidateTag(CACHE_TAGS.STORIES, 'max');
    return { success: true, data: { id: row.id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function updateStory(id: string, data: UpdateStoryInput): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const parsed = updateStorySchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
    }
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const { tagIds, ...fields } = parsed.data;
    const updateFields: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
    if (typeof updateFields.slug === 'string' && updateFields.slug.trim()) {
      updateFields.slug = await uniqueSlug(db, slugify(updateFields.slug), id);
    } else {
      delete updateFields.slug;
    }
    const { error } = await db
      .from('stories')
      .update(updateFields)
      .eq('id', id);
    if (error) return { success: false, error: error.message };

    if (Array.isArray(tagIds)) {
      await db.from('story_tags').delete().eq('story_id', id);
      if (tagIds.length > 0) {
        const tagRows = tagIds.map((tagId) => ({
          story_id: id,
          tag_id: tagId,
        }));
        await db.from('story_tags').insert(tagRows);
      }
    }

    revalidateTag(CACHE_TAGS.STORIES, 'max');
    revalidateTag(CACHE_TAGS.STORY_DETAIL(id), 'max');
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteStory(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    await requireActionRole(ACTION_ADMIN_ROLES);
    const db = await getServerSupabase();
    if (!db) return { success: false, error: 'Không thể kết nối cơ sở dữ liệu' };
    const { error } = await db.from('stories').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidateTag(CACHE_TAGS.STORIES, 'max');
    revalidateTag(CACHE_TAGS.STORY_DETAIL(id), 'max');
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
```

---

## 9. `frontend/src/components/ui/tag-chip.tsx`
Component `TagChip` hiển thị nhãn và hỗ trợ lọc:

```tsx
"use client";

import React from "react";
import Link from "next/link";
import { Tag as TagIcon } from "lucide-react";
import { ROUTES } from "@/lib/constants/routes";

export interface TagChipProps {
  tag: string | { id: string; name: string; slug?: string };
  size?: "sm" | "md" | "lg";
  variant?: "default" | "purple" | "outline";
  onClick?: (tag: string) => void;
  clickable?: boolean;
  className?: string;
}

export const TagChip: React.FC<TagChipProps> = ({
  tag,
  size = "sm",
  variant = "purple",
  onClick,
  clickable = true,
  className = "",
}) => {
  const tagName = typeof tag === "string" ? tag : tag.name;
  const tagId = typeof tag === "string" ? tag : tag.id;

  const sizeClasses = {
    sm: "px-2.5 py-0.5 text-xs gap-1",
    md: "px-3 py-1 text-xs gap-1.5",
    lg: "px-4 py-1.5 text-sm gap-2",
  }[size];

  const variantClasses = {
    purple:
      "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700 hover:border-purple-500 hover:text-purple-500",
    default:
      "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary hover:text-primary",
    outline:
      "bg-transparent text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-primary hover:text-primary",
  }[variant];

  const content = (
    <span
      className={`inline-flex items-center font-bold rounded-lg border transition cursor-pointer select-none ${sizeClasses} ${variantClasses} ${className}`}
      onClick={() => {
        if (onClick) onClick(tagName);
      }}
    >
      <TagIcon size={size === "lg" ? 14 : 12} className="opacity-70 shrink-0" />
      <span className="truncate">{tagName}</span>
    </span>
  );

  if (!clickable) {
    return content;
  }

  if (onClick) {
    return content;
  }

  return (
    <Link
      href={`${ROUTES.SEARCH}?tag=${encodeURIComponent(tagName)}`}
      title={`Tìm truyện theo nhãn ${tagName}`}
    >
      {content}
    </Link>
  );
};
```

---

## 10. `packages/sdk/src/__tests__/tags-m2m.test.ts`
Unit test Vitest cho SDK helpers và tag filtering:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GatewayClient } from '../index';

describe('Many-to-Many Tags SDK Helpers & Filtering', () => {
  const baseUrl = 'https://api.light-story.test';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('StoriesClient Tag Operations', () => {
    it('creates a story with tagIds payload', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: { id: 'story-1', title: 'Test Novel', tagIds: ['tag-1', 'tag-2'] },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const res = await client.stories.create({
        title: 'Test Novel',
        author: 'Author A',
        tagIds: ['tag-1', 'tag-2'],
      });

      expect(res.id).toBe('story-1');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/stories',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            title: 'Test Novel',
            author: 'Author A',
            tagIds: ['tag-1', 'tag-2'],
          }),
        }),
      );
    });

    it('adds a tag to a story via addTagToStory', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const result = await client.stories.addTagToStory('story-123', 'tag-456');

      expect(result).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/stories/story-123/tags',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ tagId: 'tag-456' }),
        }),
      );
    });

    it('removes a tag from a story via removeTagFromStory', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const result = await client.stories.removeTagFromStory('story-123', 'tag-456');

      expect(result).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/stories/story-123/tags/tag-456',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('filters stories by tag query parameter', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 'story-1', title: 'Tagged Story' }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const list = await client.stories.list({ tag: 'action' });

      expect(list).toEqual([{ id: 'story-1', title: 'Tagged Story' }]);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/stories?tag=action',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });

  describe('ComicsClient Tag Operations', () => {
    it('creates a comic with tagIds payload', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: { id: 'comic-1', title: 'Action Comic', tagIds: ['tag-x'] },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const res = await client.comics.create({
        title: 'Action Comic',
        tagIds: ['tag-x'],
      });

      expect(res.id).toBe('comic-1');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/comics',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            title: 'Action Comic',
            tagIds: ['tag-x'],
          }),
        }),
      );
    });

    it('adds a tag to a comic via addTagToComic', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const result = await client.comics.addTagToComic('comic-123', 'tag-789');

      expect(result).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/comics/comic-123/tags',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ tagId: 'tag-789' }),
        }),
      );
    });

    it('removes a tag from a comic via removeTagFromComic', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const result = await client.comics.removeTagFromComic('comic-123', 'tag-789');

      expect(result).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/comics/comic-123/tags/tag-789',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('filters comics by tag query parameter', async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 'comic-1', title: 'Fantasy Manga' }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );

      const client = new GatewayClient({ baseUrl, fetch: mockFetch });
      const list = await client.comics.list({ tag: 'fantasy' });

      expect(list).toEqual([{ id: 'comic-1', title: 'Fantasy Manga' }]);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.light-story.test/api/comics?tag=fantasy',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });
});
```
