import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { NO_STORE, jsonResponse } from '../../../lib/finance-api';
import { MANAGER_COOKIE_NAME, PORTAL_SESSION_MAX_AGE, createPortalSessionToken, isHttpsRequest, portalCookieOptions } from '../../../lib/portal-auth';
import { authenticateManager } from '../../../lib/manager-partner-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const managerLoginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 20, namespace: 'manager-login' });

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  const ipKey = getClientIpKey(request);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  const limit = await managerLoginLimiter.consumeAsync(ipKey);
  if (!limit.allowed) {
    return jsonResponse({ ok: false, error: 'Too many login attempts. Please wait a few minutes and try again.' }, 429, { 'Retry-After': String(limit.retryAfter || 60) });
  }
  const manager = await authenticateManager(body.identifier || body.email, body.password);
  if (!manager) {
    return jsonResponse({ ok: false, error: 'Invalid manager credentials or inactive account.' }, 401);
  }
  await managerLoginLimiter.resetAsync(ipKey);
  const res = NextResponse.json({ ok: true, manager }, { status: 200, headers: NO_STORE });
  const token = createPortalSessionToken('manager', manager.id, manager.tokenVersion || 1);
  res.cookies.set(MANAGER_COOKIE_NAME, token, { ...portalCookieOptions(isHttpsRequest(request)), maxAge: PORTAL_SESSION_MAX_AGE });
  return res;
}
