import { NextResponse } from 'next/server';
import { isNeonConfigured, neonHealthCheck } from '../../lib/neon-db.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function healthResponse({ healthy, storage, db }) {
  return NextResponse.json(
    {
      ok: healthy,
      status: healthy ? 'healthy' : 'unhealthy',
      storage,
      db,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    }
  );
}

function currentStorage() {
  if (isNeonConfigured()) return 'neon';
  return (typeof process.env.GALLERY_BUCKET === 'string' && process.env.GALLERY_BUCKET.trim().length > 0 ? 'gcs' : 'local');
}

// Async when Neon is configured (awaits neonHealthCheck); synchronous fast
// path otherwise so container health checks never block on a DB round-trip.
export function GET() {
  if (!isNeonConfigured()) {
    return healthResponse({
      healthy: true,
      storage: currentStorage(),
      db: { configured: false, ok: true },
    });
  }
  return (async () => {
    const db = await neonHealthCheck();
    return healthResponse({
      healthy: Boolean(db.ok),
      storage: 'neon',
      db,
    });
  })();
}
