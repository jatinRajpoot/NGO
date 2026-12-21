import { isSameOrigin } from '../../../lib/portal-auth';
import { jsonNoStore, requireAuthenticatedMember } from '../../../lib/member-session';
import { updateMemberProfile } from '../../../lib/portal-store';
import {
  getMemberExtensionsSnapshot,
  saveMemberPhoto,
} from '../../../lib/membership-suite-store';
import { checkFormDataLimit } from '../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSandboxEnabled() {
  return !(process.env.NODE_ENV === 'production' && process.env.ENABLE_SANDBOX_PAYMENTS !== 'true');
}

export async function GET(request) {
  const member = await requireAuthenticatedMember(request);
  if (!member) return jsonNoStore({ ok: false, error: 'unauthorized' }, 401);

  const snapshot = await getMemberExtensionsSnapshot(member);
  return jsonNoStore({ ok: true, ...snapshot }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonNoStore({ ok: false, error: 'forbidden_origin' }, 403);
  const member = await requireAuthenticatedMember(request);
  if (!member) return jsonNoStore({ ok: false, error: 'unauthorized' }, 401);

  const ctype = (request.headers.get('content-type') || '').toLowerCase();
  if (ctype.includes('multipart/form-data')) {
    const limitError = checkFormDataLimit(request, 10 * 1024 * 1024);
    if (limitError) return limitError;
    let fd;
    try {
      fd = await request.formData();
    } catch (err) {
      console.error(`[member/extensions] malformed multipart body: ${err?.message || err}`);
      return jsonNoStore({ ok: false, error: 'invalid_multipart_body' }, 400);
    }
    const entry = fd.get('photo');
    if (!entry || typeof entry !== 'object' || typeof entry.arrayBuffer !== 'function') {
      return jsonNoStore({ ok: false, error: 'Select a valid image file.' }, 400);
    }
    if (entry.size > 2 * 1024 * 1024) {
      return jsonNoStore({ ok: false, error: 'Photo size must be 2 MB or less.' }, 413);
    }
    let photoBuffer;
    try {
      photoBuffer = Buffer.from(await entry.arrayBuffer());
    } catch (err) {
      console.error(`[member/extensions] failed to read photo: ${err?.message || err}`);
      return jsonNoStore({ ok: false, error: 'invalid_multipart_body' }, 400);
    }
    const saved = await saveMemberPhoto({
      buffer: photoBuffer,
      filename: entry.name || 'avatar.png',
      contentType: entry.type || '',
    });
    if (!saved.ok) return jsonNoStore({ ok: false, error: saved.error }, 400);
    await updateMemberProfile(member.id, { photoSrc: saved.src }, { allowPhotoUpdate: true });
    return jsonNoStore({ ok: true, photoSrc: saved.src }, 200);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonNoStore({ ok: false, error: 'invalid_json' }, 400);

  if (body.action === 'gateway_donate') {
    if (!isSandboxEnabled()) {
      return jsonNoStore({ ok: false, error: 'sandbox_payments_disabled' }, 403);
    }
    const gateway = String(body.gateway || 'phonepe').toLowerCase();
    if (gateway === 'phonepe' && (String(body.username) !== 'test' || String(body.password) !== 'test')) {
      return jsonNoStore({
        ok: false,
        error: 'PhonePe Net Banking sandbox requires username "test" and password "test".',
      }, 401);
    }
    return jsonNoStore({ ok: true, isSandbox: true, status: 'Simulated', message: 'Simulation complete. No payment was collected or recorded.' }, 200);
  }

  return jsonNoStore({ ok: false, error: 'Unknown action.' }, 400);
}
