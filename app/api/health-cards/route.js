import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/portal-auth';
import { applyHealthCard, verifyHealthCardLookup } from '../../lib/healthcare-store';
import { createRateLimiter, getClientIpKey } from '../../lib/rate-limit';
import { readJsonBody } from '../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

// Photo data URLs are capped at ~300 KB binary (~410 KB base64) server-side.
const MAX_PHOTO_DATA_URL_CHARS = 410000;
const APPLY_BODY_MAX_BYTES = 1024 * 1024;

const lookupLimiter = createRateLimiter({ maxAttempts: 60, windowMs: 10 * 60 * 1000 });
const applyLimiter = createRateLimiter({ maxAttempts: 15, windowMs: 10 * 60 * 1000 });

function tooMany(limit) {
  return NextResponse.json(
    { ok: false, error: 'Too many requests. Please try again later.' },
    { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
  );
}

/**
 * Public lookup / QR verification.
 * - healthId + matching mobile or DOB -> full printable card (authenticated).
 * - healthId only (QR scan) -> safe, non-PII summary only.
 * Never returns a bulk list; health cards are never enumerable publicly.
 */
export async function GET(request) {
  try {
    const limit = lookupLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) return tooMany(limit);

    const url = new URL(request.url);
    const healthId = (url.searchParams.get('healthId') || '').trim();
    const mobile = (url.searchParams.get('mobile') || '').trim();
    const dob = (url.searchParams.get('dob') || '').trim();
    if (!healthId) {
      return NextResponse.json({ ok: false, error: 'Health ID is required.' }, { status: 400, headers: NO_STORE });
    }

    const result = await verifyHealthCardLookup({ healthId, mobile, dob });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, verified: false, error: result.error || 'Health card not found.' },
        { status: result.status || 404, headers: NO_STORE }
      );
    }

    if (result.authenticated && result.healthCard) {
      return NextResponse.json(
        { ok: true, verified: true, authenticated: true, level: 'full', healthCard: result.healthCard },
        { status: 200, headers: NO_STORE }
      );
    }

    const summary = result.summary || {};
    const holderName = String(summary.holderName || '');
    return NextResponse.json(
      {
        ok: true,
        verified: true,
        authenticated: false,
        level: 'summary',
        summary: {
          healthId: summary.healthId,
          // Only the first name is exposed publicly; the full registered
          // name is PII and is released solely after mobile/DOB verification.
          holderName: holderName.split(/\s+/).filter(Boolean)[0] || '',
          planType: summary.planType,
          planName: summary.planName,
          status: summary.status,
          issuedAt: summary.issuedAt,
          validUntil: summary.validUntil,
        },
      },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    console.error(`[health-cards] lookup failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = applyLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) return tooMany(limit);

    const parsed = await readJsonBody(request, APPLY_BODY_MAX_BYTES);
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400, headers: NO_STORE });
    }

    const holderName = String(body.holderName || body.name || '').trim();
    const mobileDigits = String(body.mobile || '').replace(/\D/g, '');
    if (!holderName || mobileDigits.length < 10) {
      return NextResponse.json(
        { ok: false, error: 'Full name and a valid 10-digit mobile number are required.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const planType = body.planType === 'family' ? 'family' : 'single';
    if (typeof body.photoDataUrl === 'string' && body.photoDataUrl.length > MAX_PHOTO_DATA_URL_CHARS) {
      return NextResponse.json(
        { ok: false, error: 'Photo is too large. Please upload an image under 300 KB.' },
        { status: 413, headers: NO_STORE }
      );
    }
    if (body.photoDataUrl && !String(body.photoDataUrl).startsWith('data:image/')) {
      return NextResponse.json(
        { ok: false, error: 'Photo must be an image file.' },
        { status: 400, headers: NO_STORE }
      );
    }
    if (planType === 'single' && Array.isArray(body.familyMembers) && body.familyMembers.length > 0) {
      body.familyMembers = [];
    }

    const res = await applyHealthCard({ ...body, planType });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status || 400, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, healthCard: res.healthCard }, { status: 201, headers: NO_STORE });
  } catch (err) {
    console.error(`[health-cards] application failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
