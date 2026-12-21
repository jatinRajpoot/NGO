import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { TEAM_COOKIE_NAME, revokeTeamSession, teamCookieOptions } from '../../../lib/team-session';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: NO_STORE_HEADERS });
  }

  let revoked;
  try {
    revoked = await revokeTeamSession(request);
  } catch (err) {
    console.error(`[team/logout] revocation failed: ${err?.message || err}`);
    return NextResponse.json(
      { ok: false, error: 'Could not revoke session. Please retry.' },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
  if (revoked === false) {
    // revokeTeamSession returns false both when there is no live session to
    // revoke and on some failure paths. Only treat it as a revocation
    // failure when the caller actually presented a session cookie; a
    // cookie-less logout is idempotent and should still clear the cookie.
    let presentedCookie = '';
    try {
      presentedCookie = request?.cookies?.get?.(TEAM_COOKIE_NAME)?.value || '';
    } catch (err) {
      console.warn(`[team/logout] could not read session cookie: ${err?.message || err}`);
      presentedCookie = '';
    }
    if (!presentedCookie) {
      const rawCookie = request?.headers?.get ? request.headers.get('cookie') : null;
      if (typeof rawCookie === 'string' && rawCookie.includes(`${TEAM_COOKIE_NAME}=`)) {
        presentedCookie = 'present';
      }
    }
    if (presentedCookie) {
      return NextResponse.json(
        { ok: false, error: 'Could not revoke session. Please retry.' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
  }
  const response = NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  response.cookies.set(TEAM_COOKIE_NAME, '', {
    ...teamCookieOptions(request),
    maxAge: 0,
    expires: new Date(0),
  });
  return response;
}
