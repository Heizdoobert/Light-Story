import { NextResponse } from 'next/server';

// A slow storage host must not pin a server function until the platform limit.
const AVATAR_FETCH_TIMEOUT_MS = 5000;

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB ceiling for avatar images

/**
 * GET /api/avatar?url=...
 * Proxies Supabase Storage avatar images with immutable cache headers.
 * Validates URL origin strictly to prevent SSRF attacks.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  // Strict origin validation to prevent SSRF
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
  }

  // Reject path traversal sequences before checking prefix
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsedUrl.pathname);
  } catch {
    return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
  }
  const normalizedPath = decodedPath.replace(/\/+/g, '/');
  if (normalizedPath.includes('..')) {
    return NextResponse.json({ error: 'URL not allowed' }, { status: 403 });
  }

  // Fail closed: never fall back to a wildcard *.supabase.co host
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    return NextResponse.json({ error: 'Avatar proxy not configured' }, { status: 500 });
  }
  const configuredHost = new URL(supabaseUrl).hostname;

  const isValidSupabaseAvatar =
    parsedUrl.hostname === configuredHost &&
    normalizedPath.startsWith('/storage/v1/object/public/avatars/');

  if (!isValidSupabaseAvatar) {
    return NextResponse.json({ error: 'URL not allowed' }, { status: 403 });
  }

  // Rebuild the fetch target from the SERVER-CONTROLLED base origin (scheme + host)
  // plus the validated, traversal-free path. This strips any user-controlled port,
  // userinfo, or query-string from the URL and pins the host to the configured
  // Supabase origin — so the request can never be forged to an arbitrary host
  // (CodeQL js/request-forgery) and the allowlist above is the single source of truth.
  const targetUrl = new URL(normalizedPath, supabaseUrl);

  try {
    const response = await fetch(targetUrl.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(AVATAR_FETCH_TIMEOUT_MS),
    });
    if (response.redirected || response.type === 'opaqueredirect') {
      return NextResponse.json({ error: 'Redirects not allowed' }, { status: 400 });
    }
    if (response.status >= 300 && response.status < 400) {
      console.error(`[Avatar Proxy] Upstream redirect ${response.status} for ${parsedUrl.pathname}`);
      return NextResponse.json({ error: 'Upstream redirect not allowed' }, { status: 502 });
    }
    if (!response.ok) {
      console.error(`[Avatar Proxy] Upstream returned ${response.status} for ${parsedUrl.pathname}`);
      return NextResponse.json({ error: 'Failed to fetch image' }, { status: response.status });
    }

    const contentType = response.headers.get('Content-Type') || 'image/jpeg';

    // Validate that upstream returns an image
    if (!contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Upstream returned non-image content' }, { status: 502 });
    }

    if (contentType.includes('svg') || contentType === 'image/svg+xml') {
      return NextResponse.json({ error: 'SVG images not supported' }, { status: 400 });
    }

    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_AVATAR_BYTES) {
      return NextResponse.json({ error: 'Image exceeds size limit' }, { status: 503 });
    }

    const buffer = await response.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return NextResponse.json({ error: 'Upstream timed out' }, { status: 504 });
    }
    console.error('[Avatar Proxy] Error:', error);
    return NextResponse.json({ error: 'Error fetching image' }, { status: 500 });
  }
}
