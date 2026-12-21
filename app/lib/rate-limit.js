import { isIP } from 'node:net';
import { isNeonConfigured, neonRateLimitCheck, neonRateLimitRecord, neonRateLimitReset, neonRateLimitConsume } from './neon-db.js';

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX_ATTEMPTS = 20;
const MAX_TRACKED_KEYS = 2048;
const MAX_CLIENT_KEY_LENGTH = 64;

function normalizeIp(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase().replace(/^"|"$/g, '');
  if (trimmed.length === 0 || trimmed.length > MAX_CLIENT_KEY_LENGTH) return null;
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
 * Never ignore XFF just because it is long: inspect LAST 1024 chars / last 16
 * entries first; only fall back when XFF is absent.
 */
export function getClientIpKey(request) {
  const xff = request?.headers?.get?.('x-forwarded-for');
  if (typeof xff === 'string' && xff.trim().length > 0) {
    const tail = xff.length > 1024 ? xff.slice(-1024) : xff;
    const parts = tail.split(',').slice(-16);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const ip = normalizeIp(parts[i]);
      if (ip) return ip;
    }
    // No parseable IP in the inspected tail: fall through to fallback headers.
    // (Length alone never discards a valid tail IP above.)
  }
  for (const header of ['x-real-ip', 'cf-connecting-ip']) {
    const ip = normalizeIp(request?.headers?.get?.(header));
    if (ip) return ip;
  }
  return 'unknown';
}

/**
 * Create a bounded sliding-window rate limiter. Sync API intact; async Neon
 * variants available when DATABASE_URL configured.
 */
export function createRateLimiter({
  windowMs = DEFAULT_WINDOW_MS,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  maxTrackedKeys = MAX_TRACKED_KEYS,
  namespace = '',
} = {}) {
  const attempts = new Map();
  const keyCap = Number.isFinite(maxTrackedKeys) && maxTrackedKeys >= 1
    ? Math.floor(maxTrackedKeys)
    : MAX_TRACKED_KEYS;

  function neonKey(key) {
    const ns = namespace || 'default';
    return `${ns}:${key}`;
  }

  function prune(now) {
    for (const [key, entry] of attempts) {
      if (now - entry.start > windowMs) attempts.delete(key);
    }
    while (attempts.size >= keyCap) {
      // Prefer evicting non-blocked lowest-attempt / oldest entries first.
      let victim = null;
      let victimCount = Infinity;
      let victimStart = Infinity;
      for (const [key, entry] of attempts) {
        const blocked = entry.count >= maxAttempts;
        if (blocked) continue;
        if (entry.count < victimCount || (entry.count === victimCount && entry.start < victimStart)) {
          victim = key;
          victimCount = entry.count;
          victimStart = entry.start;
        }
      }
      if (victim === null) {
        // All entries blocked: evict lowest-count oldest blocked as last resort.
        for (const [key, entry] of attempts) {
          if (entry.count < victimCount || (entry.count === victimCount && entry.start < victimStart)) {
            victim = key;
            victimCount = entry.count;
            victimStart = entry.start;
          }
        }
      }
      if (victim === undefined || victim === null) break;
      attempts.delete(victim);
    }
  }

  function isBlockedSync(key) {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry) return false;
    if (now - entry.start > windowMs) {
      attempts.delete(key);
      return false;
    }
    return entry.count >= maxAttempts;
  }

  function retryAfterSync(key) {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || now - entry.start > windowMs) return 0;
    return Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000));
  }

  function consumeSync(key) {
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
  }

  function recordFailureSync(key) {
    const now = Date.now();
    const existing = attempts.get(key);
    if (!existing || now - existing.start > windowMs) {
      prune(now);
      attempts.set(key, { count: 1, start: now });
    } else {
      existing.count += 1;
    }
  }

  function clearSync(key) {
    attempts.delete(key);
  }

  return {
    isBlocked(key) {
      return isBlockedSync(key);
    },
    retryAfterSeconds(key) {
      return retryAfterSync(key);
    },
    consume(key) {
      return consumeSync(key);
    },
    recordFailure(key) {
      recordFailureSync(key);
    },
    clear(key) {
      clearSync(key);
    },
    // Alias reset() per spec (some callers may use reset).
    reset(key) {
      clearSync(key);
    },
    size() {
      const now = Date.now();
      for (const [key, entry] of attempts) {
        if (now - entry.start > windowMs) attempts.delete(key);
      }
      return attempts.size;
    },
    // --- Async Neon-backed variants (fall back to in-memory when unset) ---
    async isBlockedAsync(key) {
      if (!isNeonConfigured()) return isBlockedSync(key);
      try {
        const result = await neonRateLimitCheck(neonKey(key), windowMs, maxAttempts);
        return result.blocked;
      } catch (err) {
        console.warn('[rate-limit] Neon check failed, falling back to memory', err?.message || err);
        return isBlockedSync(key);
      }
    },
    async retryAfterSecondsAsync(key) {
      if (!isNeonConfigured()) return retryAfterSync(key);
      try {
        const result = await neonRateLimitCheck(neonKey(key), windowMs, maxAttempts);
        return result.retryAfter || 0;
      } catch (err) {
        console.warn('[rate-limit] Neon retryAfter failed, falling back to memory', err?.message || err);
        return retryAfterSync(key);
      }
    },
    async recordFailureAsync(key) {
      if (!isNeonConfigured()) { recordFailureSync(key); return; }
      try {
        await neonRateLimitRecord(neonKey(key), windowMs);
        recordFailureSync(key);
      } catch (err) {
        console.warn('[rate-limit] Neon record failed, falling back to memory', err?.message || err);
        recordFailureSync(key);
      }
    },
    async resetAsync(key) {
      clearSync(key);
      if (!isNeonConfigured()) return;
      try {
        await neonRateLimitReset(neonKey(key));
      } catch (err) {
        console.warn('[rate-limit] Neon reset failed', err?.message || err);
      }
    },
    async consumeAsync(key) {
      if (!isNeonConfigured()) return consumeSync(key);
      try {
        const result = await neonRateLimitConsume(neonKey(key), windowMs, maxAttempts);
        // Mirror into memory for sync callers on same instance.
        if (result.allowed) {
          const now = Date.now();
          const existing = attempts.get(key);
          if (!existing || now - existing.start > windowMs) {
            prune(now);
            attempts.set(key, { count: result.attempts || 1, start: now });
          } else {
            existing.count = result.attempts || existing.count + 1;
          }
        }
        return { allowed: result.allowed, retryAfter: result.retryAfter || 0 };
      } catch (err) {
        console.warn('[rate-limit] Neon consume failed, falling back to memory', err?.message || err);
        return consumeSync(key);
      }
    },
    // Expose config for callers/tests that may inspect it.
    windowMs,
    maxAttempts,
  };
}

export const DEFAULT_RATE_LIMIT_CONFIG = { windowMs: DEFAULT_WINDOW_MS, maxAttempts: DEFAULT_MAX_ATTEMPTS };
