import { jsonResponse, requireAdminApi } from '../../../lib/support-api';
import {
  deletePodcast,
  deleteVaultDocument,
  getHrPolicy,
  listPodcasts,
  listVaultDocuments,
  updateHrPolicy,
  upsertPodcast,
  upsertVaultDocument,
} from '../../../lib/documents-store';
import { revalidatePublicPaths } from '../../../lib/revalidate-public';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_PATHS = ['/audit-report', '/our-certificates', '/podcast', '/hr-policy'];

function normalizeEntity(raw) {
  const value = String(raw || '').trim().toLowerCase();
  if (value === 'podcast' || value === 'podcasts') return 'podcast';
  if (value === 'hr_policy' || value === 'hr-policy' || value === 'hr') return 'hr_policy';
  return 'document';
}

function stripEntity(body) {
  if (!body || typeof body !== 'object') return {};
  const { entity: _entity, ...rest } = body;
  return rest;
}

export async function GET(request) {
  const err = await requireAdminApi(request);
  if (err) return err;

  const url = new URL(request.url);
  const entity = normalizeEntity(url.searchParams.get('entity'));

  if (entity === 'hr_policy') {
    const hrPolicy = await getHrPolicy();
    return jsonResponse({ ok: true, hrPolicy }, 200);
  }

  if (entity === 'podcast') {
    const podcasts = await listPodcasts({
      mediaType: url.searchParams.get('mediaType') || 'all',
      q: url.searchParams.get('q') || '',
      publishedOnly: false,
    });
    return jsonResponse({ ok: true, podcasts }, 200);
  }

  const documents = await listVaultDocuments({
    group: url.searchParams.get('group') || 'all',
    category: url.searchParams.get('category') || 'all',
    year: url.searchParams.get('year') || '',
    q: url.searchParams.get('q') || '',
    publishedOnly: false,
  });
  return jsonResponse({ ok: true, documents }, 200);
}

async function handleUpsert(request, statusOnCreate) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const entity = normalizeEntity(body.entity);
  const payload = stripEntity(body);

  if (entity === 'hr_policy') {
    const res = await updateHrPolicy(payload);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    revalidatePublicPaths(...PUBLIC_PATHS);
    return jsonResponse({ ok: true, hrPolicy: res.hrPolicy }, 200);
  }

  if (entity === 'podcast') {
    const res = await upsertPodcast(payload);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    revalidatePublicPaths(...PUBLIC_PATHS);
    return jsonResponse({ ok: true, podcast: res.podcast }, res.status || statusOnCreate);
  }

  const res = await upsertVaultDocument(payload);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  revalidatePublicPaths(...PUBLIC_PATHS);
  return jsonResponse({ ok: true, document: res.document }, res.status || statusOnCreate);
}

export async function POST(request) {
  return handleUpsert(request, 201);
}

export async function PATCH(request) {
  return handleUpsert(request, 200);
}

export async function DELETE(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;

  const url = new URL(request.url);
  const body = await request.json().catch(() => null);
  const entity = normalizeEntity(
    (body && typeof body === 'object' ? body.entity : '') || url.searchParams.get('entity')
  );
  const id = String(
    (body && typeof body === 'object' ? body.id : '') || url.searchParams.get('id') || ''
  ).trim();

  if (entity === 'hr_policy') {
    return jsonResponse({ ok: false, error: 'The HR policy document cannot be deleted; edit its sections instead.' }, 400);
  }
  if (!id) return jsonResponse({ ok: false, error: 'Provide the id of the record to delete.' }, 400);

  const res = entity === 'podcast' ? await deletePodcast(id) : await deleteVaultDocument(id);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  revalidatePublicPaths(...PUBLIC_PATHS);
  return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
}
