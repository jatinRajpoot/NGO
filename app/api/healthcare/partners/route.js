import { NextResponse } from 'next/server';
import { HEALTHCARE_CATEGORIES, listHealthcarePartners } from '../../../lib/healthcare-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const partnersLimiter = createRateLimiter({ maxAttempts: 120, windowMs: 10 * 60 * 1000 });

export async function GET(request) {
  try {
    const limit = partnersLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const url = new URL(request.url);
    const partners = await listHealthcarePartners({
      category: url.searchParams.get('category') || 'all',
      state: url.searchParams.get('state') || '',
      district: url.searchParams.get('district') || '',
      q: url.searchParams.get('q') || '',
      activeOnly: true,
    });

    return NextResponse.json(
      { ok: true, partners, categories: HEALTHCARE_CATEGORIES, total: partners.length },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    console.error(`[healthcare/partners] list failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
