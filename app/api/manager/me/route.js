import { getPortalSessionFromRequest } from '../../../lib/portal-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { getManagerById } from '../../../lib/manager-partner-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await getPortalSessionFromRequest(request, 'manager');
  if (!session) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  const manager = await getManagerById(session.subjectId);
  if (!manager || manager.status !== 'Active' || (manager.tokenVersion || 1) !== session.tokenVersion) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  return jsonResponse({ ok: true, manager }, 200);
}
