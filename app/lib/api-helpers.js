import { NextResponse } from 'next/server';
import { isSameOrigin, requireAdminSession } from './admin-auth';

export const PUBLIC_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';

export const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
};

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return NextResponse.json(data, { status, headers: { ...NO_STORE, ...extraHeaders } });
}

export function csvResponse(csv, filename) {
  return new Response(csv, {
    status: 200,
    headers: {
      ...NO_STORE,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export async function requireAdminApi(request, options = {}) {
  const method = typeof request?.method === 'string' && request.method.trim()
    ? request.method.trim().toUpperCase()
    : 'GET';
  const isSafeMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  const shouldCheckOrigin = options && options.checkOrigin !== undefined
    ? Boolean(options.checkOrigin)
    : !isSafeMethod;
  if (shouldCheckOrigin && !isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
  }
  const authed = await requireAdminSession(request);
  if (!authed) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  return null;
}

export async function readJsonBody(request, maxBytes = 64 * 1024) {
  const declaredLength = request?.headers?.get ? request.headers.get('content-length') : null;
  if (typeof declaredLength === 'string' && declaredLength !== '') {
    if (!/^\d{1,10}$/.test(declaredLength)) {
      return { ok: false, status: 400, error: 'Invalid JSON body' };
    }
    if (Number(declaredLength) > maxBytes) {
      return { ok: false, status: 413, error: 'Request body too large' };
    }
  }

  let buffer;
  if (request?.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          try {
            await reader.cancel();
          } catch (err) {
            console.warn(`[api-helpers] stream cancel failed: ${err?.message || err}`);
          }
          return { ok: false, status: 413, error: 'Request body too large' };
        }
        chunks.push(value);
      }
    } catch (err) {
      console.warn(`[api-helpers] failed to read request body: ${err?.message || err}`);
      return { ok: false, status: 400, error: 'Invalid JSON body' };
    } finally {
      try {
        reader.releaseLock();
      } catch (err) {
        console.warn(`[api-helpers] stream release failed: ${err?.message || err}`);
      }
    }
    buffer = Buffer.concat(chunks);
  } else if (request && typeof request.text === 'function') {
    let text;
    try {
      text = await request.text();
    } catch (err) {
      console.warn(`[api-helpers] failed to read request body: ${err?.message || err}`);
      return { ok: false, status: 400, error: 'Invalid JSON body' };
    }
    if (typeof text !== 'string') {
      return { ok: false, status: 400, error: 'Invalid JSON body' };
    }
    buffer = Buffer.from(text, 'utf8');
    if (buffer.length > maxBytes) {
      return { ok: false, status: 413, error: 'Request body too large' };
    }
  } else if (request && typeof request.json === 'function') {
    let parsed;
    try {
      parsed = await request.json();
    } catch (err) {
      console.warn(`[api-helpers] failed to parse JSON body: ${err?.message || err}`);
      return { ok: false, status: 400, error: 'Invalid JSON body' };
    }
    return { ok: true, body: parsed, data: parsed };
  } else {
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }

  if (!buffer || buffer.length === 0) {
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }
  if (buffer.length > maxBytes) {
    return { ok: false, status: 413, error: 'Request body too large' };
  }

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (err) {
    console.warn(`[api-helpers] request body is not valid UTF-8: ${err?.message || err}`);
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    console.warn(`[api-helpers] request body is not valid JSON: ${err?.message || err}`);
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }
  return { ok: true, body: parsed, data: parsed };
}

export function checkFormDataLimit(request, maxBytes = 10 * 1024 * 1024) {
  let declaredLength = null;
  try {
    declaredLength = request?.headers?.get ? request.headers.get('content-length') : null;
  } catch (err) {
    console.warn(`[api-helpers] could not read Content-Length: ${err?.message || err}`);
    return null;
  }
  if (typeof declaredLength === 'string' && declaredLength !== '') {
    if (!/^\d{1,10}$/.test(declaredLength)) {
      return jsonResponse({ ok: false, error: 'Invalid Content-Length' }, 400);
    }
    if (Number(declaredLength) > maxBytes) {
      return jsonResponse({ ok: false, error: 'Request body too large' }, 413);
    }
  } else if (typeof declaredLength === 'number' && Number.isFinite(declaredLength)) {
    if (declaredLength > maxBytes) {
      return jsonResponse({ ok: false, error: 'Request body too large' }, 413);
    }
  }
  return null;
}
