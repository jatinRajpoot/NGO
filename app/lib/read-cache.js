// In-process TTL cache for read-only store reads (Wave B1).
// Keys MUST include every discriminator that changes the underlying data
// (bucket name or local data directory, collection/prefix, object name) so
// isolated test directories and different collections never cross-contaminate.
// Callers must bypass this cache inside write transactions and invalidate
// synchronously on every mutation; see json-store.js / gallery-store.js.
export const READ_CACHE_TTL_MS = 20000;
const MAX_CACHE_ENTRIES = 512;

const entries = new Map();
const epochs = new Map();
let globalEpoch = 0;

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

export function getCacheEpoch(key) {
  return (epochs.get(key) || 0) + globalEpoch;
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

export function setCached(key, value, ttlMs = READ_CACHE_TTL_MS, expectedEpoch = undefined) {
  // Reject stale repopulation if a concurrent writer invalidated this key while the read was in flight.
  if (expectedEpoch !== undefined && getCacheEpoch(key) !== expectedEpoch) return false;
  if (entries.size >= MAX_CACHE_ENTRIES && !entries.has(key)) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
  entries.set(key, { value: clone(value), expiresAt: Date.now() + ttlMs });
  return true;
}

export function invalidateCache(key) {
  epochs.set(key, (epochs.get(key) || 0) + 1);
  entries.delete(key);
}

export function invalidateCachePrefix(prefix) {
  globalEpoch += 1;
  for (const key of entries.keys()) {
    if (key.includes(prefix)) entries.delete(key);
  }
}

export function clearReadCache() {
  globalEpoch += 1;
  entries.clear();
  epochs.clear();
}

export function hasCached(key, now = Date.now()) {
  const hit = entries.get(key);
  if (!hit) return false;
  if (now >= hit.expiresAt) { entries.delete(key); return false; }
  return true;
}
