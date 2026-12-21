import { useEffect, useState } from 'react';

const DEFAULT_TIMEOUT_MS = 20000;

/**
 * Admin API helper: never rejects and never throws on non-JSON bodies.
 * Resolves to { ok, status, data, error, aborted, timedOut } where `data`
 * is the parsed JSON body (null for empty/non-JSON responses such as HTML
 * 500 pages) and `error` is a human-readable message on failure.
 * A `json()`/`text()` compat pair is attached so legacy call sites that
 * await `res.json()` keep working without unhandled SyntaxErrors.
 * On HTTP 401 the browser is redirected to the admin login page.
 */
export async function adminFetch(url, options = {}) {
  const { signal: callerSignal, timeoutMs = DEFAULT_TIMEOUT_MS, ...rest } = options || {};
  const controller = new AbortController();
  let timedOut = false;
  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const compat = (data) => ({
    json: async () => data ?? {},
    text: async () => (data == null ? '' : typeof data === 'string' ? data : JSON.stringify(data)),
  });

  try {
    const res = await fetch(url, { ...rest, signal: controller.signal });
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.assign('/admin/login');
    }
    let data = null;
    try {
      const text = await res.text();
      if (text) data = JSON.parse(text);
    } catch {
      // Non-JSON body (e.g. an HTML error page): keep data null, never throw.
      data = null;
    }
    const error = res.ok
      ? null
      : (data && typeof data === 'object' ? data.error || data.message || null : null)
        || `Request failed (${res.status}). Please try again.`;
    return { ok: res.ok, status: res.status, data, error, aborted: false, timedOut: false, ...compat(data) };
  } catch (err) {
    const aborted = Boolean(callerSignal?.aborted);
    const error = timedOut
      ? 'The request timed out. Please check your connection and try again.'
      : aborted
        ? 'Request cancelled.'
        : err?.message || 'Network error. Please try again.';
    return { ok: false, status: 0, data: null, error, aborted, timedOut, ...compat(null) };
  } finally {
    clearTimeout(timer);
    if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
  }
}

export function useDebouncedValue(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
