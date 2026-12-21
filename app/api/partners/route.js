import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/admin-auth';
import { jsonResponse } from '../../lib/operations-api';
import { PARTNER_CATEGORIES, applyPartner, listPartners } from '../../lib/partners-store.js';
import { createRateLimiter, getClientIpKey } from '../../lib/rate-limit';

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

const partnerApplyLimiter = createRateLimiter({ maxAttempts: 20, namespace: 'partners-apply' });

export async function GET(request) {
  const url = new URL(request.url);
  const partners = await listPartners({
    category: url.searchParams.get('category') || 'all',
    state: url.searchParams.get('state') || '',
    district: url.searchParams.get('district') || '',
    q: url.searchParams.get('q') || '',
    activeOnly: true,
  });
  return publicJson({ ok: true, partners, categories: PARTNER_CATEGORIES }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = partnerApplyLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many partner applications. Please try again later.' },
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

  const category = String(body.category || '').trim();
  if (category && !PARTNER_CATEGORIES.includes(category)) {
    return jsonResponse(
      { ok: false, error: `Invalid partner category. Choose one of: ${PARTNER_CATEGORIES.join(', ')}.` },
      400
    );
  }
  const organizationName = String(body.organizationName || '').trim();
  const phone = String(body.phone || '').trim();
  if (!organizationName || !phone) {
    return jsonResponse({ ok: false, error: 'Organization name and contact phone are required.' }, 400);
  }

  const res = await applyPartner(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse({ ok: true, partner: res.partner }, 201);
}
