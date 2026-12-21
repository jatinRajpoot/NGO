import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import {
  TEAM_COOKIE_NAME,
  authenticateTeamMember,
  createTeamSessionToken,
  teamCookieOptions,
} from '../../../lib/team-session';

const teamLoginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxAttempts: 20, namespace: 'team-login' });

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ipKey = getClientIpKey(request);

  try {
    const body = await request.json();
    const identifier = String(body?.identifier || '').trim();
    const password = String(body?.password || '');

    if (!identifier || !password) {
      return NextResponse.json({ error: 'Official Email/Team ID and password are required.' }, { status: 400 });
    }

    const limit = await teamLoginLimiter.consumeAsync(ipKey);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait a few minutes and try again.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter || 60) } }
      );
    }

    const result = await authenticateTeamMember(identifier, password);
    if (!result) {
      return NextResponse.json(
        {
          error:
            'Invalid Team Member credentials or executive portal password not configured. Read-Only Preview remains available without signing in.',
        },
        { status: 401 }
      );
    }

    await teamLoginLimiter.resetAsync(ipKey);
    const token = createTeamSessionToken(result.member.id, result.tokenVersion);
    const response = NextResponse.json({ member: result.member }, { status: 200 });
    response.cookies.set(TEAM_COOKIE_NAME, token, teamCookieOptions(request));
    return response;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
}
