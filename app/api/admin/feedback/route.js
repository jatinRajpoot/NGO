import { jsonResponse, requireAdminApi } from '../../../lib/support-api';
import {
  deleteFeedbackAdmin,
  listFeedbacks,
  updateFeedbackAdmin,
} from '../../../lib/feedback-store';
import { revalidatePublicPaths } from '../../../lib/revalidate-public';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const err = await requireAdminApi(request);
  if (err) return err;

  const url = new URL(request.url);
  const feedbacks = await listFeedbacks({
    status: url.searchParams.get('status') || 'all',
    category: url.searchParams.get('category') || 'all',
    q: url.searchParams.get('q') || '',
    publishedOnly: false,
  });
  return jsonResponse({ ok: true, feedbacks }, 200);
}

export async function PATCH(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const id = String(body.id || body.refNo || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Provide the feedback id or reference number.' }, 400);

  const res = await updateFeedbackAdmin(id, {
    status: body.status,
    adminReply: typeof body.adminReply === 'string' ? body.adminReply : undefined,
    category: body.category,
    rating: body.rating,
  });
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  revalidatePublicPaths('/feedback');
  return jsonResponse({ ok: true, feedback: res.feedback }, 200);
}

export async function DELETE(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const ids = Array.isArray(body.ids)
    ? body.ids.map((v) => String(v || '').trim()).filter(Boolean)
    : [String(body.id || body.refNo || '').trim()].filter(Boolean);
  if (!ids.length) return jsonResponse({ ok: false, error: 'Provide feedback id(s) to delete.' }, 400);

  let deletedCount = 0;
  for (const id of ids) {
    const res = await deleteFeedbackAdmin(id);
    if (res.ok) deletedCount += res.deletedCount || 1;
  }
  if (!deletedCount) return jsonResponse({ ok: false, error: 'Feedback not found.' }, 404);
  revalidatePublicPaths('/feedback');
  return jsonResponse({ ok: true, deletedCount }, 200);
}
