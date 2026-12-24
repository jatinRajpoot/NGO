import {
  jsonResponse,
  readJsonBody,
  requireHospitalAdmin,
} from '../../../../lib/hospital-api';
import {
  createHospitalUser,
  deleteHospitalUser,
  searchHospitalUsers,
  updateHospitalUser,
} from '../../../../lib/hospital-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const err = await requireHospitalAdmin(request);
  if (err) return err;

  const url = new URL(request.url);
  const result = await searchHospitalUsers({
    q: url.searchParams.get('q') || '',
    status: url.searchParams.get('status') || 'all',
    role: url.searchParams.get('role') || 'all',
    hospitalId: url.searchParams.get('hospitalId') || '',
    page: url.searchParams.get('page') || 1,
    pageSize: url.searchParams.get('pageSize') || 10,
  });

  return jsonResponse({ ok: true, ...result }, 200);
}

export async function POST(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 128 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const res = await createHospitalUser(parsed.body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({ ok: true, user: res.user }, 201);
}

export async function PATCH(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 128 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const id = String(parsed.body.id || parsed.body.userId || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'User id is required.' }, 400);

  const res = await updateHospitalUser(id, parsed.body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({ ok: true, user: res.user }, 200);
}

export async function DELETE(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const id = String(parsed.body.id || parsed.body.userId || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'User id is required.' }, 400);

  const res = await deleteHospitalUser(id);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
  return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
}
