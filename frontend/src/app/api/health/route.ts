import { NextResponse } from 'next/server';
import getServerSupabase from '@/lib/supabase/server';

/**
 * GET /api/health
 * Health check endpoint for container / orchestrator liveness and readiness probes.
 * Verifies database connectivity alongside static status.
 */
export async function GET() {
  const checks: Record<string, string> = {
    status: 'ok',
    worker: 'kv-worker',
    timestamp: new Date().toISOString(),
  };

  // Verify Supabase database connectivity
  try {
    const supabase = getServerSupabase();
    if (supabase && process.env.NODE_ENV !== 'test') {
      const { error } = await supabase.from('profiles').select('id').limit(1);
      checks.database = error ? 'unhealthy' : 'healthy';
    } else {
      checks.database = 'unconfigured';
    }
  } catch {
    checks.database = 'unreachable';
  }

  const isHealthy = checks.database === 'healthy' || checks.database === 'unconfigured';

  // Observability: emit a structured WARN only when something is degraded.
  // The happy path stays silent — this is a high-frequency liveness probe and
  // per-request INFO would be log spam. The degraded branch is exactly where a
  // signal is useful for triage.
  // isHealthy is false exactly when database is 'unhealthy' or 'unreachable'
  // (the only two non-healthy states), so this single condition covers all
  // degraded cases.
  if (!isHealthy) {
    console.warn(JSON.stringify({
      level: 'warn',
      event: 'health.degraded',
      endpoint: '/api/health',
      database: checks.database,
      status: isHealthy ? 200 : 503,
      ts: new Date().toISOString(),
    }));
  }

  return NextResponse.json(checks, { status: isHealthy ? 200 : 503 });
}
