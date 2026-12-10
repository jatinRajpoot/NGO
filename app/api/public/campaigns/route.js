import { jsonResponse } from '../../../lib/finance-api';
import { listCampaigns } from '../../../lib/finance-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_CACHE_CONTROL = 'public, max-age=15, s-maxage=60, stale-while-revalidate=300';
function publicJson(body, status = 200) {
  const response = jsonResponse(body, status);
  if (status === 200) {
    response.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL);
    response.headers.delete('Pragma');
  }
  return response;
}

export async function GET(request) {
  const url = new URL(request.url);
  const tab = url.searchParams.get('tab') || 'all';
  const all = await listCampaigns({ tab: tab === 'draft' ? 'all' : tab });
  // Never expose Draft campaigns publicly
  const publicList = all.filter((c) => c.status !== 'Draft');
  return publicJson({ ok: true, campaigns: publicList }, 200);
}
