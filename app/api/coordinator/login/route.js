import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { NO_STORE, jsonResponse, setCoordinatorCookie } from '../../../lib/finance-api';
import { verifyCoordinatorCredentials } from '../../../lib/finance-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const coordinatorLoginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 20 });

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }

  const ipKey = getClientIpKey(request);
  if (coordinatorLoginLimiter.isBlocked(ipKey)) {
    return jsonResponse(
      { ok: false, error: 'Too many login attempts. Please wait a few minutes and try again.' },
      429
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const coord = await verifyCoordinatorCredentials(body.identifier || body.email, body.password);
  if (!coord) {
    coordinatorLoginLimiter.recordFailure(ipKey);
    return jsonResponse({ ok: false, error: 'Invalid coordinator credentials or inactive account.' }, 401);
  }

  coordinatorLoginLimiter.clear(ipKey);
  const res = NextResponse.json({ ok: true, coordinator: coord }, { status: 200, headers: NO_STORE });
  setCoordinatorCookie(res, request, coord);
  return res;
}
