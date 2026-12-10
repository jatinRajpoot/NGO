import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { listAutoPayMandates, registerAutoPayMandate } from '../../../lib/finance-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const autoPayLimiter = createRateLimiter({ maxAttempts: 30 });

export async function GET(request) {
  const url = new URL(request.url);
  const query = url.searchParams.get('query') || url.searchParams.get('ref') || '';
  if (!query.trim()) {
    return jsonResponse({ ok: false, error: 'Provide your mandate reference to check AutoPay status.' }, 400);
  }
  const reference = query.trim().toLowerCase();
  const matches = (await listAutoPayMandates({ query: reference })).filter(m => m.mandateRef.toLowerCase() === reference);
  const sanitized = matches.map((m) => ({
    mandateRef: m.mandateRef,
    status: m.status,
    nextDebitDate: m.nextDebitDate,
  }));
  return jsonResponse({ ok: true, mandates: sanitized }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = autoPayLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many AutoPay registrations. Please try again later.' },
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

  const res = await registerAutoPayMandate(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse({ ok: true, mandate: res.mandate }, 201);
}
