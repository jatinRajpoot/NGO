import {
  csvResponse,
  jsonResponse,
  readJsonBody,
  requireHospitalAdmin,
} from '../../../lib/hospital-api';
import {
  HOSPITAL_STATUSES,
  HOSPITAL_USER_ROLES,
  SERVER_ENVIRONMENTS,
  SERVER_STATUSES,
  USER_STATUSES,
  createHospital,
  deleteHospital,
  listHospitals,
  toCsv,
  updateHospital,
} from '../../../lib/hospital-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const err = await requireHospitalAdmin(request);
  if (err) return err;

  const url = new URL(request.url);
  const isCsv = url.searchParams.get('export') === 'csv';
  const result = await listHospitals({
    q: url.searchParams.get('q') || '',
    status: url.searchParams.get('status') || 'all',
    serverStatus: url.searchParams.get('serverStatus') || 'all',
    page: isCsv ? 1 : url.searchParams.get('page') || 1,
    pageSize: isCsv ? 100 : url.searchParams.get('pageSize') || 10,
  });

  if (isCsv) {
    const csv = toCsv(
      ['Hospital ID', 'Hospital Name', 'Address', 'Contact Number', 'Email', 'Admin Name', 'Server Status', 'Total Servers', 'Total Users', 'Hospital Status', 'Date Added'],
      result.hospitals.map((h) => [
        h.hospitalId,
        h.name,
        h.address,
        h.contactNumber,
        h.email,
        h.adminName,
        h.serverStatus,
        h.totalServers,
        h.totalUsers,
        h.status,
        String(h.createdAt || '').slice(0, 10),
      ]),
    );
    return csvResponse(csv, 'gsdd-hospitals-directory.csv');
  }

  return jsonResponse({
    ok: true,
    ...result,
    meta: {
      hospitalStatuses: HOSPITAL_STATUSES,
      serverStatuses: SERVER_STATUSES,
      userStatuses: USER_STATUSES,
      userRoles: HOSPITAL_USER_ROLES,
      serverEnvironments: SERVER_ENVIRONMENTS,
    },
  }, 200);
}

export async function POST(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const res = await createHospital(parsed.body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({
    ok: true,
    hospital: res.hospital,
    secretsRedacted: Boolean(res.secretsRedacted),
  }, 201);
}

export async function PATCH(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const targetId = String(parsed.body.id || parsed.body.hospitalId || '').trim();
  if (!targetId) return jsonResponse({ ok: false, error: 'Hospital id is required.' }, 400);

  const res = await updateHospital(targetId, parsed.body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({
    ok: true,
    hospital: res.hospital,
    secretsRedacted: Boolean(res.secretsRedacted),
  }, 200);
}

export async function DELETE(request) {
  const err = await requireHospitalAdmin(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  if (!parsed.body || typeof parsed.body !== 'object' || Array.isArray(parsed.body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const targetId = String(parsed.body.id || parsed.body.hospitalId || '').trim();
  if (!targetId) return jsonResponse({ ok: false, error: 'Hospital id is required.' }, 400);

  const res = await deleteHospital(targetId);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
  return jsonResponse({
    ok: true,
    deletedCount: res.deletedCount,
    deletedServers: res.deletedServers,
    deletedUsers: res.deletedUsers,
  }, 200);
}
