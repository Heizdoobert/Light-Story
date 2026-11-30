import "server-only";

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  type _Object,
} from "@aws-sdk/client-s3";

export const R2_BUCKET_COVERS =
  process.env.R2_BUCKET_COVERS ||
  process.env.NEXT_PUBLIC_R2_BUCKET_COVERS ||
  "";
export const R2_BUCKET_CHAPTERS =
  process.env.R2_BUCKET_CHAPTERS ||
  process.env.NEXT_PUBLIC_R2_BUCKET_CHAPTERS ||
  "";

export function getBucketForFolder(folder: string): string {
  const normalized = folder.toLowerCase();
  if (normalized.includes("cover") || normalized.includes("avatar")) return R2_BUCKET_COVERS;
  return R2_BUCKET_CHAPTERS;
}

export function contentKey(bucket: string, key: string): string {
  const { host } = new URL(
    bucket.includes("://") ? bucket : `https://${bucket}.r2.dev`,
  );
  return `${host}/${key.replace(/^\/+/, "")}`;
}

let cachedClient: S3Client | null = null;

export function getS3Client(token: {
  accessKeyId: string;
  secretAccessKey: string;
}): S3Client {
  if (cachedClient) return cachedClient;

  const accountId = process.env.R2_ACCOUNT_ID;
  const endpoint =
    process.env.R2_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  if (!endpoint) {
    throw new Error("R2_ENDPOINT or R2_ACCOUNT_ID is not configured");
  }

  cachedClient = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: token.accessKeyId,
      secretAccessKey: token.secretAccessKey,
    },
  });
  return cachedClient;
}

export async function putObject(
  bucket: string,
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Missing R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY environment variables.");
  }
  const client = getS3Client({
    accessKeyId,
    secretAccessKey,
  });
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function getObject(
  bucket: string,
  key: string,
): Promise<{ body: Uint8Array | undefined; contentType?: string }> {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Missing R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY environment variables.");
  }
  const client = getS3Client({
    accessKeyId,
    secretAccessKey,
  });
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await client.send(command);
  const body = response.Body
    ? Buffer.from(await response.Body.transformToByteArray())
    : undefined;
  return { body, contentType: response.ContentType };
}

export function isStorageConfigured(): boolean {
  return Boolean(
    R2_BUCKET_COVERS &&
    R2_BUCKET_CHAPTERS &&
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY,
  );
}

// ── Safe Delete & Sanitization Helpers ──────────────────────────

const SAFE_PREFIX_PATTERNS = [
  /^covers\/[0-9a-fA-F-]{36}(\.[a-zA-Z0-9]+)?$/,
  /^covers\/[a-zA-Z0-9_\-]+\.[a-zA-Z0-9]+$/,
  /^chapters\/[0-9a-fA-F-]{36}\/$/,
  /^chapters\/[0-9a-fA-F-]{36}\/chapter-[0-9a-zA-Z_\-]+\/?$/,
  /^chapters\/[a-zA-Z0-9_\-]+\/chapter-[0-9a-zA-Z_\-]+\/?$/,
  /^chapters\/[a-zA-Z0-9_\-]+\/$/,
  /^avatars\/[0-9a-fA-F-]{36}(\.[a-zA-Z0-9]+)?$/,
  /^uploads\/[0-9a-fA-F-]{8,36}(\.[a-zA-Z0-9]+)?$/,
];

/**
 * Validates that a key or prefix is safe to delete, preventing accidental full-bucket wipes
 * or path traversal attacks.
 */
export function validateSafeDeletePrefix(prefix: string): boolean {
  if (!prefix || typeof prefix !== 'string') return false;
  const trimmed = prefix.trim();
  if (trimmed.length === 0) return false;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('/')) return false;
  // Disallow bare folder names that would wipe an entire category
  if (['covers', 'covers/', 'chapters', 'chapters/', 'avatars', 'avatars/', 'uploads', 'uploads/'].includes(trimmed)) {
    return false;
  }
  return SAFE_PREFIX_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Extracts pure R2 key from an API media URL, admin file URL, or direct key.
 */
export function extractR2KeyFromUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('..')) return null;

  // Ignore data URIs or svg placeholders
  if (trimmed.startsWith('data:') || trimmed.includes('<svg') || trimmed.endsWith('.svg')) return null;

  // Strip query parameters
  const noQuery = trimmed.split('?')[0];

  const MEDIA_PREFIX = '/api/media/';
  const ADMIN_FILE_PREFIX = '/api/admin/r2/file/';

  if (noQuery.startsWith(MEDIA_PREFIX)) {
    return noQuery.slice(MEDIA_PREFIX.length);
  }
  if (noQuery.startsWith(ADMIN_FILE_PREFIX)) {
    return noQuery.slice(ADMIN_FILE_PREFIX.length);
  }

  // Handle absolute URL like https://pub-xxx.r2.dev/covers/foo.webp
  try {
    const parsed = new URL(noQuery);
    const pathname = parsed.pathname.replace(/^\/+/, '');
    if (pathname.startsWith('api/media/')) return pathname.slice('api/media/'.length);
    if (pathname.startsWith('api/admin/r2/file/')) return pathname.slice('api/admin/r2/file/'.length);
    return pathname || null;
  } catch {
    // Relative key: covers/... or chapters/...
    if (noQuery.startsWith('covers/') || noQuery.startsWith('chapters/') || noQuery.startsWith('avatars/') || noQuery.startsWith('uploads/')) {
      return noQuery;
    }
  }

  return null;
}

/**
 * Deletes a single object from Cloudflare R2 bucket.
 * Idempotent: non-existent keys resolve cleanly.
 */
export async function deleteObject(bucket: string, key: string): Promise<void> {
  if (!validateSafeDeletePrefix(key)) {
    throw new Error(`[R2 S3] Unsafe key for deletion: "${key}"`);
  }
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Missing R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY environment variables.");
  }
  const client = getS3Client({ accessKeyId, secretAccessKey });
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err: unknown) {
    // S3 Delete is idempotent; log warning but don't fail if already gone
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes('NoSuchKey') && !msg.includes('404')) {
      throw err;
    }
  }
}

/**
 * Deletes all objects matching a prefix from Cloudflare R2 bucket.
 * Handles pagination for folders with > 1000 objects.
 */
export async function deleteObjectsByPrefix(
  bucket: string,
  prefix: string,
): Promise<{ deletedCount: number }> {
  if (!validateSafeDeletePrefix(prefix)) {
    throw new Error(`[R2 S3] Unsafe prefix for batch deletion: "${prefix}"`);
  }
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Missing R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY environment variables.");
  }
  const client = getS3Client({ accessKeyId, secretAccessKey });

  let deletedCount = 0;
  let isTruncated = true;
  let continuationToken: string | undefined = undefined;

  while (isTruncated) {
    const listRes: ListObjectsV2CommandOutput = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        MaxKeys: 1000,
        ContinuationToken: continuationToken,
      }),
    );

    const objects: _Object[] = listRes.Contents || [];
    if (objects.length > 0) {
      const keysToDelete: string[] = objects
        .map((obj: _Object) => obj.Key)
        .filter((k: string | undefined): k is string => Boolean(k));

      if (keysToDelete.length > 0) {
        await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: keysToDelete.map((k: string) => ({ Key: k })),
              Quiet: true,
            },
          }),
        );
        deletedCount += keysToDelete.length;
      }
    }

    isTruncated = Boolean(listRes.IsTruncated);
    continuationToken = listRes.NextContinuationToken;
  }

  return { deletedCount };
}
