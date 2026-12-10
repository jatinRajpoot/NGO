import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/operations-api';
import { listEvents, registerEventApplicant } from '../../../lib/operations-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const eventApplyLimiter = createRateLimiter({ maxAttempts: 30 });

export async function GET(request) {
  const url = new URL(request.url);
  const tab = url.searchParams.get('tab') || 'all';
  const events = await listEvents({ tab, publicOnly: true });
  return jsonResponse({ ok: true, events }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = eventApplyLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many event registrations. Please try again later.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
          'Retry-After': String(limit.retryAfter),
        },
      }
    );
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const res = await registerEventApplicant(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse({ ok: true, applicant: res.applicant }, 201);
}
