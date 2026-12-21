import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { readFileSync } from 'node:fs';
import { isNeonConfigured, neonHealthCheck } from '../app/lib/neon-db.js';
import { createJsonStore } from '../app/lib/json-store.js';
import { createRateLimiter, getClientIpKey } from '../app/lib/rate-limit.js';
import { toCsv } from '../app/lib/csv-safe.js';
import { sanitizeRichHtml } from '../app/lib/html-sanitizer.js';

test('neon-db: reports unconfigured cleanly when DATABASE_URL is absent', async () => {
  const prev = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    assert.equal(isNeonConfigured(), false);
    const health = await neonHealthCheck();
    assert.equal(health.configured, false);
    assert.equal(health.ok, false);
  } finally {
    if (prev !== undefined) process.env.DATABASE_URL = prev;
  }
});

test('json-store: fails closed on production writes without DATABASE_URL or GALLERY_BUCKET', async () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    GALLERY_BUCKET: process.env.GALLERY_BUCKET,
    ALLOW_EPHEMERAL_LOCAL_STORAGE: process.env.ALLOW_EPHEMERAL_LOCAL_STORAGE,
    PORTAL_DATA_DIR: process.env.PORTAL_DATA_DIR,
    ADMIN_DATA_DIR: process.env.ADMIN_DATA_DIR,
    GALLERY_DATA_DIR: process.env.GALLERY_DATA_DIR,
  };
  const dir = mkdtempSync(path.join(tmpdir(), 'gsdd-failclosed-'));
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.DATABASE_URL;
    delete process.env.GALLERY_BUCKET;
    delete process.env.ALLOW_EPHEMERAL_LOCAL_STORAGE;
    delete process.env.PORTAL_DATA_DIR;
    delete process.env.ADMIN_DATA_DIR;
    delete process.env.GALLERY_DATA_DIR;

    const store = createJsonStore({
      prefix: 'test-prod',
      getBucket: () => null,
      getDirectory: () => dir,
      bypassCache: true,
    });

    // Read-only access returns empty/seed without crashing health checks
    const items = await store.read('items', () => [{ id: 1 }]);
    assert.deepEqual(items, []);

    // Write MUST fail closed in production without persistent storage
    await assert.rejects(
      () => store.run('items', async () => {
        await store.write('items', [{ id: 2 }]);
      }),
      /Production persistent storage not configured/i
    );
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rate-limit: long XFF header still parses tail IP and ignores spoofed x-real-ip', () => {
  const longPadding = Array.from({ length: 120 }, () => '10.0.0.1').join(', ');
  const xff = `${longPadding}, 203.0.113.42`;
  assert.ok(xff.length > 1024, 'test XFF should exceed 1024 chars');

  const req = new Request('https://example.org/api/test', {
    headers: {
      'x-forwarded-for': xff,
      'x-real-ip': '6.6.6.6',
      'cf-connecting-ip': '7.7.7.7',
    },
  });
  assert.equal(getClientIpKey(req), '203.0.113.42');
});

test('rate-limit: flooding distinct keys cannot evict an actively blocked attacker key', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxAttempts: 3, maxTrackedKeys: 16 });
  limiter.recordFailure('attacker-ip');
  limiter.recordFailure('attacker-ip');
  limiter.recordFailure('attacker-ip');
  assert.equal(limiter.isBlocked('attacker-ip'), true);

  for (let i = 0; i < 64; i += 1) {
    limiter.recordFailure(`flood-${i}`);
  }
  assert.equal(limiter.isBlocked('attacker-ip'), true, 'blocked attacker must remain blocked after flood');
});

test('csv-safe: neutralizes whitespace-prefixed formulas and leading pipe', () => {
  const csv = toCsv(['col'], [[' =2+5'], ['|calc'], ['safe']]);
  assert.ok(csv.includes("'=2+5") || csv.includes("' =2+5"), `expected formula neutralization in: ${csv}`);
  assert.ok(csv.includes("'|calc"), `expected pipe neutralization in: ${csv}`);
  assert.ok(csv.includes('safe'));
});

test('html-sanitizer: iframes get sandbox/referrerpolicy and long output never truncates mid-tag', () => {
  const iframeHtml = sanitizeRichHtml('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>');
  assert.ok(iframeHtml.includes('sandbox="'), 'iframe must include sandbox attribute');
  assert.ok(iframeHtml.includes('referrerpolicy="'), 'iframe must include referrerpolicy attribute');

  const huge = '<p>' + '<a href="https://example.org/path">link</a> '.repeat(900) + '</p>';
  const out = sanitizeRichHtml(huge);
  assert.ok(out.length <= 25000);
  const lastLt = out.lastIndexOf('<');
  const lastGt = out.lastIndexOf('>');
  assert.ok(lastLt <= lastGt, `sanitized output must not end with an unclosed tag: ${out.slice(-40)}`);
});

test('api-helpers: enforces fail-closed origin check default and bounded 413 body limit', () => {
  const src = readFileSync(path.resolve(import.meta.dirname, '../app/lib/api-helpers.js'), 'utf8');
  assert.ok(src.includes('!isSafeMethod'), 'requireAdminApi must default checkOrigin to true for non-safe methods');
  assert.ok(src.includes('status: 413'), 'readJsonBody must return 413 for oversized payloads');
  assert.ok(src.includes('reader.cancel()'), 'readJsonBody must cancel oversized streams before buffering');
});
