import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

function makeExpiredToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp: 0 }));
  return `${header}.${payload}.sig`;
}

function makeValidToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp: 9999999999 }));
  return `${header}.${payload}.sig`;
}

const mockSupabase = {
  auth: { getSession: vi.fn() },
};

const mockApiClient = {
  post: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
};

vi.mock('@/lib/supabase/client', () => ({ supabase: mockSupabase }));
vi.mock('@/lib/api/apiClient', () => ({ apiClient: mockApiClient }));

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getAccessToken', () => {
  it('returns null when no token exists', async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    const { getAccessToken } = await import('./comic.service');
    const token = await getAccessToken();
    expect(token).toBeNull();
  });

  it('returns valid token from localStorage', async () => {
    const validToken = makeValidToken();
    localStorage.setItem('sb-abc-auth-token', JSON.stringify({ access_token: validToken }));

    const { getAccessToken } = await import('./comic.service');
    const token = await getAccessToken();
    expect(token).toBe(validToken);
  });

  it('falls back to supabase getSession when localStorage token is expired', async () => {
    const expiredToken = makeExpiredToken();
    localStorage.setItem('sb-abc-auth-token', JSON.stringify({ access_token: expiredToken }));

    const validToken = makeValidToken();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: validToken } } });

    const { getAccessToken } = await import('./comic.service');
    const token = await getAccessToken();
    expect(token).toBe(validToken);
    expect(mockSupabase.auth.getSession).toHaveBeenCalled();
  });
});

describe('uploadComicCover', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    vi.stubGlobal('crypto', { randomUUID: () => 'mock-uuid' });
    vi.stubEnv('NEXT_PUBLIC_R2_BUCKET_COVERS', 'covers-bucket');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', 'https://gateway.test');
  });

  it('uploads file and returns URL from response', async () => {
    const validToken = makeValidToken();
    localStorage.setItem('sb-abc-auth-token', JSON.stringify({ access_token: validToken }));

    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: { urls: ['https://r2.test/cover.jpg'] } }),
    } as Response);

    const { uploadComicCover } = await import('./comic.service');
    const url = await uploadComicCover(new File(['test'], 'cover.png'));

    expect(url).toBe('https://r2.test/cover.jpg');
    expect(fetch).toHaveBeenCalledWith(
      'https://gateway.test/api/admin/r2/upload',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: `Bearer ${validToken}`,
          'x-r2-bucket': 'covers-bucket',
        }),
      }),
    );
  });

  it('throws when response has error', async () => {
    localStorage.setItem('sb-abc-auth-token', JSON.stringify({ access_token: makeValidToken() }));

    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: { message: 'Upload failed' } }),
    } as Response);

    const { uploadComicCover } = await import('./comic.service');
    await expect(uploadComicCover(new File(['test'], 'cover.png'))).rejects.toThrow('Upload failed');
  });
});

describe('createComic', () => {
  it('sends POST to /api/comics and returns comic', async () => {
    mockApiClient.post.mockResolvedValue({ comic: { id: 'c1', title: 'Test' } });

    const { createComic } = await import('./comic.service');
    const result = await createComic({ title: 'Test', description: 'Desc', coverUrl: 'https://img.test' });

    expect(result.title).toBe('Test');
    expect(mockApiClient.post).toHaveBeenCalledWith('/api/comics', {
      title: 'Test',
      description: 'Desc',
      cover_url: 'https://img.test',
      author: 'Unknown',
      status: 'ongoing',
      category: [],
    });
  });
});

describe('getRecommendations', () => {
  it('calls /api/comics/recommendations with parameters', async () => {
    mockApiClient.get.mockResolvedValue([{ id: 'rec-1', title: 'Rec Comic' }]);
    const { getRecommendations } = await import('./comic.service');
    const result = await getRecommendations('comic-1', 6);
    expect(result).toHaveLength(1);
    expect(mockApiClient.get).toHaveBeenCalledWith('/api/comics/recommendations?comicId=comic-1&limit=6');
  });

  it('normalizes real gateway snake_case rows to ComicContext camelCase', async () => {
    // Real shape observed from GET /comics/recommendations (local gateway + seeded DB):
    // snake_case cover_url/views, status 'published', no coverUrl/viewCount fields.
    // Regression: unnormalized rows left coverUrl undefined, so RecommendedComics
    // fell back to a placehold.co next/image src and crashed the detail page.
    mockApiClient.get.mockResolvedValue([
      {
        id: '30000000-0000-4000-8000-000000000003',
        title: 'Kiếm Ma Đại Lục',
        author: 'Nguyệt Hạ',
        author_id: '20000000-0000-4000-8000-000000000001',
        description: 'Đại lục nơi kiếm khí tung hoành, ma tộc và nhân tộc tranh đoạt thiên địa linh bảo.',
        cover_url: 'https://light-story-assets.workers.dev/covers/kiem-ma-dai-luc.jpg',
        category: 'Huyền Huyễn',
        category_id: '10000000-0000-4000-8000-000000000003',
        status: 'published',
        views: 210500,
        like_count: 18900,
        slug: 'kiem-ma-dai-luc',
        summary: 'Kiếm Ma Đại Lục — tranh hùng kiếm ma, huyết mạch thần kiếm.',
        created_by: null,
        translator: null,
        translator_id: null,
        search_vector: null,
        created_at: '2026-12-16T03:07:45.461+00:00',
        updated_at: '2026-12-16T03:07:45.461+00:00',
      },
    ]);
    const { getRecommendations } = await import('./comic.service');
    const result = await getRecommendations('30000000-0000-4000-8000-000000000001', 6);
    expect(result).toHaveLength(1);
    expect(result[0].coverUrl).toBe('https://light-story-assets.workers.dev/covers/kiem-ma-dai-luc.jpg');
    expect(result[0].cover_url).toBe('https://light-story-assets.workers.dev/covers/kiem-ma-dai-luc.jpg');
    expect(result[0].viewCount).toBe(210500);
    expect(result[0].status).toBe('ongoing');
    expect(result[0].category).toEqual(['Huyền Huyễn']);
    expect(result[0].slug).toBe('kiem-ma-dai-luc');
  });

  it('keeps coverUrl empty string (not undefined) when gateway row has no cover', async () => {
    mockApiClient.get.mockResolvedValue([{ id: 'x1', title: 'No Cover', cover_url: null, views: null }]);
    const { getRecommendations } = await import('./comic.service');
    const result = await getRecommendations('comic-1', 6);
    expect(result[0].coverUrl).toBe('');
    expect(result[0].viewCount).toBe(0);
  });
});
