import {
  DONOR_COOKIE_NAME,
  PORTAL_SESSION_MAX_AGE,
  createPortalSessionToken,
  isHttpsRequest,
  isSameOrigin,
  portalCookieOptions,
} from '../../../lib/portal-auth';
import { authenticateDonorAccount, getDonorWorkspace } from '../../../lib/portal-store';
import { jsonNoStore } from '../../../lib/donor-session';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const donorLoginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 20, namespace: 'donor-login' });

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return jsonNoStore({ ok: false, error: 'forbidden_origin' }, 403);
    }
    const ipKey = getClientIpKey(request);
    const body = await request.json().catch(() => null);
    const identifier =
      typeof body?.identifier === 'string'
        ? body.identifier
        : typeof body?.email === 'string'
        ? body.email
        : typeof body?.donorId === 'string'
        ? body.donorId
        : typeof body?.phone === 'string'
        ? body.phone
        : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!identifier.trim() || !password) {
      return jsonNoStore({ ok: false, error: 'Email/Donor ID and password are required.' }, 400);
    }

    const limit = await donorLoginLimiter.consumeAsync(ipKey);
    if (!limit.allowed) {
      return jsonNoStore(
        { ok: false, error: 'Too many login attempts. Please wait a few minutes and try again.' },
        429,
        { 'Retry-After': String(limit.retryAfter || 60) }
      );
    }

    const donor = await authenticateDonorAccount(identifier, password);
    if (!donor) {
      return jsonNoStore({ ok: false, error: 'Invalid Donor ID, email, or password.' }, 401);
    }

    await donorLoginLimiter.resetAsync(ipKey);
    const workspace = await getDonorWorkspace(donor.id);
    const token = createPortalSessionToken('donor', donor.id, donor.tokenVersion || 1);
    const response = jsonNoStore({ ok: true, donor: workspace || donor }, 200);
    response.cookies.set({
      name: DONOR_COOKIE_NAME,
      value: token,
      ...portalCookieOptions(isHttpsRequest(request)),
      maxAge: PORTAL_SESSION_MAX_AGE,
    });
    return response;
  } catch {
    return jsonNoStore({ ok: false, error: 'internal_error' }, 500);
  }
}
