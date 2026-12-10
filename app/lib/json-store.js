import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getCached, getCacheEpoch, invalidateCache, makeCacheKey, READ_CACHE_TTL_MS, setCached } from './read-cache.js';

const isMissing = error => error?.code === 'ENOENT' || Number(error?.code || error?.statusCode || error?.status) === 404;
const isConflict = error => Number(error?.code || error?.statusCode || error?.status) === 412;

function parseJson(raw) {
  return JSON.parse(String(raw).replace(/^\uFEFF/, ''));
}

// Keep the existing object names and JSON schemas. Every write compares the
// generation read by its operation; a conflict reruns that operation on fresh data.
export function createJsonStore({ prefix, getBucket, getDirectory, filename = name => `${name}.json`, examples = false }) {
  const transactions = new AsyncLocalStorage();
  const queues = new Map();

  // Wave B1: short-TTL in-process read cache. The key always includes the
  // bucket name (GCS) or the resolved local directory, plus prefix/object, so
  // isolated test dirs or tenant dirs never collide. Cache is bypassed inside
  // transactions (generation checks must stay fresh) and invalidated
  // synchronously on every save/write below.
  function cacheKeyFor(name) {
    let scope = 'unknown-scope';
    try {
      const bucket = getBucket();
      scope = bucket ? `gcs:${bucket.name || prefix}` : `local:${getDirectory()}`;
    } catch {
      try { scope = `local:${getDirectory()}`; } catch { /* keep fallback */ }
    }
    return makeCacheKey(scope, prefix, filename(name));
  }

  async function load(name) {
    const bucket = getBucket();
    if (!bucket) {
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
    invalidateCache(key);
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
      invalidateCache(key);
      return;
    }
    const target = path.join(getDirectory(), filename(name));
    const temporary = `${target}.tmp.${randomUUID()}`;
    try {
      await writeFile(temporary, payload, { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, target);
    } finally {
      await unlink(temporary).catch(() => {});
    }
    invalidateCache(key);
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

  async function read(name, seed = () => []) {
    const inTransaction = Boolean(transactions.getStore());
    const bucket = getBucket();
    const key = inTransaction ? null : cacheKeyFor(name);
    if (key) {
      const cached = getCached(key);
      if (cached !== undefined) {
        if (bucket) return cached;
        const sig = await localFileSignature(name);
        if (sig !== null && cached && cached.__localSig === sig) return cached.data;
      }
    }
    for (let attempt = 0; attempt < 12; attempt++) {
      const readKey = cacheKeyFor(name);
      const epochBeforeLoad = getCacheEpoch(readKey);
      const record = await load(name);
      const context = transactions.getStore();
      if (context?.name === name) context.generation = record.generation;
      if (record.data !== undefined) {
        if (!context) {
          if (bucket) {
            setCached(readKey, record.data, READ_CACHE_TTL_MS, epochBeforeLoad);
          } else {
            const sig = await localFileSignature(name);
            if (sig !== null) setCached(readKey, { __localSig: sig, data: record.data }, READ_CACHE_TTL_MS, epochBeforeLoad);
          }
        }
        return record.data;
      }
      let initial = await seed();
      if (!examples && Array.isArray(initial) && process.env.NODE_ENV === 'production' && process.env.GSDD_DEMO_DATA !== '1' && process.env.ENABLE_DEMO_SEED_DATA !== 'true') initial = [];
      try { await save(name, initial, 0); }
      catch (error) { if (isConflict(error)) continue; throw error; }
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
    const next = previous.then(async () => {
      for (let attempt = 0; attempt < 12; attempt++) {
        try { return await transactions.run({ name }, operation); }
        catch (error) {
          if (error.collectionConflict !== `${prefix}/${filename(name)}` || attempt === 11) throw error;
        }
      }
    });
    queues.set(name, next.catch(() => {}));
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
