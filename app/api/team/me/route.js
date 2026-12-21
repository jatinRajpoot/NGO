import { NextResponse } from 'next/server';
import { getAuthenticatedTeamMember, getTeamAccounts, sanitizeTeamMember } from '../../../lib/team-session';

export const dynamic = 'force-dynamic';

function toPublicTeamMember(account) {
  const s = sanitizeTeamMember(account);
  return {
    id: s.id,
    name: s.name,
    role: s.role,
    designation: s.designation,
    department: s.department,
    bio: s.bio,
    photoUrl: s.photoUrl,
  };
}

export async function GET(request) {
  const auth = await getAuthenticatedTeamMember(request);
  const accounts = await getTeamAccounts();
  const noStore = { 'Cache-Control': 'no-store, max-age=0' };
  const publicTeam = accounts.map((m) => toPublicTeamMember(m));

  if (!auth) {
    return NextResponse.json({ authenticated: false, member: null, team: publicTeam }, { status: 200, headers: noStore });
  }

  return NextResponse.json({ authenticated: true, member: auth.member, team: publicTeam }, { status: 200, headers: noStore });
}
