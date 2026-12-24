import {
  jsonResponse,
  readJsonBody,
  requireHospitalAdmin,
} from '../../../../lib/hospital-api';
import {
  deleteHospital,
  getHospitalDetails,
  updateHospital,
} from '../../../../lib/hospital-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const err = await requireHospitalAdmin(request);
  if (err) return err;

  const params = await context.params;
  const id = decodeURIComponent(String(params?.id || '').trim());
  if (!id) return jsonResponse({ ok: false, error: 'Hospital id is required.' }, 400);

  const res = await getHospitalDetails(id);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
  return jsonResponse({ ok: true, hospital: res.hospital }, 200);
}

export async function PATCH(request, context) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const params = await context.params;
  const id = decodeURIComponent(String(params?.id || '').trim());
  if (!id) return jsonResponse({ ok: false, error: 'Hospital id is required.' }, 400);

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const res = await updateHospital(id, parsed.body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({
    ok: true,
    hospital: res.hospital,
    secretsRedacted: Boolean(res.secretsRedacted),
  }, 200);
}

export async function DELETE(request, context) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const params = await context.params;
  const id = decodeURIComponent(String(params?.id || '').trim());
  if (!id) return jsonResponse({ ok: false, error: 'Hospital id is required.' }, 400);

  const res = await deleteHospital(id);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
  return jsonResponse({
    ok: true,
    deletedCount: res.deletedCount,
    deletedServers: res.deletedServers,
    deletedUsers: res.deletedUsers,
  }, 200);
}
