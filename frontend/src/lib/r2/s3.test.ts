import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.R2_ACCOUNT_ID = 'acct';
  process.env.R2_ACCESS_KEY_ID = 'ak';
  process.env.R2_SECRET_ACCESS_KEY = 'sk';
  process.env.R2_BUCKET_COVERS = 'covers-bucket';
  process.env.R2_BUCKET_CHAPTERS = 'chapters-bucket';
});

const S3ClientMock = vi.hoisted(() => vi.fn());
const sendMock = vi.hoisted(() => vi.fn());

vi.mock('@aws-sdk/client-s3', () => {
  class PutObjectCommand {
    input: unknown;
    type = 'PutObjectCommand';
    constructor(input: unknown) {
      this.input = input;
    }
  }
  class GetObjectCommand {
    input: unknown;
    type = 'GetObjectCommand';
    constructor(input: unknown) {
      this.input = input;
    }
  }
  class DeleteObjectCommand {
    input: unknown;
    type = 'DeleteObjectCommand';
    constructor(input: unknown) {
      this.input = input;
    }
  }
  class DeleteObjectsCommand {
    input: unknown;
    type = 'DeleteObjectsCommand';
    constructor(input: unknown) {
      this.input = input;
    }
  }
  class ListObjectsV2Command {
    input: unknown;
    type = 'ListObjectsV2Command';
    constructor(input: unknown) {
      this.input = input;
    }
  }
  return {
    S3Client: S3ClientMock,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    DeleteObjectsCommand,
    ListObjectsV2Command,
  };
});

describe('r2 s3 client', () => {
  beforeEach(() => {
    vi.resetModules();
    S3ClientMock.mockClear();
    sendMock.mockClear();
    sendMock.mockImplementation(async () => ({}));
    S3ClientMock.mockImplementation(function () {
      return { send: sendMock };
    });
  });

  it('reuses a single S3Client instance across calls', async () => {
    const { getS3Client } = await import('./s3');
    const a = getS3Client({ accessKeyId: 'ak', secretAccessKey: 'sk' });
    const b = getS3Client({ accessKeyId: 'ak', secretAccessKey: 'sk' });
    expect(a).toBe(b);
    expect(S3ClientMock).toHaveBeenCalledTimes(1);
  });

  it('putObject reuses the cached client across requests', async () => {
    const { putObject } = await import('./s3');
    await putObject('chapters-bucket', 'chapters/x.jpg', new Uint8Array(1), 'image/jpeg');
    await putObject('chapters-bucket', 'chapters/y.jpg', new Uint8Array(1), 'image/jpeg');
    expect(S3ClientMock).toHaveBeenCalledTimes(1);
  });

  it('maps folders to buckets (avatars goes to covers)', async () => {
    const { getBucketForFolder } = await import('./s3');
    expect(getBucketForFolder('chapters')).toBe('chapters-bucket');
    expect(getBucketForFolder('covers')).toBe('covers-bucket');
    expect(getBucketForFolder('avatars')).toBe('covers-bucket');
  });

  describe('validateSafeDeletePrefix', () => {
    it('accepts safe cover keys and prefixes', async () => {
      const { validateSafeDeletePrefix } = await import('./s3');
      expect(validateSafeDeletePrefix('covers/123e4567-e89b-12d3-a456-426614174000.webp')).toBe(true);
      expect(validateSafeDeletePrefix('covers/comic-slug.jpg')).toBe(true);
    });

    it('accepts safe chapter prefixes', async () => {
      const { validateSafeDeletePrefix } = await import('./s3');
      expect(validateSafeDeletePrefix('chapters/123e4567-e89b-12d3-a456-426614174000/')).toBe(true);
      expect(validateSafeDeletePrefix('chapters/123e4567-e89b-12d3-a456-426614174000/chapter-1/')).toBe(true);
      expect(validateSafeDeletePrefix('chapters/comic-slug/chapter-12/')).toBe(true);
      expect(validateSafeDeletePrefix('chapters/comic-slug/')).toBe(true);
    });

    it('rejects dangerous and wide wipe prefixes', async () => {
      const { validateSafeDeletePrefix } = await import('./s3');
      expect(validateSafeDeletePrefix('')).toBe(false);
      expect(validateSafeDeletePrefix('   ')).toBe(false);
      expect(validateSafeDeletePrefix('/')).toBe(false);
      expect(validateSafeDeletePrefix('covers')).toBe(false);
      expect(validateSafeDeletePrefix('covers/')).toBe(false);
      expect(validateSafeDeletePrefix('chapters')).toBe(false);
      expect(validateSafeDeletePrefix('chapters/')).toBe(false);
      expect(validateSafeDeletePrefix('../covers/hack.jpg')).toBe(false);
      expect(validateSafeDeletePrefix('chapters/../../root')).toBe(false);
      expect(validateSafeDeletePrefix('\\windows\\path')).toBe(false);
    });
  });

  describe('extractR2KeyFromUrl', () => {
    it('extracts keys from /api/media URLs', async () => {
      const { extractR2KeyFromUrl } = await import('./s3');
      expect(extractR2KeyFromUrl('/api/media/covers/123.webp')).toBe('covers/123.webp');
      expect(extractR2KeyFromUrl('/api/media/chapters/comic/chapter-1/001.jpg?v=1')).toBe(
        'chapters/comic/chapter-1/001.jpg'
      );
    });

    it('extracts keys from /api/admin/r2/file URLs', async () => {
      const { extractR2KeyFromUrl } = await import('./s3');
      expect(extractR2KeyFromUrl('/api/admin/r2/file/covers/456.jpg')).toBe('covers/456.jpg');
    });

    it('extracts keys from direct relative paths', async () => {
      const { extractR2KeyFromUrl } = await import('./s3');
      expect(extractR2KeyFromUrl('covers/comic-789.png')).toBe('covers/comic-789.png');
      expect(extractR2KeyFromUrl('chapters/comic-789/chapter-1/page-1.webp')).toBe(
        'chapters/comic-789/chapter-1/page-1.webp'
      );
    });

    it('returns null for empty, placeholder SVG, and path traversal', async () => {
      const { extractR2KeyFromUrl } = await import('./s3');
      expect(extractR2KeyFromUrl('')).toBe(null);
      expect(extractR2KeyFromUrl(null)).toBe(null);
      expect(extractR2KeyFromUrl(undefined)).toBe(null);
      expect(extractR2KeyFromUrl('/placeholder.svg')).toBe(null);
      expect(extractR2KeyFromUrl('data:image/svg+xml,...')).toBe(null);
      expect(extractR2KeyFromUrl('../../../etc/passwd')).toBe(null);
    });
  });

  describe('deleteObject', () => {
    it('calls DeleteObjectCommand with bucket and key', async () => {
      const { deleteObject } = await import('./s3');
      await deleteObject('covers-bucket', 'covers/123e4567-e89b-12d3-a456-426614174000.webp');
      expect(sendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'DeleteObjectCommand',
          input: {
            Bucket: 'covers-bucket',
            Key: 'covers/123e4567-e89b-12d3-a456-426614174000.webp',
          },
        })
      );
    });

    it('throws when key fails safe validation', async () => {
      const { deleteObject } = await import('./s3');
      await expect(deleteObject('covers-bucket', 'covers/')).rejects.toThrow(/Unsafe key/);
    });

    it('silently resolves on NoSuchKey error (idempotent)', async () => {
      sendMock.mockRejectedValueOnce(new Error('NoSuchKey: The specified key does not exist.'));
      const { deleteObject } = await import('./s3');
      await expect(
        deleteObject('covers-bucket', 'covers/123e4567-e89b-12d3-a456-426614174000.webp')
      ).resolves.not.toThrow();
    });
  });

  describe('deleteObjectsByPrefix', () => {
    it('deletes objects matching prefix in batches and handles pagination (>1000)', async () => {
      // First page has 1000 items, truncated = true
      // Second page has 5 items, truncated = false
      const page1Objects = Array.from({ length: 1000 }, (_, i) => ({
        Key: `chapters/comic-1/chapter-1/page-${i + 1}.jpg`,
      }));
      const page2Objects = Array.from({ length: 5 }, (_, i) => ({
        Key: `chapters/comic-1/chapter-1/page-${1000 + i + 1}.jpg`,
      }));

      sendMock
        .mockResolvedValueOnce({
          Contents: page1Objects,
          IsTruncated: true,
          NextContinuationToken: 'token-page-2',
        })
        .mockResolvedValueOnce({}) // DeleteObjectsCommand for page 1
        .mockResolvedValueOnce({
          Contents: page2Objects,
          IsTruncated: false,
        })
        .mockResolvedValueOnce({}); // DeleteObjectsCommand for page 2

      const { deleteObjectsByPrefix } = await import('./s3');
      const result = await deleteObjectsByPrefix('chapters-bucket', 'chapters/comic-1/chapter-1/');

      expect(result.deletedCount).toBe(1005);
      expect(sendMock).toHaveBeenCalledTimes(4);
    });

    it('throws when prefix is unsafe', async () => {
      const { deleteObjectsByPrefix } = await import('./s3');
      await expect(deleteObjectsByPrefix('chapters-bucket', 'chapters/')).rejects.toThrow(
        /Unsafe prefix/
      );
    });
  });
});
