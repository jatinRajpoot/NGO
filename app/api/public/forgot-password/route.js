import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/membership-suite-api';
import { requestMemberPasswordReset, confirmMemberPasswordReset } from '../../../lib/member-recovery';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const resetLimiter = createRateLimiter({ maxAttempts: 20 });

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  const limit = resetLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many recovery attempts. Please try again later.' },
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
  const result = body.step === 'request'
    ? await requestMemberPasswordReset(body.email)
    : await confirmMemberPasswordReset({ token: body.token, newPassword: body.newPassword });
  return jsonResponse(result, result.status);
}
