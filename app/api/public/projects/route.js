import { jsonResponse } from '../../../lib/operations-api';
import { listProjects } from '../../../lib/operations-store';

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
  const projects = await listProjects({
    tab: url.searchParams.get('tab') || 'all',
    category: url.searchParams.get('category') || 'all',
  });
  return publicJson({ ok: true, projects }, 200);
}
