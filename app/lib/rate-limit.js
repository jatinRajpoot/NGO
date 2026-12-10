import { isIP } from 'node:net';

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX_ATTEMPTS = 20;
const MAX_TRACKED_KEYS = 2048;
const MAX_CLIENT_KEY_LENGTH = 64;

function normalizeIp(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase().replace(/^"|"$/g, '');
  if (trimmed.length === 0 || trimmed.length > MAX_CLIENT_KEY_LENGTH) return null;
  // Normalize IPv4-mapped IPv6 (e.g. from some proxies) to the v4 form so the
  // same client keys consistently regardless of the detected family.
  const mapped = trimmed.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  if (isIP(trimmed)) return trimmed;
  if (trimmed.startsWith('[')) {
    const closing = trimmed.indexOf(']');
    if (closing !== -1) {
      const v6 = trimmed.slice(1, closing);
      if (isIP(v6) === 6) return v6;
    }
  }
  const colonIndex = trimmed.lastIndexOf(':');
  if (colonIndex !== -1 && trimmed.indexOf(':') === colonIndex) {
    const v4 = trimmed.slice(0, colonIndex);
    if (isIP(v4) === 4) return v4;
  }
  return null;
}

/**
 * Extract the closest proxy-appended client IP (last hop in x-forwarded-for).
 *
 * Trust model (Cloud Run): Google's front end terminates TLS and appends the
 * connecting peer to `x-forwarded-for`; anything earlier in the list may have
 * been supplied by the client and is untrusted. We therefore walk from the
 * LAST hop backwards and accept the first entry that parses as a real IP,
 * capping the inspected tail so an attacker cannot bloat the header. Direct
 * (unproxied) requests without a parseable XFF fall back to `x-real-ip` /
 * `cf-connecting-ip`, then to the opaque `'unknown'` bucket.
 */
export function getClientIpKey(request) {
  const xff = request?.headers?.get?.('x-forwarded-for');
  if (typeof xff === 'string' && xff.trim() && xff.length <= 1024) {
    const parts = xff.split(',').slice(-16);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const ip = normalizeIp(parts[i]);
      if (ip) return ip;
    }
  }
  for (const header of ['x-real-ip', 'cf-connecting-ip']) {
    const ip = normalizeIp(request?.headers?.get?.(header));
    if (ip) return ip;
  }
  return 'unknown';
}

/**
 * Create an in-memory bounded sliding-window rate limiter for auth and public endpoints.
 */
export function createRateLimiter({
  windowMs = DEFAULT_WINDOW_MS,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  maxTrackedKeys = MAX_TRACKED_KEYS,
} = {}) {
  const attempts = new Map();
  // Hard cap on tracked keys: expired entries are pruned first, then the
  // oldest-inserted entries are evicted, so a flood of distinct client keys
  // cannot grow memory without bound (memory-DoS guard).
  const keyCap = Number.isFinite(maxTrackedKeys) && maxTrackedKeys >= 1
    ? Math.floor(maxTrackedKeys)
    : MAX_TRACKED_KEYS;

  function prune(now) {
    for (const [key, entry] of attempts) {
      if (now - entry.start > windowMs) attempts.delete(key);
    }
    while (attempts.size >= keyCap) {
      const oldest = attempts.keys().next().value;
      if (oldest === undefined) break;
      attempts.delete(oldest);
    }
  }

  return {
    isBlocked(key) {
      const now = Date.now();
      const entry = attempts.get(key);
      if (!entry) return false;
      if (now - entry.start > windowMs) {
        attempts.delete(key);
        return false;
      }
      return entry.count >= maxAttempts;
    },
    retryAfterSeconds(key) {
      const now = Date.now();
      const entry = attempts.get(key);
      if (!entry || now - entry.start > windowMs) return 0;
      return Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000));
    },
    consume(key) {
      const now = Date.now();
      const existing = attempts.get(key);
      if (!existing || now - existing.start > windowMs) {
        prune(now);
        attempts.set(key, { count: 1, start: now });
        return { allowed: true, retryAfter: 0 };
      }
      if (existing.count >= maxAttempts) {
        return {
          allowed: false,
          retryAfter: Math.max(1, Math.ceil((existing.start + windowMs - now) / 1000)),
        };
      }
      existing.count += 1;
      return { allowed: true, retryAfter: 0 };
    },
    recordFailure(key) {
      const now = Date.now();
      const existing = attempts.get(key);
      if (!existing || now - existing.start > windowMs) {
        prune(now);
        attempts.set(key, { count: 1, start: now });
      } else {
        existing.count += 1;
      }
    },
    clear(key) {
      attempts.delete(key);
    },
    size() {
      // Prune expired entries so the reported size reflects live keys only;
      // the hard cap is enforced on insertion (see prune()).
      const now = Date.now();
      for (const [key, entry] of attempts) {
        if (now - entry.start > windowMs) attempts.delete(key);
      }
      return attempts.size;
    },
  };
}
