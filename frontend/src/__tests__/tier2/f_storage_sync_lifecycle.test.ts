import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHmac } from 'crypto';

const mockDeleteObject = vi.fn().mockResolvedValue(undefined);
const mockDeleteObjectsByPrefix = vi.fn().mockResolvedValue({ deletedCount: 25 });

vi.mock('@/lib/r2/s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/r2/s3')>();
  return {
    ...actual,
    deleteObject: mockDeleteObject,
    deleteObjectsByPrefix: mockDeleteObjectsByPrefix,
    R2_BUCKET_COVERS: 'comic-covers',
    R2_BUCKET_CHAPTERS: 'comic-chapters',
  };
});

vi.mock('next/server', () => {
  class MockNextResponse extends Response {
    static json(data: unknown, init?: ResponseInit) {
      return new Response(JSON.stringify(data), {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init?.headers },
      });
    }
  }
  return { NextResponse: MockNextResponse };
});

const WEBHOOK_SECRET = 'super-secret-sync-key-32-bytes-long';

function signPayload(body: string, secret: string) {
  return createHmac('sha256', secret).update(body).digest('hex');
}

describe('End-to-End Storage Deletion Sync Lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SUPABASE_WEBHOOK_SECRET', WEBHOOK_SECRET);
    vi.stubEnv('NODE_ENV', 'production');
    mockDeleteObject.mockClear();
    mockDeleteObjectsByPrefix.mockClear();
  });

  it('completes full story cascade cleanup: DB row deleted -> Webhook received -> R2 cover & chapters purged', async () => {
    const { POST } = await import('@/app/api/webhooks/supabase/route');
    const storyId = '987fcdeb-51a2-43d7-9876-ba0987654321';

    const payload = JSON.stringify({
      type: 'DELETE',
      table: 'stories',
      schema: 'public',
      record: null,
      old_record: {
        id: storyId,
        title: 'Story to be completely removed',
        cover_url: `https://pub-r2.dev/covers/${storyId}.webp`,
      },
    });

    const timestamp = String(Date.now());
    const signature = signPayload(payload, WEBHOOK_SECRET);

    const request = new Request('http://localhost/api/webhooks/supabase', {
      method: 'POST',
      body: payload,
      headers: {
        'Content-Type': 'application/json',
        'x-supabase-signature': signature,
        'x-supabase-timestamp': timestamp,
      },
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const result = (await response.json()) as { received: boolean; deletedCount: number };
    expect(result.received).toBe(true);
    expect(result.deletedCount).toBeGreaterThan(0);

    // Verify S3 cover deletion called with proper bucket and key
    expect(mockDeleteObject).toHaveBeenCalledTimes(1);
    expect(mockDeleteObject).toHaveBeenCalledWith('comic-covers', `covers/${storyId}.webp`);

    // Verify S3 chapters prefix purge called with proper prefix
    expect(mockDeleteObjectsByPrefix).toHaveBeenCalledTimes(1);
    expect(mockDeleteObjectsByPrefix).toHaveBeenCalledWith(
      'comic-chapters',
      `chapters/${storyId}/`
    );
  });

  it('completes single chapter cleanup: DB chapter deleted -> Webhook received -> R2 chapter folder purged', async () => {
    const { POST } = await import('@/app/api/webhooks/supabase/route');
    const storyId = '987fcdeb-51a2-43d7-9876-ba0987654321';
    const chapterId = '11111111-2222-3333-4444-555555555555';

    const payload = JSON.stringify({
      type: 'DELETE',
      table: 'chapters',
      schema: 'public',
      record: null,
      old_record: {
        id: chapterId,
        story_id: storyId,
        chapter_number: 42,
        title: 'Chapter 42',
      },
    });

    const timestamp = String(Date.now());
    const signature = signPayload(payload, WEBHOOK_SECRET);

    const request = new Request('http://localhost/api/webhooks/supabase', {
      method: 'POST',
      body: payload,
      headers: {
        'Content-Type': 'application/json',
        'x-supabase-signature': signature,
        'x-supabase-timestamp': timestamp,
      },
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    expect(mockDeleteObject).not.toHaveBeenCalled();
    expect(mockDeleteObjectsByPrefix).toHaveBeenCalledWith(
      'comic-chapters',
      `chapters/${storyId}/chapter-42/`
    );
  });
});
