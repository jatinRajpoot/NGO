import { getPortalSessionFromRequest } from '../../../lib/portal-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { getPartnerAccountById } from '../../../lib/manager-partner-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await getPortalSessionFromRequest(request, 'partner');
  if (!session) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  const partner = await getPartnerAccountById(session.subjectId);
  if (!partner || partner.status !== 'Active' || (partner.tokenVersion || 1) !== session.tokenVersion) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  return jsonResponse({ ok: true, partner }, 200);
}
