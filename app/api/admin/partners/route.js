import { jsonResponse, requireAdminApi } from '../../../lib/support-api';
import {
  JOB_TIERS,
  PARTNER_CATEGORIES,
  deleteGuidanceProgram,
  deletePartner,
  listGuidanceApplications,
  listGuidancePrograms,
  listPartners,
  upsertGuidanceProgram,
  upsertPartner,
} from '../../../lib/partners-store.js';
import { revalidatePublicPaths } from '../../../lib/revalidate-public';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const err = await requireAdminApi(request);
  if (err) return err;

  const [partners, programs, applications] = await Promise.all([
    listPartners({}),
    listGuidancePrograms({}),
    listGuidanceApplications({}),
  ]);

  return jsonResponse(
    { ok: true, partners, programs, applications, categories: PARTNER_CATEGORIES, jobTiers: JOB_TIERS },
    200
  );
}

async function saveRecord(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  if (body.entity === 'guidance') {
    const res = await upsertGuidanceProgram(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    revalidatePublicPaths('/career-guidance');
    return jsonResponse({ ok: true, program: res.program }, res.status);
  }

  const res = await upsertPartner(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  revalidatePublicPaths('/partners');
  return jsonResponse({ ok: true, partner: res.partner }, res.status);
}

export async function POST(request) {
  return saveRecord(request);
}

export async function PATCH(request) {
  return saveRecord(request);
}

export async function DELETE(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Record id is required.' }, 400);

  if (body.entity === 'guidance') {
    const res = await deleteGuidanceProgram(id);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    revalidatePublicPaths('/career-guidance');
    return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
  }

  const res = await deletePartner(id);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  revalidatePublicPaths('/partners');
  return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
}
