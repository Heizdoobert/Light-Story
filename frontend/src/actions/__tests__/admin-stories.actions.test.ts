import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GENERIC_ACTION_ERROR } from '../result';
import {
  updateStoryStatus,
  featureStory,
  deleteStoryAdmin,
  updateStory,
  deleteStory,
  bulkUpdateStatus,
  bulkDeleteStories,
} from '../admin-stories.actions';
import * as httpModule from '../http';
import * as nextCache from 'next/cache';
import * as serverApi from '@/lib/api/server';

vi.mock('@/lib/api/server', () => ({
  createClient: vi.fn(),
}));

vi.mock('../http', () => ({
  fetchApi: vi.fn(),
  messageFromResponse: vi.fn(async (res: Response) => {
    try {
      const data = (await res.json()) as { error?: string };
      return data.error || 'Server error';
    } catch {
      return res.statusText || 'Server error';
    }
  }),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

describe('admin-stories.actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(serverApi.createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'user-1', app_metadata: { role: 'superadmin' } } },
          error: null,
        }),
      },
    } as unknown as Awaited<ReturnType<typeof serverApi.createClient>>);
  });

  describe('updateStoryStatus', () => {
    it('updates status successfully and revalidates tags', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await updateStoryStatus({ id: 'story-1', status: 'published' });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'updateStatus', id: 'story-1', status: 'published' }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });

    it('fails with invalid status or empty id', async () => {
      const result = await updateStoryStatus({ id: '', status: 'published' });
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid input');
    });

    it('returns error message when fetchApi returns non-ok response', async () => {
      const mockRes = new Response(JSON.stringify({ error: 'Permission denied' }), { status: 403 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await updateStoryStatus({ id: 'story-1', status: 'archived' });

      expect(result.success).toBe(false);
      expect(result.error).toBe(GENERIC_ACTION_ERROR);
    });
  });

  describe('featureStory', () => {
    it('features story successfully with default isFeatured', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await featureStory({ id: 'story-1' });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'feature', id: 'story-1', isFeatured: true }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });

    it('unfeatures story successfully when isFeatured is false', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await featureStory({ id: 'story-1', isFeatured: false });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'feature', id: 'story-1', isFeatured: false }),
      });
    });
  });

  describe('deleteStoryAdmin', () => {
    it('deletes story as admin successfully and revalidates tags', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await deleteStoryAdmin({ id: 'story-99' });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', id: 'story-99' }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });
  });

  describe('updateStory', () => {
    it('updates story title, description, status successfully', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await updateStory({
        id: 'story-1',
        title: 'New Title',
        description: 'New Desc',
        status: 'completed',
      });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({
          action: 'update',
          id: 'story-1',
          payload: { title: 'New Title', description: 'New Desc', status: 'completed' },
        }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });
  });

  describe('deleteStory', () => {
    it('deletes story successfully', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await deleteStory({ id: 'story-1' });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', id: 'story-1' }),
      });
    });
  });

  describe('bulkUpdateStatus', () => {
    it('bulk updates story statuses successfully', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await bulkUpdateStatus({ ids: ['s1', 's2'], status: 'ongoing' });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'bulkUpdateStatus', ids: ['s1', 's2'], status: 'ongoing' }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });

    it('rejects empty ids array', async () => {
      const result = await bulkUpdateStatus({ ids: [], status: 'ongoing' });
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid input');
    });
  });

  describe('bulkDeleteStories', () => {
    it('returns forbidden error when user lacks admin role', async () => {
      vi.mocked(serverApi.createClient).mockResolvedValue({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1', app_metadata: { role: 'user' } } },
            error: null,
          }),
        },
      } as unknown as Awaited<ReturnType<typeof serverApi.createClient>>);

      const result = await updateStoryStatus({ id: 'story-1', status: 'published' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Bạn không có quyền thực hiện thao tác này');
      expect(httpModule.fetchApi).not.toHaveBeenCalled();
      expect(nextCache.revalidateTag).not.toHaveBeenCalled();
    });

    it('bulk deletes stories successfully', async () => {
      const mockRes = new Response(JSON.stringify({ success: true }), { status: 200 });
      vi.mocked(httpModule.fetchApi).mockResolvedValue(mockRes);

      const result = await bulkDeleteStories({ ids: ['s1', 's2'] });

      expect(result.success).toBe(true);
      expect(httpModule.fetchApi).toHaveBeenCalledWith('/api/admin/stories', {
        method: 'POST',
        body: JSON.stringify({ action: 'bulkDelete', ids: ['s1', 's2'] }),
      });
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin_stories', 'max');
      expect(nextCache.revalidateTag).toHaveBeenCalledWith('admin-dashboard-metrics', 'max');
    });
  });
});
