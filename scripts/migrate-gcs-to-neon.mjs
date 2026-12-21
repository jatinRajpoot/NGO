// Migrate JSON collections from GCS (GALLERY_BUCKET) into Neon PostgreSQL
// app_collections. Idempotent: re-running upserts the same payloads.
//
// Usage:
//   node scripts/migrate-gcs-to-neon.mjs --dry-run   # list + validate only
//   node scripts/migrate-gcs-to-neon.mjs             # perform upserts
//
// Requires DATABASE_URL and GALLERY_BUCKET in the environment.
import { Storage } from '@google-cloud/storage';
import pg from 'pg';

const dryRun = process.argv.includes('--dry-run');
const databaseUrl = String(process.env.DATABASE_URL || '').trim();
const bucketName = String(process.env.GALLERY_BUCKET || '').trim();

if (!databaseUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
if (!bucketName) {
  console.error('GALLERY_BUCKET is required');
  process.exit(1);
}

const parsed = (() => {
  try { return new URL(databaseUrl); } catch { return null; }
})();
const host = parsed?.hostname || '';
const sslmode = parsed?.searchParams?.get('sslmode') || '';
const needSsl = host && host !== 'localhost' && host !== '127.0.0.1' && sslmode !== 'disable';

const pool = new pg.Pool({
  connectionString: databaseUrl,
  ...(needSsl ? { ssl: { rejectUnauthorized: true } } : {}),
});

async function ensureSchema(client) {
  await client.query(`CREATE TABLE IF NOT EXISTS app_collections (collection_key TEXT PRIMARY KEY, data JSONB NOT NULL, version BIGINT NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
}

async function main() {
  const storage = new Storage();
  const bucket = storage.bucket(bucketName);
  const [files] = await bucket.getFiles();
  const jsonFiles = files.filter((f) => f.name.endsWith('.json'));

  console.log(`Found ${jsonFiles.length} JSON object(s) in gs://${bucketName}${dryRun ? ' (dry-run, no writes)' : ''}`);

  const client = await pool.connect();
  try {
    if (!dryRun) await ensureSchema(client);
    let upserted = 0;
    let skipped = 0;
    for (const file of jsonFiles) {
      const key = file.name;
      let data;
      try {
        const [buffer] = await file.download();
        data = JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''));
      } catch (err) {
        console.warn(`Skipping ${key}: invalid JSON (${err?.message || err})`);
        skipped += 1;
        continue;
      }
      if (dryRun) {
        console.log(`[dry-run] would upsert ${key}`);
        upserted += 1;
        continue;
      }
      await client.query(
        `INSERT INTO app_collections (collection_key, data, version) VALUES ($1, $2::jsonb, 1)
         ON CONFLICT (collection_key) DO UPDATE SET data = EXCLUDED.data, version = app_collections.version + 1, updated_at = NOW()
         WHERE app_collections.data IS DISTINCT FROM EXCLUDED.data`,
        [key, JSON.stringify(data)],
      );
      console.log(`Upserted ${key}`);
      upserted += 1;
    }
    console.log(`Done: ${upserted} upserted, ${skipped} skipped${dryRun ? ' (dry-run)' : ''}`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err?.message || err);
  process.exit(1);
});
