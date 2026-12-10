// In-process TTL cache for read-only store reads (Wave B1).
// Keys MUST include every discriminator that changes the underlying data
// (bucket name or local data directory, collection/prefix, object name) so
// isolated test directories and different collections never cross-contaminate.
// Callers must bypass this cache inside write transactions and invalidate
// synchronously on every mutation; see json-store.js / gallery-store.js.
export const READ_CACHE_TTL_MS = 20000;

const entries = new Map();

function clone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (typeof structuredClone === 'function') {
    try { return structuredClone(value); } catch { /* fall through */ }
  }
  return JSON.parse(JSON.stringify(value));
}

export function makeCacheKey(...parts) {
  return JSON.stringify(parts.map((p) => String(p ?? '')));
}

export function getCached(key, now = Date.now()) {
  const hit = entries.get(key);
  if (!hit) return undefined;
  if (now >= hit.expiresAt) {
    entries.delete(key);
    return undefined;
  }
  return clone(hit.value);
}

export function setCached(key, value, ttlMs = READ_CACHE_TTL_MS) {
  entries.set(key, { value: clone(value), expiresAt: Date.now() + ttlMs });
}

export function invalidateCache(key) {
  entries.delete(key);
}

export function invalidateCachePrefix(prefix) {
  for (const key of entries.keys()) {
    if (key.includes(prefix)) entries.delete(key);
  }
}

export function clearReadCache() {
  entries.clear();
}

export function hasCached(key, now = Date.now()) {
  const hit = entries.get(key);
  if (!hit) return false;
  if (now >= hit.expiresAt) { entries.delete(key); return false; }
  return true;
}
