import { jsonResponse, readJsonBody, requireAdminApi } from '../../../lib/api-helpers';
import {
  HEALTHCARE_CATEGORIES,
  HEALTH_CARD_PLANS,
  applyHealthCard,
  deleteHealthCardAdmin,
  deleteHealthcarePartner,
  listHealthCardsAdmin,
  listHealthcareAppointments,
  listHealthcarePartners,
  updateHealthCardAdmin,
  upsertHealthcarePartner,
} from '../../../lib/healthcare-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const err = await requireAdminApi(request);
  if (err) return err;

  const url = new URL(request.url);
  const [cards, partners, appointments] = await Promise.all([
    listHealthCardsAdmin({
      status: url.searchParams.get('status') || 'all',
      planType: url.searchParams.get('planType') || 'all',
      state: url.searchParams.get('state') || '',
      district: url.searchParams.get('district') || '',
      q: url.searchParams.get('q') || '',
    }),
    listHealthcarePartners({
      category: url.searchParams.get('category') || 'all',
      state: url.searchParams.get('state') || '',
      district: url.searchParams.get('district') || '',
      q: url.searchParams.get('q') || '',
      activeOnly: false,
    }),
    listHealthcareAppointments({
      status: url.searchParams.get('appointmentStatus') || 'all',
      q: url.searchParams.get('q') || '',
    }),
  ]);

  return jsonResponse(
    { ok: true, cards, partners, appointments, categories: HEALTHCARE_CATEGORIES, plans: HEALTH_CARD_PLANS },
    200
  );
}

export async function POST(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 1024 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  if (body.entity === 'card') {
    const res = await applyHealthCard(body.card && typeof body.card === 'object' ? body.card : body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
    return jsonResponse({ ok: true, healthCard: res.healthCard }, 201);
  }

  const partnerPayload = body.entity === 'partner'
    ? (body.partner && typeof body.partner === 'object' ? body.partner : body)
    : body;
  const res = await upsertHealthcarePartner(partnerPayload);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
  return jsonResponse({ ok: true, partner: res.partner }, res.status || 201);
}

export async function PATCH(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  if (body.entity === 'card') {
    const id = String(body.id || body.healthId || '');
    if (!id) return jsonResponse({ ok: false, error: 'Health card id is required.' }, 400);
    const patch = body.card && typeof body.card === 'object' ? { ...body.card } : body;
    delete patch.entity;
    delete patch.id;
    delete patch.healthId;
    const res = await updateHealthCardAdmin(id, patch);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
    return jsonResponse({ ok: true, healthCard: res.healthCard }, 200);
  }

  if (body.entity === 'partner') {
    const payload = body.partner && typeof body.partner === 'object' ? { ...body.partner } : { ...body };
    delete payload.entity;
    if (!payload.id && body.id) payload.id = String(body.id);
    const res = await upsertHealthcarePartner(payload);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
    return jsonResponse({ ok: true, partner: res.partner }, 200);
  }

  if (body.id && (body.status || body.name)) {
    const res = await upsertHealthcarePartner(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 400);
    return jsonResponse({ ok: true, partner: res.partner }, 200);
  }

  return jsonResponse({ ok: false, error: 'entity must be "card" or "partner".' }, 400);
}

export async function DELETE(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const id = String(body.id || body.healthId || '');

  if (body.entity === 'card') {
    if (!id) return jsonResponse({ ok: false, error: 'Health card id is required.' }, 400);
    const res = await deleteHealthCardAdmin(id);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
    return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
  }

  if (body.entity === 'partner') {
    if (!id) return jsonResponse({ ok: false, error: 'Healthcare partner id is required.' }, 400);
    const res = await deleteHealthcarePartner(id);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status || 404);
    return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
  }

  if (id) {
    const partnerRes = await deleteHealthcarePartner(id);
    if (partnerRes.ok) return jsonResponse({ ok: true, deletedCount: partnerRes.deletedCount }, 200);
    const cardRes = await deleteHealthCardAdmin(id);
    if (cardRes.ok) return jsonResponse({ ok: true, deletedCount: cardRes.deletedCount }, 200);
    return jsonResponse({ ok: false, error: 'Record not found.' }, 404);
  }

  return jsonResponse({ ok: false, error: 'entity and id are required.' }, 400);
}
