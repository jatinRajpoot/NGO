import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/support-api';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { createBeneficiary, listBeneficiaries } from '../../../lib/support-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_CACHE_CONTROL = 'public, max-age=15, s-maxage=60, stale-while-revalidate=300';
function publicJson(body, status = 200) {
  const response = jsonResponse(body, status);
  if (status === 200) {
    response.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL);
    response.headers.delete('Pragma');
  }
  return response;
}

const beneficiaryLimiter = createRateLimiter({ maxAttempts: 30 });

export async function GET(request) {
  const url = new URL(request.url);
  const beneficiaries = await listBeneficiaries({
    search: url.searchParams.get('q') || '',
    publicOnly: true,
  });
  return publicJson({ ok: true, beneficiaries }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  const limit = beneficiaryLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many aid requests submitted. Please try again later.' },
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

  const res = await createBeneficiary(body, { isDirectPublicRequest: true });
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse(
    {
      ok: true,
      request: {
        trackingCode: res.beneficiary.trackingCode,
        name: res.beneficiary.name,
        category: res.beneficiary.category,
        status: res.beneficiary.status,
      },
    },
    201
  );
}
