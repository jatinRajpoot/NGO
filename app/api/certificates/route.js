import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/portal-auth';
import { requestVisitorCertificate, verifyDocumentCode } from '../../lib/portal-store';
import { createRateLimiter, getClientIpKey } from '../../lib/rate-limit';
import { readJsonBody } from '../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const certificateLookupLimiter = createRateLimiter({ maxAttempts: 120, windowMs: 10 * 60 * 1000 });
const certificateCreateLimiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000 });

export async function GET(request) {
  try {
    const limit = certificateLookupLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
      );
    }
    const url = new URL(request.url);
    const code = url.searchParams.get('code') || url.searchParams.get('id') || '';
    if (!code.trim()) {
      return NextResponse.json({ ok: false, error: 'code parameter is required' }, { status: 400, headers: NO_STORE });
    }
    const result = await verifyDocumentCode(code);
    return NextResponse.json({ ok: true, ...result }, { status: result.found ? 200 : 404, headers: NO_STORE });
  } catch (err) {
    console.error(`[certificates] lookup failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = certificateCreateLimiter.consume(getClientIpKey(request));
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
    const res = await requestVisitorCertificate(body);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, certificate: res.certificate }, { status: 201, headers: NO_STORE });
  } catch (err) {
    console.error(`[certificates] creation failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
