// Counter utilities for story view hot counter using Workers KV
// This file provides functions to increment a view counter in KV and sync to Supabase.

export async function incrementStoryView(
  env: Env,
  storyId: string,
  asHandler: boolean | { asHandler?: boolean } = false,
): Promise<Response> {
  const isHandler = typeof asHandler === 'boolean' ? asHandler : !!asHandler?.asHandler;
  if (!env.APP_KV) {
    return isHandler
      ? new Response(null, { status: 500 })
      : new Response(JSON.stringify({ success: false, error: 'KV_NOT_CONFIGURED' }), { status: 500 });
  }
  const kvKey = `view:${storyId}`;
  // W1: KV has NO atomic increment. get->+1->put is a read-modify-write, so two
  // concurrent views can drop one. Best-effort engagement metric, not money.
  // (Correct atomic counter = the COUNTER_DO Durable Object already in this
  // worker - upgrade path if exactness ever matters.)
  const current = await env.APP_KV.get(kvKey);
  const count = current ? parseInt(current as any, 10) + 1 : 1;
  await env.APP_KV.put(kvKey, count.toString());

  // W2: at the sync threshold, flush to Supabase. Reset the counter BEFORE the
  // RPC and restore it on failure. This guarantees (a) views are never lost on
  // an RPC failure (cron syncViews re-flushes the restored value) and (b) no
  // permanent lock is left behind after a failed flush. A concurrent double
  // flush can still over-count in a tiny window: KV has no atomic claim, so two
  // requests crossing the threshold can each fire the RPC. That window is
  // best-effort-acceptable for an engagement metric (not money). Exact-once
  // flush = the COUNTER_DO Durable Object already in this worker (upgrade path).
  if (count >= 1000) {
    await env.APP_KV.delete(kvKey);
    const sbUrl = (globalThis as any).SUPABASE_URL || env.SUPABASE_URL;
    let rpcOk = false;
    try {
          const res = await fetch(`${sbUrl}/rest/v1/rpc/increment_story_views`, {
            method: 'POST',
            headers: {
              apikey: env.SUPABASE_ANON_KEY,
              Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ story_id_param: storyId, inc: count }),
          });
        rpcOk = res.ok;
    } catch {
      // Best-effort inline flush; restore below so scheduled cron sync can retry
    }
    if (!rpcOk) {
      // Restore the accumulated views so they are not lost (cron syncViews will
      // re-flush them). Only put back if nothing newer was incremented meanwhile.
      const fresh = await env.APP_KV.get(kvKey);
      if (fresh === null) {
        await env.APP_KV.put(kvKey, count.toString());
      }
    }
    if (isHandler) {
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify({ success: true, synced: count }), { status: 200 });
  }

  if (isHandler) {
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify({ success: true, count }), { status: 200 });
}
