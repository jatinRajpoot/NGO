import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getCached, getCacheEpoch, invalidateCache, makeCacheKey, READ_CACHE_TTL_MS, setCached } from './read-cache.js';
import { isNeonConfigured, neonLoadCollection, neonSaveCollection } from './neon-db.js';

const isMissing = error => error?.code === 'ENOENT' || Number(error?.code || error?.statusCode || error?.status) === 404;
const isConflict = error => Number(error?.code || error?.statusCode || error?.status) === 412;

const EXPLICIT_LOCAL_DIR_ENVS = [
  'GALLERY_DATA_DIR',
  'PORTAL_DATA_DIR',
  'ADMIN_DATA_DIR',
  'FINANCE_DATA_DIR',
  'OPERATIONS_DATA_DIR',
  'SUPPORT_DATA_DIR',
  'MEMBERSHIP_DATA_DIR',
  'POSTS_DATA_DIR',
  'ADMIN_SYSTEM_DATA_DIR',
];

function hasExplicitLocalDataDir() {
  if (process.env.ALLOW_EPHEMERAL_LOCAL_STORAGE === 'true') return true;
  return EXPLICIT_LOCAL_DIR_ENVS.some((name) => typeof process.env[name] === 'string' && process.env[name].trim().length > 0);
}

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function canUseLocalStorage() {
  return !isProduction() || hasExplicitLocalDataDir();
}

function parseJson(raw) {
  return JSON.parse(String(raw).replace(/^\uFEFF/, ''));
}

function jitteredBackoff(attempt) {
  const base = Math.min(50 * Math.pow(2, attempt), 1000);
  return base + Math.random() * 100;
}

function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error(message)), ms);
      if (typeof timer.unref === 'function') timer.unref();
    }),
  ]);
}

// Keep the existing object names and JSON schemas. Every write compares the
// generation read by its operation; a conflict reruns that operation on fresh data.
export function createJsonStore({ prefix, getBucket, getDirectory, filename = name => `${name}.json`, examples = false, bypassCache = false }) {
  const transactions = new AsyncLocalStorage();
  const queues = new Map();

  function neonKeyFor(name) {
    return `${prefix}/${filename(name)}`;
  }

  function cacheKeyFor(name) {
    if (bypassCache) return null;
    let scope = 'unknown-scope';
    try {
      if (isNeonConfigured()) {
        scope = 'neon';
      } else {
        const bucket = getBucket();
        scope = bucket ? `gcs:${bucket.name || prefix}` : `local:${getDirectory()}`;
      }
    } catch {
      try { scope = `local:${getDirectory()}`; } catch { scope = 'unknown-scope'; }
    }
    return makeCacheKey(scope, prefix, filename(name));
  }

  async function load(name) {
    if (isNeonConfigured()) {
      try {
        const record = await neonLoadCollection(neonKeyFor(name));
        if (record.data === undefined) return { generation: 0 };
        return { data: record.data, generation: record.generation ?? record.version ?? 0 };
      } catch (err) {
        // Surface Neon errors (do not silently fall back to ephemeral disk in production).
        throw err;
      }
    }
    const bucket = getBucket();
    if (!bucket) {
      if (!canUseLocalStorage()) return { generation: 0 };
      const target = path.join(getDirectory(), filename(name));
      try {
        return { data: parseJson(await readFile(target, 'utf8')), generation: null };
      } catch (error) {
        if (error?.code === 'ENOENT') return { generation: 0 };
        throw error;
      }
    }
    const key = `${prefix}/${filename(name)}`;
    for (let attempt = 0; attempt < 12; attempt++) {
      let generation;
      try {
        const [metadata] = await bucket.file(key).getMetadata();
        generation = metadata.generation;
        const [buffer] = await bucket.file(key, { generation }).download();
        return { data: parseJson(buffer.toString('utf8')), generation };
      } catch (error) {
        if (!isMissing(error)) throw error;
        if (generation === undefined) return { generation: 0 };
        // A writer replaced the pinned generation; retry a consistent read.
      }
    }
    throw new Error(`Could not read a stable ${prefix} collection`);
  }

  async function save(name, data, generation) {
    const payload = JSON.stringify(data);
    const key = cacheKeyFor(name);
    if (key) invalidateCache(key);
    if (isNeonConfigured()) {
      const neonKey = neonKeyFor(name);
      try {
        await neonSaveCollection(neonKey, data, generation ?? 0);
      } catch (error) {
        if (isConflict(error)) error.collectionConflict = neonKey;
        throw error;
      }
      if (key) invalidateCache(key);
      return;
    }
    const bucket = getBucket();
    if (bucket) {
      try {
        await bucket.file(`${prefix}/${filename(name)}`).save(payload, {
          contentType: 'application/json', resumable: false,
          preconditionOpts: { ifGenerationMatch: generation },
        });
      } catch (error) {
        if (isConflict(error)) error.collectionConflict = `${prefix}/${filename(name)}`;
        throw error;
      }
      if (key) invalidateCache(key);
      return;
    }
    if (!canUseLocalStorage()) {
      throw new Error('Production persistent storage not configured: set DATABASE_URL (Neon PostgreSQL) or GALLERY_BUCKET');
    }
    const target = path.join(getDirectory(), filename(name));
    const temporary = `${target}.tmp.${randomUUID()}`;
    try {
      await writeFile(temporary, payload, { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, target);
    } finally {
      await unlink(temporary).catch(() => { /* best-effort temp cleanup; ignore missing temp */ });
    }
    if (key) invalidateCache(key);
  }

  async function localFileSignature(name) {
    try {
      const st = await stat(path.join(getDirectory(), filename(name)));
      return `${st.mtimeMs}:${st.size}`;
    } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw error;
    }
  }

  function hasNoPersistentStorage() {
    if (isNeonConfigured()) return false;
    try {
      if (getBucket()) return false;
    } catch {
      // Bucket probe failure falls through to local-storage check.
    }
    return !canUseLocalStorage();
  }

  async function processedSeed(seed) {
    let initial = await seed();
    if (!examples && Array.isArray(initial) && process.env.GSDD_DEMO_DATA !== '1' && process.env.ENABLE_DEMO_SEED_DATA !== 'true') initial = [];
    return initial;
  }

  async function read(name, seed = () => []) {
    const inTransaction = Boolean(transactions.getStore());
    const useCache = !bypassCache && !inTransaction;
    const bucket = (() => {
      try { return isNeonConfigured() ? null : getBucket(); } catch { return null; }
    })();
    const key = useCache ? cacheKeyFor(name) : null;
    if (key) {
      const cached = getCached(key);
      if (cached !== undefined) {
        if (isNeonConfigured() || bucket) return cached;
        const sig = await localFileSignature(name);
        if (sig !== null && cached && cached.__localSig === sig) return cached.data;
      }
    }
    // Production fail-closed read: return seed/default without writing to ephemeral disk.
    if (hasNoPersistentStorage()) {
      const context = transactions.getStore();
      if (context?.name === name) context.generation = 0;
      return processedSeed(seed);
    }
    for (let attempt = 0; attempt < 12; attempt++) {
      const readKey = bypassCache ? null : cacheKeyFor(name);
      const epochBeforeLoad = readKey ? getCacheEpoch(readKey) : 0;
      const record = await load(name);
      const context = transactions.getStore();
      if (context?.name === name) context.generation = record.generation;
      if (record.data !== undefined) {
        if (!context && readKey) {
          if (isNeonConfigured() || bucket) {
            setCached(readKey, record.data, READ_CACHE_TTL_MS, epochBeforeLoad);
          } else {
            const sig = await localFileSignature(name);
            if (sig !== null) setCached(readKey, { __localSig: sig, data: record.data }, READ_CACHE_TTL_MS, epochBeforeLoad);
          }
        }
        return record.data;
      }
      let initial = await processedSeed(seed);
      try { await save(name, initial, 0); }
      catch (error) { if (isConflict(error)) { await new Promise((r) => setTimeout(r, jitteredBackoff(attempt))); continue; } throw error; }
      // Reread after initialization to capture its generation, never a later
      // writer's generation paired with the earlier initializer's payload.
    }
    throw new Error(`Could not initialize ${prefix} collection`);
  }

  async function write(name, data) {
    const context = transactions.getStore();
    if (context?.name !== name) throw new Error(`Write outside ${prefix}/${name} transaction`);
    if (context.generation === undefined && context.hasWritten) throw new Error('Reread a collection before writing it again');
    const generation = context.generation === undefined ? (await load(name)).generation : context.generation;
    await save(name, data, generation);
    context.generation = undefined;
    context.hasWritten = true;
  }

  function run(name, operation) {
    if (transactions.getStore()?.name === name) return operation();
    const previous = queues.get(name) || Promise.resolve();
    const next = (async () => {
      // 15s lock-acquire timeout so a hung predecessor cannot block forever.
      await withTimeout(previous.catch(() => { /* predecessor already handled; proceed */ }), 15000, `Timed out waiting for ${prefix}/${name} lock`);
      for (let attempt = 0; attempt < 12; attempt++) {
        try { return await transactions.run({ name }, operation); }
        catch (error) {
          const expected = isNeonConfigured() ? neonKeyFor(name) : `${prefix}/${filename(name)}`;
          const conflictKey = error.collectionConflict;
          const isOurConflict = conflictKey === expected || conflictKey === true || (isConflict(error) && !conflictKey);
          if (!isOurConflict || attempt === 11) throw error;
          await new Promise((resolve) => setTimeout(resolve, jitteredBackoff(attempt)));
        }
      }
    })();
    queues.set(name, next.catch(() => { /* keep queue alive after failures */ }));
    return next;
  }

  return { read, write, run };
}

// Public references must remain unique after arbitrary deletions, including
// deletion of the latest record. UUIDs do not depend on collection length.
export function publicReference(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${randomUUID().replaceAll('-', '').toUpperCase()}`;
}

export { toCsv } from './csv-safe.js';
