import {
  MEMBER_COOKIE_NAME,
  isHttpsRequest,
  isSameOrigin,
  portalCookieOptions,
  revokePortalSessionFromRequest,
} from '../../../lib/portal-auth';
import { jsonNoStore } from '../../../lib/member-session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      const forbidden = jsonNoStore({ ok: false, error: 'forbidden_origin' }, 403);
      forbidden.headers.set('Cache-Control', 'no-store, max-age=0');
      return forbidden;
    }
    let revoked;
    try {
      revoked = await revokePortalSessionFromRequest(request, 'member');
    } catch (err) {
      console.error(`[member/logout] revocation failed: ${err?.message || err}`);
      const failed = jsonNoStore({ ok: false, error: 'Could not revoke session. Please retry.' }, 503);
      failed.headers.set('Cache-Control', 'no-store, max-age=0');
      return failed;
    }
    if (revoked === false) {
      const failed = jsonNoStore({ ok: false, error: 'Could not revoke session. Please retry.' }, 503);
      failed.headers.set('Cache-Control', 'no-store, max-age=0');
      return failed;
    }
    const response = jsonNoStore({ ok: true }, 200);
    response.headers.set('Cache-Control', 'no-store, max-age=0');
    response.cookies.set({
      name: MEMBER_COOKIE_NAME,
      value: '',
      ...portalCookieOptions(isHttpsRequest(request)),
      maxAge: 0,
    });
    return response;
  } catch (err) {
    console.error(`[member/logout] failed: ${err?.message || err}`);
    const failed = jsonNoStore({ ok: false, error: 'internal_error' }, 500);
    failed.headers.set('Cache-Control', 'no-store, max-age=0');
    return failed;
  }
}
