import { NextResponse } from 'next/server';
import { listGalleryPhotos } from '../../lib/gallery-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_CACHE_CONTROL = 'public, max-age=15, s-maxage=60, stale-while-revalidate=300';

function publicJson(body, status = 200) {
  const response = NextResponse.json(body, { status, headers: { 'Cache-Control': PUBLIC_CACHE_CONTROL, 'X-Content-Type-Options': 'nosniff' } });
  return response;
}

function parsePositiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

// Public, unauthenticated, paginated gallery listing.
// Supports ?page=<1-based>&pageSize=<1..100> (default 1/24) so clients can
// fetch one page instead of the full collection. Without params it returns
// the first page plus totals, keeping the response shape backward friendly.
export async function GET(request) {
  try {
    const url = new URL(request.url);
    const pageSize = Math.min(parsePositiveInt(url.searchParams.get('pageSize'), 24), 100);
    const page = parsePositiveInt(url.searchParams.get('page'), 1);
    const all = await listGalleryPhotos();
    const photos = Array.isArray(all) ? all : [];
    const totalPhotos = photos.length;
    const totalPages = Math.max(1, Math.ceil(totalPhotos / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return publicJson({
      ok: true,
      photos: photos.slice(start, start + pageSize).map(({ id, src, alt, date }) => ({ id, src, alt, date })),
      page: safePage,
      pageSize,
      totalPhotos,
      totalPages,
    }, 200);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to load gallery.' },
      { status: 500, headers: { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' } },
    );
  }
}
