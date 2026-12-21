import { jsonResponse } from '../../../lib/support-api';
import { listVideos } from '../../../lib/operations-store';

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
  const search = url.searchParams.get('search') || url.searchParams.get('q') || '';
  const category = String(url.searchParams.get('category') || '').trim().toLowerCase();

  // listVideos lives in app/lib/operations-store.js and accepts
  // { status, search }; public visitors only ever see Active videos.
  const allActive = await listVideos({ status: 'Active', search });
  const videos = category && category !== 'all'
    ? allActive.filter((v) => String(v.category || '').toLowerCase() === category)
    : allActive;

  return publicJson({ ok: true, videos }, 200);
}
