import { listPosts } from '../../lib/posts-store';
import { jsonResponse } from '../../lib/posts-api-helpers';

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
  try {
    const url = new URL(request.url);
    const filter = url.searchParams.get('filter') || 'all';
    const posts = await listPosts({ filter });
    return publicJson({ ok: true, posts }, 200);
  } catch {
    return jsonResponse({ ok: false, error: 'Unable to load activity posts.' }, 500);
  }
}
