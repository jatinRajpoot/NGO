import { jsonResponse } from '../../lib/support-api';
import {
  getHrPolicy,
  listPodcasts,
  listVaultDocuments,
} from '../../lib/documents-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public documents API.
 *
 * Query params:
 *  - type: audit | certificate | podcast | hr (omit for all vault documents)
 *  - category, year, q: vault filters (audit/certificate)
 *  - mediaType, q: podcast filters (Video | Radio Community)
 *
 * Only Published items are returned for audit/certificate/podcast.
 * The HR policy is a single structured document returned as-is.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const type = String(url.searchParams.get('type') || '').trim().toLowerCase();
  const category = String(url.searchParams.get('category') || '').trim();
  const year = String(url.searchParams.get('year') || '').trim();
  const mediaType = String(url.searchParams.get('mediaType') || '').trim();
  const q = String(url.searchParams.get('q') || '').trim();

  if (type === 'hr') {
    const hrPolicy = await getHrPolicy();
    return jsonResponse({ ok: true, hrPolicy }, 200);
  }

  if (type === 'podcast') {
    const podcasts = await listPodcasts({ mediaType, q, publishedOnly: true });
    return jsonResponse({ ok: true, podcasts }, 200);
  }

  const group = type === 'audit' || type === 'certificate' ? type : 'all';
  const documents = await listVaultDocuments({
    group,
    category,
    year,
    q,
    publishedOnly: true,
  });
  return jsonResponse({ ok: true, documents }, 200);
}
