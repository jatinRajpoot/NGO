import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { NO_STORE, jsonResponse } from '../../../lib/finance-api';
import { PARTNER_COOKIE_NAME, PORTAL_SESSION_MAX_AGE, createPortalSessionToken, isHttpsRequest, portalCookieOptions } from '../../../lib/portal-auth';
import { authenticatePartnerAccount } from '../../../lib/manager-partner-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const partnerLoginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 20, namespace: 'partner-login' });

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  const ipKey = getClientIpKey(request);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  const limit = await partnerLoginLimiter.consumeAsync(ipKey);
  if (!limit.allowed) {
    return jsonResponse({ ok: false, error: 'Too many login attempts. Please wait a few minutes and try again.' }, 429, { 'Retry-After': String(limit.retryAfter || 60) });
  }
  const partner = await authenticatePartnerAccount(body.identifier || body.email, body.password);
  if (!partner) {
    return jsonResponse({ ok: false, error: 'Invalid partner credentials or inactive account.' }, 401);
  }
  await partnerLoginLimiter.resetAsync(ipKey);
  const res = NextResponse.json({ ok: true, partner }, { status: 200, headers: NO_STORE });
  const token = createPortalSessionToken('partner', partner.id, partner.tokenVersion || 1);
  res.cookies.set(PARTNER_COOKIE_NAME, token, { ...portalCookieOptions(isHttpsRequest(request)), maxAge: PORTAL_SESSION_MAX_AGE });
  return res;
}
