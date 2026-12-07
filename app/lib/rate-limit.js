import { isIP } from 'node:net';

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX_ATTEMPTS = 20;
const MAX_TRACKED_KEYS = 2048;

/**
 * Extract the closest proxy-appended client IP (last hop in x-forwarded-for).
 */
export function getClientIpKey(request) {
  const xff = request?.headers?.get?.('x-forwarded-for');
  if (typeof xff === 'string' && xff.trim()) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean).slice(-16);
    const candidate = parts[parts.length - 1];
    if (candidate && isIP(candidate)) return candidate;
  }
  for (const header of ['x-real-ip', 'cf-connecting-ip']) {
    const val = request?.headers?.get?.(header);
    if (typeof val === 'string' && val.trim() && isIP(val.trim())) {
      return val.trim();
    }
  }
  return 'unknown';
}

/**
 * Create an in-memory bounded sliding-window rate limiter for auth endpoints.
 */
export function createRateLimiter({ windowMs = DEFAULT_WINDOW_MS, maxAttempts = DEFAULT_MAX_ATTEMPTS } = {}) {
  const attempts = new Map();

  function prune(now) {
    for (const [key, entry] of attempts) {
      if (now - entry.start > windowMs) attempts.delete(key);
    }
    while (attempts.size >= MAX_TRACKED_KEYS) {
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
  };
}
