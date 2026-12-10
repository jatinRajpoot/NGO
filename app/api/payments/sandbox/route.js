import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { createGatewaySession, isSandboxPaymentsEnabled } from '../../../lib/finance-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sandboxLimiter = createRateLimiter({ maxAttempts: 20 });

export async function POST(request) {
  if (!isSandboxPaymentsEnabled()) {
    return jsonResponse({ ok: false, error: 'Sandbox payments are disabled in production.' }, 403);
  }
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = sandboxLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many payment session requests. Please try again later.' },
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
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    }
    const res = await createGatewaySession(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, session: res.session }, 201);
  } catch (err) {
    console.error(`[payments/sandbox] session creation failed: ${err?.message || err}`);
    return jsonResponse({ ok: false, error: 'Unable to initialize payment gateway session.' }, 500);
  }
}
