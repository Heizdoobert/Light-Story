import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { supabaseWebhookSchema } from '@/lib/schemas/webhook';
import {
  deleteObject,
  deleteObjectsByPrefix,
  extractR2KeyFromUrl,
  validateSafeDeletePrefix,
  R2_BUCKET_COVERS,
  R2_BUCKET_CHAPTERS,
} from '@/lib/r2/s3';

/**
 * Verify webhook request signature using HMAC-SHA256.
 * Supabase sends the signature in the `x-supabase-signature` header.
 */
function verifySignature(payload: string, signature: string | null, secret: string): boolean {
  if (!secret || !signature) return false;

  try {
    const expectedSignature = createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (sigBuffer.length !== expectedBuffer.length) return false;
    return timingSafeEqual(sigBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

/**
 * POST /api/webhooks/supabase
 * Receives incoming webhook events from Supabase database or auth triggers.
 * Verifies HMAC-SHA256 signature, validates timestamp replay window,
 * and executes consistent R2 storage asset deletion on DELETE events.
 */
export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: 'Failed to read request body' }, { status: 400 });
  }

  // Read secret per-request so env vars injected after boot are picked up
  const webhookSecret = process.env.SUPABASE_WEBHOOK_SECRET || '';

  // Verify webhook signature. Fail closed when the secret is missing unless ALLOW_UNSIGNED_WEBHOOKS=true outside production.
  const signature = request.headers.get('x-supabase-signature');
  if (webhookSecret) {
    if (!verifySignature(rawBody, signature, webhookSecret)) {
      console.warn('[Supabase Webhook] Signature verification failed');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
  } else {
    const allowUnsigned = process.env.ALLOW_UNSIGNED_WEBHOOKS === 'true' && process.env.NODE_ENV !== 'production';
    if (allowUnsigned) {
      console.warn('[Supabase Webhook] SUPABASE_WEBHOOK_SECRET not set; accepting unsigned request because ALLOW_UNSIGNED_WEBHOOKS=true (non-production only)');
    } else {
      console.error('[Supabase Webhook] SUPABASE_WEBHOOK_SECRET is not configured; rejecting request');
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
    }
  }

  // Replay attack prevention: verify x-supabase-timestamp if present (5-minute tolerance window)
  const timestampHeader = request.headers.get('x-supabase-timestamp');
  if (timestampHeader) {
    const rawNum = Number(timestampHeader);
    const parsedTime = Number.isFinite(rawNum) ? rawNum : Date.parse(timestampHeader);
    if (!Number.isFinite(parsedTime) || Math.abs(Date.now() - parsedTime) > 300_000) {
      console.warn('[Supabase Webhook] Expired or invalid timestamp header');
      return NextResponse.json({ error: 'Request timestamp expired or invalid' }, { status: 401 });
    }
  }

  // Parse and validate payload
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const result = supabaseWebhookSchema.safeParse(parsed);
  if (!result.success) {
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
  const payload = result.data;

  const eventType = (payload.type || payload.event || 'unknown').toUpperCase();
  const table = payload.table || (payload.record as Record<string, unknown>)?.id || 'unknown';
  // Log-sanitize: strip newlines (CR/LF) from user-provided webhook values before
  // they reach stdout, to prevent log-injection / CRLF header-smuggling.
  // Form matches CodeQL's recognized StringReplaceSanitizer (.replace(/\n|\r/g, "")).
  const safeLog = (v: unknown) => String(v ?? 'unknown').replace(/\n|\r/g, '');
  console.log(`[Supabase Webhook] Event: ${safeLog(eventType)}, Table: ${safeLog(table)}`);

  let deletedCount = 0;

  // Execute consistent R2 purge on DELETE events
  if (eventType === 'DELETE') {
    const oldData = ((payload.old_record || payload.old || {}) as Record<string, unknown>);
    const id = typeof oldData.id === 'string' ? oldData.id : null;

    if (table === 'stories' && id) {
      // 1. Purge story cover if present
      if (oldData.cover_url && typeof oldData.cover_url === 'string') {
        const coverKey = extractR2KeyFromUrl(oldData.cover_url);
        if (coverKey && validateSafeDeletePrefix(coverKey)) {
          try {
            await deleteObject(R2_BUCKET_COVERS, coverKey);
            deletedCount++;
          } catch (err) {
            console.warn('[Supabase Webhook] Failed to delete story cover from R2:', safeLog(err instanceof Error ? err.message : String(err)));
          }
        }
      }

      // 2. Cascade purge all chapters belonging to this story from R2
      const storyChaptersPrefix = `chapters/${id}/`;
      if (validateSafeDeletePrefix(storyChaptersPrefix)) {
        try {
          const res = await deleteObjectsByPrefix(R2_BUCKET_CHAPTERS, storyChaptersPrefix);
          deletedCount += res.deletedCount;
        } catch (err) {
          console.warn('[Supabase Webhook] Failed to purge story chapters from R2:', safeLog(err instanceof Error ? err.message : String(err)));
        }
      }
    } else if (table === 'chapters') {
      const storyId = typeof oldData.story_id === 'string' ? oldData.story_id : null;
      const chapterNumber = oldData.chapter_number != null ? String(oldData.chapter_number) : null;

      if (storyId && chapterNumber) {
        const chapterPrefix = `chapters/${storyId}/chapter-${chapterNumber}/`;
        if (validateSafeDeletePrefix(chapterPrefix)) {
          try {
            const res = await deleteObjectsByPrefix(R2_BUCKET_CHAPTERS, chapterPrefix);
            deletedCount += res.deletedCount;
          } catch (err) {
            console.warn('[Supabase Webhook] Failed to purge chapter from R2:', safeLog(err instanceof Error ? err.message : String(err)));
          }
        }
      }
    }
  }

  return NextResponse.json(
    {
      received: true,
      event: payload.type || payload.event || 'unknown',
      table: payload.table || undefined,
      deletedCount: eventType === 'DELETE' ? deletedCount : undefined,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
