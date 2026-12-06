import { createClient } from '@/lib/api/server';
import { getGatewayUrl } from '@/lib/utils/gateway-url';

/**
 * Gateway paths are built by interpolating ids (`/api/admin/categories/${id}`). A dot segment or
 * an encoded separator in an id would let URL normalisation retarget the request to another
 * admin endpoint, so reject them before any request is made. Query strings are not checked.
 */
export function assertSafeApiPath(path: string): void {
  const pathname = path.split(/[?#]/, 1)[0];
  if (
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname.includes('\\') ||
    /(^|\/)\.{1,2}(\/|$)/.test(pathname) ||
    /%(2e|2f|5c)/i.test(pathname)
  ) {
    throw new Error('Unsafe API path');
  }
}

export async function fetchApi(path: string, init: RequestInit = {}): Promise<Response> {
  assertSafeApiPath(path);
  const gatewayUrl = getGatewayUrl();
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (data.session?.access_token) {
    headers.set('Authorization', `Bearer ${data.session.access_token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('X-Request-Id')) {
    headers.set('X-Request-Id', `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  }
  const res = await fetch(`${gatewayUrl}${path}`, { ...init, headers });
  if (!res.ok) {
    // ponytail: console sink matches repo convention; fields bounded (no user/url values)
    const traceId = res.headers.get('x-trace-id') || res.headers.get('x-request-id') || headers.get('X-Request-Id');
    console.warn(
      { event: 'gateway_request_failed', path, status: res.status, statusText: res.statusText, traceId },
      'gateway request failed',
    );
  }
  return res;
}

// ponytail: mirrors apiClient's inline error chain; shared by all action modules
export async function messageFromResponse(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json(); // ponytail: legacy/mock APIs send mixed shapes (string or {code,message}); mirrors apiClient's pattern
    const errObj = body as { error?: unknown; message?: unknown };
    const error =
      typeof errObj.error === 'string'
        ? errObj.error
        : typeof errObj.error === 'object' &&
            errObj.error !== null &&
            typeof (errObj.error as { message?: unknown }).message === 'string'
          ? ((errObj.error as { message: string }).message as string)
          : undefined;
    return (
      error ??
      (typeof errObj.message === 'string' ? errObj.message : undefined) ??
      (res.statusText || `HTTP Error ${res.status}`)
    );
  } catch {
    return res.statusText || `HTTP Error ${res.status}`;
  }
}
