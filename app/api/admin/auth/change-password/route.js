import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  SESSION_MAX_AGE,
  cookieOptions,
  createSession,
  isHttpsRequest,
  isSameOrigin,
  requireAdminSession,
  updateAdminPassword,
} from '../../../../lib/admin-auth';
import { createRateLimiter, getClientIpKey } from '../../../../lib/rate-limit';
import { readJsonBody } from '../../../../lib/api-helpers';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
};

const passwordChangeLimiter = createRateLimiter({ maxAttempts: 10, windowMs: 15 * 60 * 1000, namespace: 'admin-change-password' });

function send(body, status, headers = {}) {
  return NextResponse.json(body, {
    status,
    headers: { ...NO_STORE_HEADERS, ...headers },
  });
}

function failure(status, error, message, headers = {}) {
  return send({ ok: false, error, message: message || error }, status, headers);
}

function hasJsonContentType(request) {
  const header = request?.headers?.get ? request.headers.get('content-type') : null;
  if (typeof header !== 'string' || header.trim() === '') return false;
  const mediaType = header.split(';', 1)[0].trim().toLowerCase();
  return mediaType === 'application/json' || mediaType.endsWith('+json');
}

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return failure(403, 'forbidden_origin', 'Request origin is not allowed.');
    }

    const isAuth = await requireAdminSession(request);
    if (!isAuth) {
      return failure(401, 'unauthorized', 'You must be logged in to change your password.');
    }

    const rateLimitKey = getClientIpKey(request);
    if (await passwordChangeLimiter.isBlockedAsync(rateLimitKey)) {
      const retryAfter = await passwordChangeLimiter.retryAfterSecondsAsync(rateLimitKey);
      return failure(
        429,
        'rate_limited',
        'Too many failed attempts. Please try again later.',
        { 'Retry-After': String(retryAfter) }
      );
    }

    if (!hasJsonContentType(request)) {
      return failure(400, 'invalid_request', 'Content-Type must be application/json.');
    }

    const parsed = await readJsonBody(request, 16 * 1024);
    if (!parsed.ok) {
      if (parsed.status === 413) {
        return failure(413, 'payload_too_large', 'Request body exceeds maximum size.');
      }
      return failure(400, 'invalid_json', 'Request body contains invalid JSON.');
    }
    const data = parsed.body;

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return failure(400, 'invalid_request', 'Request body must be a JSON object.');
    }

    const { oldPassword, newPassword, confirmPassword } = data;

    if (typeof oldPassword !== 'string' || oldPassword.trim().length === 0) {
      return failure(400, 'missing_old_password', 'Current password is required.');
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return failure(400, 'weak_password', 'New password must be at least 8 characters long.');
    }

    if (newPassword.length > 1024) {
      return failure(400, 'password_too_long', 'New password cannot exceed 1024 characters.');
    }

    if (typeof confirmPassword !== 'string' || newPassword !== confirmPassword) {
      return failure(400, 'password_mismatch', 'New password and confirmation do not match.');
    }

    if (oldPassword === newPassword) {
      return failure(400, 'same_as_current', 'New password must be different from current password.');
    }

    // Atomically consume a rate-limit slot before scrypt verification to prevent concurrent bursts.
    const limit = await passwordChangeLimiter.consumeAsync(rateLimitKey);
    if (!limit.allowed) {
      return failure(
        429,
        'rate_limited',
        'Too many failed attempts. Please try again later.',
        { 'Retry-After': String(limit.retryAfter || 60) }
      );
    }

    const updateResult = await updateAdminPassword(oldPassword, newPassword);

    if (!updateResult.ok) {
      if (updateResult.error === 'invalid_current_password') {
        return failure(401, 'invalid_current_password', 'The current password you entered is incorrect.');
      }
      if (updateResult.error === 'invalid_new_password') {
        return failure(400, 'invalid_new_password', 'New password does not meet security requirements.');
      }
      if (updateResult.error === 'same_as_current') {
        return failure(400, 'same_as_current', 'New password must be different from current password.');
      }
      return failure(500, 'update_failed', 'Failed to update password. Please try again.');
    }

    await passwordChangeLimiter.resetAsync(rateLimitKey);

    // Rotating password changes fingerprint; mint a fresh token so current admin stays signed in
    const newToken = updateResult.sessionToken || createSession();
    const isHttps = isHttpsRequest(request);
    const baseCookieOpts = cookieOptions(isHttps);

    const response = send({ ok: true, message: 'Password updated successfully.' }, 200);
    if (newToken) {
      response.cookies.set({
        name: ADMIN_COOKIE_NAME,
        value: newToken,
        ...baseCookieOpts,
        secure: Boolean(baseCookieOpts.secure || isHttps),
        maxAge: SESSION_MAX_AGE,
      });
    }

    return response;
  } catch (err) {
    console.error('Error changing password:', err);
    return failure(500, 'internal_error', 'An internal error occurred while changing password.');
  }
}
