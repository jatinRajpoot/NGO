import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/portal-auth';
import { renewHealthCard } from '../../../lib/healthcare-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { readJsonBody } from '../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const renewLimiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000 });

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = renewLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const parsed = await readJsonBody(request, 64 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400, headers: NO_STORE });
    }

    const healthId = String(body.healthId || '').trim();
    const mobile = String(body.mobile || '').trim();
    const paymentRef = String(body.paymentRef || '').trim();
    if (!healthId || mobile.replace(/\D/g, '').length < 10 || !paymentRef) {
      return NextResponse.json(
        { ok: false, error: 'Health ID, registered mobile number, and payment reference are required to renew.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const res = await renewHealthCard({ healthId, mobile, paymentRef });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status || 400, headers: NO_STORE });
    }

    const renewal = Array.isArray(res.healthCard?.renewals) ? res.healthCard.renewals[0] : null;
    return NextResponse.json(
      {
        ok: true,
        healthCard: res.healthCard,
        renewal: renewal
          ? {
              renewedAt: renewal.renewedAt,
              previousValidUntil: renewal.previousValidUntil,
              newValidUntil: renewal.newValidUntil,
              feeRs: renewal.feeRs,
              paymentRef: renewal.paymentRef,
            }
          : null,
      },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    console.error(`[health-cards/renew] renewal failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
