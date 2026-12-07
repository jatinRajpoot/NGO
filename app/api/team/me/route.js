import { NextResponse } from 'next/server';
import { getAuthenticatedTeamMember, getTeamAccounts, sanitizeTeamMember } from '../../../lib/team-session';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await getAuthenticatedTeamMember(request);
  const accounts = await getTeamAccounts();
  const noStore = { 'Cache-Control': 'no-store' };

  if (!auth) {
    const publicTeam = accounts.map((m) => {
      const s = sanitizeTeamMember(m);
      return {
        id: s.id,
        name: s.name,
        role: s.role,
        designation: s.designation,
        department: s.department,
        bio: s.bio,
        photoUrl: s.photoUrl,
      };
    });
    return NextResponse.json({ authenticated: false, member: null, team: publicTeam }, { status: 200, headers: noStore });
  }

  const team = accounts.map((m) => sanitizeTeamMember(m));
  return NextResponse.json({ authenticated: true, member: auth.member, team }, { status: 200, headers: noStore });
}
