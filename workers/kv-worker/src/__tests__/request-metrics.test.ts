/**
 * F-5 / F-1 (performance audit 2026-12-03)
 * - normalizeRoute: UUID/numeric segments → `:id` (bounded log cardinality)
 * - recordRequestMetric: emits a stable JSON line (Workers Logs channel)
 *   and never throws — telemetry must not break a request.
 * - handleRes (F-1): upstream body passes through unparsed — the gateway
 *   wrap is unchanged, so the wire shape is identical to the old
 *   parse-then-reserialize path.
 */
import { describe, expect, it, vi } from 'vitest';
import { normalizeRoute, recordRequestMetric } from '../utils/request-metrics';
import { handleRes } from '../utils/supabase-client';

describe('normalizeRoute', () => {
  it('collapses UUID segments to :id', () => {
    expect(
      normalizeRoute(
        '/api/stories/a0000000-0000-0000-0000-000000000001/chapters',
      ),
    ).toBe('/api/stories/:id/chapters');
  });
  it('collapses numeric segments to :id', () => {
    expect(normalizeRoute('/api/admin/audit/12')).toBe('/api/admin/audit/:id');
  });
  it('keeps literal segments', () => {
    expect(normalizeRoute('/api/stories/views')).toBe('/api/stories/views');
    expect(normalizeRoute('/health')).toBe('/health');
  });
  it('handles root', () => {
    expect(normalizeRoute('/')).toBe('/');
  });
});

describe('recordRequestMetric (F-5)', () => {
  it('emits one stable JSON line with method/route/status/duration_ms', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const env = {}; // ANALYTICS_DATA unbound — must be a no-op, not a throw
    recordRequestMetric(
      new Request('https://kv.api/stories/a0000000-0000-0000-0000-000000000001', {
        method: 'GET',
      }),
      new Response('ok', { status: 200 }),
      42,
      env,
    );
    expect(log).toHaveBeenCalledTimes(1);
    const line = JSON.parse(log.mock.calls[0][0] as string);
    expect(line).toMatchObject({
      event: 'request',
      method: 'GET',
      route: '/stories/:id',
      status: 200,
      duration_ms: 42,
    });
    log.mockRestore();
  });

  it('never throws, even with a null response and a bad env', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(() =>
      recordRequestMetric(
        new Request('https://kv.api/health', { method: 'GET' }),
        null,
        5,
        { ANALYTICS_DATA: undefined },
      ),
    ).not.toThrow();
    const line = JSON.parse(log.mock.calls[0][0] as string);
    expect(line.status).toBe(500);
    log.mockRestore();
  });
});

describe('handleRes F-1 (pass-through, no double encode)', () => {
  it('returns the upstream body byte-for-byte (single serialize total)', async () => {
    const body = JSON.stringify({ items: [{ id: 'x', n: 1 }], total: 1 });
    const upstream = new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await handleRes(upstream);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(body); // byte-identical pass-through
    expect(res.headers.get('Content-Type')).toBe('application/json');
  });

  it('still maps upstream errors through upstreamError', async () => {
    const upstream = new Response('boom', { status: 403 });
    const res = await handleRes(upstream);
    expect(res.status).toBe(403);
    const body = (await res.json()) as any;
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('SUPABASE_ERROR');
  });

  it('empty body → success true', async () => {
    const res = await handleRes(new Response(null, { status: 200 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true } as any);
  });
});
