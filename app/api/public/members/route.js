import { NextResponse } from 'next/server';
import { getSoftwareSettings } from '../../../lib/admin-system-store';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse } from '../../../lib/membership-suite-api';
import { checkFormDataLimit } from '../../../lib/api-helpers';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import {
  createExtendedMember,
  getPublicGeneralMembers,
  listDesignations,
  listManagementBody,
} from '../../../lib/membership-suite-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_CACHE_CONTROL = 'public, max-age=15, s-maxage=60, stale-while-revalidate=300';
function publicJson(body, status = 200) {
  const response = jsonResponse(body, status);
  if (status === 200) {
    response.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL);
    response.headers.delete('Pragma');
  }
  return response;
}

const memberApplyLimiter = createRateLimiter({ maxAttempts: 30 });
const memberVerifyLimiter = createRateLimiter({ maxAttempts: 120, windowMs: 10 * 60 * 1000 });

export async function GET(request) {
  const url = new URL(request.url);
  const view = url.searchParams.get('view') || 'general';
  const verify = url.searchParams.get('verify') || '';
  const q = url.searchParams.get('q') || '';

  if (verify.trim()) {
    const limit = memberVerifyLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many verification requests. Please try again later.' },
        {
          status: 429,
          headers: {
            'Cache-Control': 'no-store, max-age=0',
            'X-Content-Type-Options': 'nosniff',
            'Retry-After': String(limit.retryAfter),
          },
        }
      );
    }
    const result = await getPublicGeneralMembers({ verify });
    return jsonResponse({ ok: true, ...result }, result.found ? 200 : 404);
  }
  if (view === 'management') {
    const members = await listManagementBody({ publicOnly: true });
    return publicJson({ ok: true, members }, 200);
  }
  if (view === 'designations') {
    const designations = await listDesignations({ status: '1' });
    return publicJson({ ok: true, designations }, 200);
  }

  const members = await getPublicGeneralMembers({ q });
  return publicJson({ ok: true, members }, 200);
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const limit = memberApplyLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many applications submitted. Please try again later.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
          'Retry-After': String(limit.retryAfter),
        },
      }
    );
  }
  const access = (await getSoftwareSettings('access-settings')) || {};
  if (access.allowPublicRegistration === false) {
    return jsonResponse({ ok: false, error: 'Online membership registration is currently closed.' }, 403);
  }
  const ctype = (request.headers.get('content-type') || '').toLowerCase();
  let fields = {};
  let photoFile = null;

  if (ctype.includes('multipart/form-data')) {
    const limitError = checkFormDataLimit(request, 5 * 1024 * 1024);
    if (limitError) return limitError;
    let fd;
    try {
      fd = await request.formData();
    } catch (err) {
      console.error(`[public/members] malformed multipart body: ${err?.message || err}`);
      return jsonResponse({ ok: false, error: 'invalid_multipart_body' }, 400);
    }
    for (const [k, v] of fd.entries()) {
      if (k !== 'photo') fields[k] = String(v || '');
    }
    const entry = fd.get('photo');
    if (entry && typeof entry === 'object' && typeof entry.arrayBuffer === 'function' && entry.size > 0) {
      if (entry.size > 2 * 1024 * 1024) {
        return jsonResponse({ ok: false, error: 'Photo size must be 2 MB or less.' }, 413);
      }
      let photoBuffer;
      try {
        photoBuffer = Buffer.from(await entry.arrayBuffer());
      } catch (err) {
        console.error(`[public/members] failed to read photo: ${err?.message || err}`);
        return jsonResponse({ ok: false, error: 'invalid_multipart_body' }, 400);
      }
      photoFile = {
        buffer: photoBuffer,
        filename: entry.name || 'avatar.png',
        contentType: entry.type || '',
      };
    }
  } else {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    fields = body;
  }

  const res = await createExtendedMember(fields, { isPublicApply: true, photoFile, requireApproval: access.requireAdminApproval !== false });
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);
  return jsonResponse({ ok: true, member: res.member }, 201);
}
