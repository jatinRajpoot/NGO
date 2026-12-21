import { jsonResponse, requireAdminApi } from '../../../lib/finance-api';
import {
  listManagers, upsertManager, deleteManager,
  listPartnerAccounts, upsertPartnerAccount, deletePartnerAccount,
} from '../../../lib/manager-partner-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function kindOf(body, url) {
  const fromBody = body && typeof body === 'object' ? String(body.kind || body.type || body.accountType || '').toLowerCase() : '';
  const fromUrl = url ? String(url.searchParams.get('kind') || url.searchParams.get('type') || '').toLowerCase() : '';
  const v = fromBody || fromUrl;
  if (v === 'manager' || v === 'managers') return 'manager';
  if (v === 'partner' || v === 'partners' || v === 'partneraccount' || v === 'partneraccounts') return 'partner';
  return null;
}

export async function GET(request) {
  const err = await requireAdminApi(request);
  if (err) return err;
  const url = new URL(request.url);
  const kind = kindOf(null, url);
  if (kind === 'manager') return jsonResponse({ ok: true, managers: await listManagers() }, 200);
  if (kind === 'partner') return jsonResponse({ ok: true, partnerAccounts: await listPartnerAccounts() }, 200);
  const [managers, partnerAccounts] = await Promise.all([listManagers(), listPartnerAccounts()]);
  return jsonResponse({ ok: true, managers, partnerAccounts }, 200);
}

export async function POST(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  const kind = kindOf(body, new URL(request.url));
  if (kind === 'manager') {
    const res = await upsertManager(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, manager: res.manager }, res.status);
  }
  if (kind === 'partner') {
    const res = await upsertPartnerAccount(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, partnerAccount: res.partnerAccount }, res.status);
  }
  return jsonResponse({ ok: false, error: 'kind must be manager or partner.' }, 400);
}

export async function PATCH(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  const kind = kindOf(body, new URL(request.url));
  if (!body.id) return jsonResponse({ ok: false, error: 'id is required.' }, 400);
  if (kind === 'manager') {
    const res = await upsertManager(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, manager: res.manager }, 200);
  }
  if (kind === 'partner') {
    const res = await upsertPartnerAccount(body);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, partnerAccount: res.partnerAccount }, 200);
  }
  return jsonResponse({ ok: false, error: 'kind must be manager or partner.' }, 400);
}

export async function DELETE(request) {
  const err = await requireAdminApi(request, { checkOrigin: true });
  if (err) return err;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  const kind = kindOf(body, new URL(request.url));
  const id = String(body.id || (Array.isArray(body.ids) ? body.ids[0] : '') || '');
  if (!id) return jsonResponse({ ok: false, error: 'id is required.' }, 400);
  if (kind === 'manager') {
    const res = await deleteManager(id);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
  }
  if (kind === 'partner') {
    const res = await deletePartnerAccount(id);
    if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
    return jsonResponse({ ok: true, deletedCount: res.deletedCount }, 200);
  }
  return jsonResponse({ ok: false, error: 'kind must be manager or partner.' }, 400);
}
