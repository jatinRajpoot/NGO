import { getSoftwareSettings } from '../../../lib/admin-system-store';
import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/portal-auth';
import { createMembershipApplication } from '../../../lib/portal-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { readJsonBody } from '../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const memberApplyLimiter = createRateLimiter({ maxAttempts: 15, windowMs: 10 * 60 * 1000 });

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = memberApplyLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many applications submitted. Please try again later.' },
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
    const access = await getSoftwareSettings('access-settings') || {};
    if (access.allowPublicRegistration === false) {
      return NextResponse.json({ ok: false, error: 'Online membership registration is currently closed.' }, { status: 403, headers: NO_STORE });
    }
    const res = await createMembershipApplication(body, { requireApproval: access.requireAdminApproval !== false });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, application: res.application }, { status: 201, headers: NO_STORE });
  } catch (err) {
    console.error(`[members/apply] application failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
