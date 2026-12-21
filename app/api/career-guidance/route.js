import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/admin-auth';
import { jsonResponse } from '../../lib/operations-api';
import { GUIDANCE_TYPES, applyGuidanceProgram, listGuidancePrograms } from '../../lib/partners-store.js';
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

const guidanceApplyLimiter = createRateLimiter({ maxAttempts: 20, namespace: 'career-guidance-apply' });

function normalizeType(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (t === 'training' || t === 'training program' || t === 'training programs') return 'Training Program';
  if (t === 'skills' || t === 'skills course' || t === 'skills courses') return 'Skills Course';
  return 'all';
}

export async function GET(request) {
  const url = new URL(request.url);
  const programs = await listGuidancePrograms({
    type: normalizeType(url.searchParams.get('type')),
    q: url.searchParams.get('q') || '',
    activeOnly: true,
  });
  return publicJson({ ok: true, programs, types: GUIDANCE_TYPES }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = guidanceApplyLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many enrolment applications. Please try again later.' },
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

  const applicantName = String(body.applicantName || body.name || '').trim();
  const phone = String(body.phone || body.mobile || '').trim();
  if (!applicantName || !phone) {
    return jsonResponse({ ok: false, error: 'Your name and mobile number are required.' }, 400);
  }

  const res = await applyGuidanceProgram(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse({ ok: true, application: res.application }, 201);
}
