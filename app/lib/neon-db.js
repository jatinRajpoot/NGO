// Server-only Neon PostgreSQL persistence (Cloud Run + PgBouncer safe).
// Singleton pool, CAS collection storage, and atomic rate-limit counters.
import pg from 'pg';

const { Pool } = pg;

let pool = null;
let schemaPromise = null;

export function isNeonConfigured() {
  return typeof process.env.DATABASE_URL === 'string' && process.env.DATABASE_URL.trim().length > 0;
}

function parseDatabaseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function buildPoolConfig() {
  const connectionString = String(process.env.DATABASE_URL || '').trim();
  const parsed = parseDatabaseUrl(connectionString);
  const host = parsed?.hostname || '';
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
  const sslmode = parsed?.searchParams?.get('sslmode') || '';
  const needSsl = !isLocal && sslmode !== 'disable';
  return {
    connectionString,
    max: Number(process.env.DB_POOL_MAX || 6),
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 10000,
    ...(needSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  };
}

export function getNeonPool() {
  if (!isNeonConfigured()) return null;
  if (!pool) {
    pool = new Pool(buildPoolConfig());
    pool.on('error', (err) => {
      console.error('[neon-db] pool error', err?.message || err);
    });
  }
  return pool;
}

export async function ensureNeonSchema() {
  const activePool = getNeonPool();
  if (!activePool) throw new Error('DATABASE_URL is not configured');
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const client = await activePool.connect();
      try {
        await client.query(`CREATE TABLE IF NOT EXISTS app_collections (collection_key TEXT PRIMARY KEY, data JSONB NOT NULL, version BIGINT NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
        await client.query(`CREATE TABLE IF NOT EXISTS rate_limits (limiter_key TEXT PRIMARY KEY, window_start BIGINT NOT NULL, attempts INTEGER NOT NULL, expires_at TIMESTAMPTZ NOT NULL)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at ON rate_limits (expires_at)`);
      } finally {
        client.release();
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

export async function neonHealthCheck() {
  if (!isNeonConfigured()) return { ok: false, configured: false };
  const activePool = getNeonPool();
  let client = null;
  try {
    await ensureNeonSchema();
    client = await activePool.connect();
    const result = await client.query('SELECT 1 AS ok');
    return { ok: Boolean(result?.rows?.[0]?.ok), configured: true };
  } catch (err) {
    return { ok: false, configured: true, error: err?.message || String(err) };
  } finally {
    if (client) client.release();
  }
}

function conflictError(message) {
  const err = new Error(message || 'Collection version conflict');
  err.code = 412;
  err.collectionConflict = true;
  return err;
}

// Returns { data, version } or { generation: 0 } shape compatible with json-store (version 0 = absent).
export async function neonLoadCollection(key) {
  await ensureNeonSchema();
  const activePool = getNeonPool();
  const result = await activePool.query('SELECT data, version FROM app_collections WHERE collection_key = $1', [key]);
  if (!result.rows.length) return { generation: 0, version: 0 };
  const row = result.rows[0];
  return { data: row.data, version: Number(row.version), generation: Number(row.version) };
}

// CAS save. expectedVersion === 0 => INSERT ... ON CONFLICT DO NOTHING (must insert exactly 1 row).
// Otherwise UPDATE ... WHERE version = expectedVersion. Throws code 412 on conflict.
export async function neonSaveCollection(key, data, expectedVersion) {
  await ensureNeonSchema();
  const activePool = getNeonPool();
  const payload = JSON.stringify(data);
  if (expectedVersion === 0 || expectedVersion === null || expectedVersion === undefined) {
    const inserted = await activePool.query(
      'INSERT INTO app_collections (collection_key, data, version) VALUES ($1, $2::jsonb, 1) ON CONFLICT (collection_key) DO NOTHING RETURNING version',
      [key, payload],
    );
    if (!inserted.rowCount) throw conflictError(`Collection ${key} already exists (version conflict)`);
    return { version: 1 };
  }
  const updated = await activePool.query(
    'UPDATE app_collections SET data = $2::jsonb, version = version + 1, updated_at = NOW() WHERE collection_key = $1 AND version = $3 RETURNING version',
    [key, payload, Number(expectedVersion)],
  );
  if (!updated.rowCount) throw conflictError(`Collection ${key} version conflict`);
  return { version: Number(updated.rows[0].version) };
}

// Atomic rate-limit helpers. windowStart is epoch ms; attempts increments atomically.
export async function neonRateLimitCheck(key, windowMs, maxAttempts) {
  await ensureNeonSchema();
  const activePool = getNeonPool();
  const now = Date.now();
  const result = await activePool.query('SELECT window_start, attempts, expires_at FROM rate_limits WHERE limiter_key = $1', [key]);
  if (!result.rows.length) return { blocked: false, attempts: 0, retryAfter: 0 };
  const row = result.rows[0];
  const windowStart = Number(row.window_start);
  if (now - windowStart > windowMs || new Date(row.expires_at).getTime() <= now) {
    return { blocked: false, attempts: 0, retryAfter: 0 };
  }
  const attempts = Number(row.attempts);
  const blocked = attempts >= maxAttempts;
  return {
    blocked,
    attempts,
    retryAfter: blocked ? Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)) : 0,
  };
}

export async function neonRateLimitRecord(key, windowMs) {
  await ensureNeonSchema();
  const activePool = getNeonPool();
  const now = Date.now();
  const expiresAt = new Date(now + windowMs).toISOString();
  const result = await activePool.query(
    `INSERT INTO rate_limits (limiter_key, window_start, attempts, expires_at)
     VALUES ($1, $2, 1, $3)
     ON CONFLICT (limiter_key) DO UPDATE SET
       window_start = CASE WHEN rate_limits.window_start + $4 <= $2 THEN EXCLUDED.window_start ELSE rate_limits.window_start END,
       attempts = CASE WHEN rate_limits.window_start + $4 <= $2 THEN 1 ELSE rate_limits.attempts + 1 END,
       expires_at = CASE WHEN rate_limits.window_start + $4 <= $2 THEN EXCLUDED.expires_at ELSE rate_limits.expires_at END
     RETURNING window_start, attempts, expires_at`,
    [key, now, expiresAt, windowMs],
  );
  const row = result.rows[0];
  // Prune best-effort probabilistically (never block or contend on every hit).
  if (Math.random() < 0.05) {
    try {
      await activePool.query('DELETE FROM rate_limits WHERE expires_at < NOW() - INTERVAL \'1 hour\'');
    } catch (err) {
      console.warn('[neon-db] rate-limit prune failed', err?.message || err);
    }
  }
  return { attempts: Number(row.attempts), windowStart: Number(row.window_start) };
}

export async function neonRateLimitReset(key) {
  if (!isNeonConfigured()) return;
  await ensureNeonSchema();
  const activePool = getNeonPool();
  await activePool.query('DELETE FROM rate_limits WHERE limiter_key = $1', [key]);
}

// Consume: single-statement atomic check-and-increment (no TOCTOU race or clock skew).
// Returns { allowed, retryAfter, attempts }.
export async function neonRateLimitConsume(key, windowMs, maxAttempts) {
  await ensureNeonSchema();
  const activePool = getNeonPool();
  const now = Date.now();
  const expiresAt = new Date(now + windowMs).toISOString();
  const result = await activePool.query(
    `INSERT INTO rate_limits (limiter_key, window_start, attempts, expires_at)
     VALUES ($1, $2, 1, $3)
     ON CONFLICT (limiter_key) DO UPDATE SET
       window_start = CASE
         WHEN rate_limits.window_start + $4 <= $2 THEN EXCLUDED.window_start
         ELSE rate_limits.window_start
       END,
       attempts = CASE
         WHEN rate_limits.window_start + $4 <= $2 THEN 1
         WHEN rate_limits.attempts >= $5 THEN $5 + 1
         ELSE rate_limits.attempts + 1
       END,
       expires_at = CASE
         WHEN rate_limits.window_start + $4 <= $2 THEN EXCLUDED.expires_at
         ELSE rate_limits.expires_at
       END
     RETURNING window_start, attempts`,
    [key, now, expiresAt, windowMs, maxAttempts],
  );
  const row = result.rows[0];
  const attempts = Number(row.attempts);
  const windowStart = Number(row.window_start);
  if (Math.random() < 0.05) {
    try {
      await activePool.query('DELETE FROM rate_limits WHERE expires_at < NOW() - INTERVAL \'1 hour\'');
    } catch (err) {
      console.warn('[neon-db] rate-limit prune failed', err?.message || err);
    }
  }
  if (attempts > maxAttempts) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)),
      attempts,
    };
  }
  return { allowed: true, retryAfter: 0, attempts };
}

export async function closeNeonPool() {
  if (pool) {
    const active = pool;
    pool = null;
    schemaPromise = null;
    await active.end().catch((err) => {
      console.warn('[neon-db] pool close failed', err?.message || err);
    });
  }
}
