import './helpers/register-source.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

// Wave A1 regression tests: sandbox-payment gating, demo-seed PII gating,
// production session-secret fail-fast, rate-limiter hardening + public POST
// limits, and removal of silent empty catch blocks. Isolated temp dirs only.
const tempRoot = await mkdtemp(path.join(tmpdir(), 'gsdd-a1-test-'));

const ENV_KEYS = [
  'NODE_ENV', 'ENABLE_SANDBOX_PAYMENTS', 'ENABLE_DEMO_SEED_DATA', 'GSDD_DEMO_DATA',
  'PORTAL_SESSION_SECRET', 'TEAM_SESSION_SECRET', 'ADMIN_SESSION_SECRET',
  'FINANCE_DATA_DIR',
];
const originalEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

process.env.NODE_ENV = 'development';
process.env.GALLERY_BUCKET = '';
process.env.PORTAL_DATA_DIR = tempRoot;
process.env.ADMIN_DATA_DIR = tempRoot;
process.env.FINANCE_DATA_DIR = tempRoot;
process.env.OPERATIONS_DATA_DIR = tempRoot;
process.env.SUPPORT_DATA_DIR = tempRoot;
process.env.PORTAL_SESSION_SECRET = 'a1-portal-secret-at-least-32-characters-long';
process.env.TEAM_SESSION_SECRET = 'a1-team-secret-at-least-32-characters-longgg';
delete process.env.ENABLE_SANDBOX_PAYMENTS;
delete process.env.ENABLE_DEMO_SEED_DATA;
delete process.env.GSDD_DEMO_DATA;

after(async () => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
  await rm(tempRoot, { recursive: true, force: true });
});

function snapshotEnv() {
  return Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
}
function restoreEnv(snap) {
  for (const key of ENV_KEYS) {
    if (snap[key] === undefined) delete process.env[key];
    else process.env[key] = snap[key];
  }
}
async function withEnv(patch, fn) {
  const snap = snapshotEnv();
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    restoreEnv(snap);
  }
}

function fakeRequest({ urlPath = '/api/public/jobs/', body = {}, xff = '203.0.113.50' } = {}) {
  const headersMap = {
    origin: 'http://127.0.0.1:3100',
    host: '127.0.0.1:3100',
    'x-forwarded-for': xff,
    'sec-fetch-site': 'same-origin',
    'x-forwarded-proto': 'http',
  };
  return {
    url: `http://127.0.0.1:3100${urlPath}`,
    headers: {
      get: (name) => {
        const v = headersMap[String(name).toLowerCase()];
        return v === undefined ? null : v;
      },
    },
    async json() {
      return body;
    },
  };
}

test('sandbox payments: gated in production at store level, enabled with opt-in flag', async () => {
  const finance = await import('../app/lib/finance-store.js');

  // Development: enabled.
  await withEnv({ NODE_ENV: 'development', ENABLE_SANDBOX_PAYMENTS: undefined }, async () => {
    assert.equal(finance.isSandboxPaymentsEnabled(), true);
    const res = await finance.createGatewaySession({ gateway: 'razorpay', donorName: 'A1 Tester', amount: 100 });
    assert.equal(res.ok, true);
  });

  // Production without opt-in: 403 from both create and verify.
  await withEnv({ NODE_ENV: 'production', ENABLE_SANDBOX_PAYMENTS: undefined }, async () => {
    assert.equal(finance.isSandboxPaymentsEnabled(), false);
    const created = await finance.createGatewaySession({ gateway: 'razorpay', donorName: 'A1 Tester', amount: 100 });
    assert.deepEqual(created, { ok: false, status: 403, error: 'Sandbox payments are disabled in production.' });
    const verified = await finance.verifyGatewaySession({ sessionId: 'GWSESS-X' });
    assert.equal(verified.status, 403);
    assert.equal(verified.error, 'Sandbox payments are disabled in production.');
  });

  // Production with explicit opt-in: enabled again.
  await withEnv({ NODE_ENV: 'production', ENABLE_SANDBOX_PAYMENTS: 'true' }, async () => {
    assert.equal(finance.isSandboxPaymentsEnabled(), true);
    const res = await finance.createGatewaySession({ gateway: 'razorpay', donorName: 'A1 Tester', amount: 100 });
    assert.equal(res.ok, true);
  });
});

test('sandbox payments: HTTP route returns 403 in production and rate-limits in development', async () => {
  const route = await import('../app/api/payments/sandbox/route.js');

  await withEnv({ NODE_ENV: 'production', ENABLE_SANDBOX_PAYMENTS: undefined }, async () => {
    const res = await route.POST(fakeRequest({
      urlPath: '/api/payments/sandbox/',
      body: { gateway: 'razorpay', donorName: 'A1 Tester', amount: 100 },
      xff: '203.0.113.60',
    }));
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, 'Sandbox payments are disabled in production.');
  });

  // 20 allowed, 21st from the same client IP is rate-limited (429).
  await withEnv({ NODE_ENV: 'development', ENABLE_SANDBOX_PAYMENTS: undefined }, async () => {
    let lastStatus = null;
    for (let i = 0; i < 21; i += 1) {
      const res = await route.POST(fakeRequest({
        urlPath: '/api/payments/sandbox/',
        body: { gateway: 'razorpay', donorName: 'A1 Tester', amount: 100 },
        xff: '203.0.113.99',
      }));
      lastStatus = res.status;
      if (i < 20) assert.equal(res.status, 201, `request ${i + 1} should be allowed`);
    }
    assert.equal(lastStatus, 429, '21st request from same IP must be rate-limited');
  });
});

test('demo seed: no PII/PAN seed data in production unless ENABLE_DEMO_SEED_DATA=true', async () => {
  const finance = await import('../app/lib/finance-store.js');

  const devDir = await mkdtemp(path.join(tempRoot, 'seed-dev-'));
  await withEnv({ NODE_ENV: 'development', FINANCE_DATA_DIR: devDir, ENABLE_DEMO_SEED_DATA: undefined, GSDD_DEMO_DATA: undefined }, async () => {
    assert.equal(finance.isDemoSeedDataEnabled(), false);
    const mandates = await finance.listAutoPayMandates();
    assert.deepEqual(mandates, [], 'development without opt-in must start with empty AutoPay mandates');
  });

  const prodDir = await mkdtemp(path.join(tempRoot, 'seed-prod-'));
  await withEnv({ NODE_ENV: 'production', FINANCE_DATA_DIR: prodDir, ENABLE_DEMO_SEED_DATA: undefined }, async () => {
    assert.equal(finance.isDemoSeedDataEnabled(), false);
    const mandates = await finance.listAutoPayMandates();
    assert.deepEqual(mandates, [], 'production without opt-in must start with empty AutoPay mandates');
  });

  const optInDir = await mkdtemp(path.join(tempRoot, 'seed-optin-'));
  // json-store.js (outside A1 ownership) independently blanks production
  // seeds unless GSDD_DEMO_DATA=1, so the opt-in phase sets both flags.
  await withEnv({ NODE_ENV: 'production', FINANCE_DATA_DIR: optInDir, ENABLE_DEMO_SEED_DATA: 'true', GSDD_DEMO_DATA: '1' }, async () => {
    assert.equal(finance.isDemoSeedDataEnabled(), true);
    const mandates = await finance.listAutoPayMandates();
    assert.ok(mandates.length > 0, 'production with opt-in keeps demo seed');
  });
});

test('session secrets: production fails fast naming the env var; dev fallback still works', async () => {
  const portal = await import('../app/lib/portal-auth.js');
  const team = await import('../app/lib/team-session.js');

  await withEnv({
    NODE_ENV: 'production',
    PORTAL_SESSION_SECRET: undefined,
    ADMIN_SESSION_SECRET: undefined,
  }, async () => {
    assert.throws(
      () => portal.createPortalSessionToken('member', 'member-123', 1),
      /PORTAL_SESSION_SECRET/,
      'missing portal secret in production must fail fast naming PORTAL_SESSION_SECRET'
    );
  });
  await withEnv({
    NODE_ENV: 'production',
    PORTAL_SESSION_SECRET: 'short',
    ADMIN_SESSION_SECRET: undefined,
  }, async () => {
    assert.throws(
      () => portal.createPortalSessionToken('member', 'member-123', 1),
      /PORTAL_SESSION_SECRET/,
      'weak portal secret in production must fail fast'
    );
  });
  await withEnv({
    NODE_ENV: 'production',
    TEAM_SESSION_SECRET: undefined,
    PORTAL_SESSION_SECRET: undefined,
    ADMIN_SESSION_SECRET: undefined,
  }, async () => {
    assert.throws(
      () => team.createTeamSessionToken('team-member-1', 1),
      /TEAM_SESSION_SECRET/,
      'missing team secret in production must fail fast naming TEAM_SESSION_SECRET'
    );
  });

  // Non-production fallback (persisted file / in-memory) keeps working.
  await withEnv({
    NODE_ENV: 'development',
    PORTAL_SESSION_SECRET: undefined,
    ADMIN_SESSION_SECRET: undefined,
  }, async () => {
    const token = portal.createPortalSessionToken('member', 'member-123', 1);
    assert.equal(portal.parsePortalSessionToken(token, 'member')?.subjectId, 'member-123');
  });
  await withEnv({
    NODE_ENV: 'development',
    TEAM_SESSION_SECRET: undefined,
    PORTAL_SESSION_SECRET: undefined,
    ADMIN_SESSION_SECRET: undefined,
  }, async () => {
    const token = team.createTeamSessionToken('team-member-1', 1);
    assert.equal((await team.verifyTeamSessionToken(token))?.memberId, 'team-member-1');
  });
});

test('rate limiter: bounded store, expiry pruning, and hardened client-IP extraction', async () => {
  const { createRateLimiter, getClientIpKey } = await import('../app/lib/rate-limit.js');

  const bounded = createRateLimiter({ windowMs: 60000, maxAttempts: 5, maxTrackedKeys: 16 });
  for (let i = 0; i < 200; i += 1) bounded.consume(`key-${i}`);
  assert.ok(bounded.size() <= 16, `tracked keys must stay bounded, got ${bounded.size()}`);

  const expiring = createRateLimiter({ windowMs: 60, maxAttempts: 5 });
  expiring.consume('k1');
  expiring.consume('k2');
  await new Promise((resolve) => setTimeout(resolve, 100));
  expiring.consume('k3');
  assert.equal(expiring.size(), 1, 'expired entries must be pruned on new inserts');

  const req = (headers) => ({ headers: { get: (n) => headers[String(n).toLowerCase()] ?? null } });
  // Cloud Run style: client-supplied earlier hops are untrusted; last hop wins.
  assert.equal(
    getClientIpKey(req({ 'x-forwarded-for': '198.51.100.1, 203.0.113.9, 198.51.100.7' })),
    '198.51.100.7'
  );
  assert.equal(getClientIpKey(req({ 'x-forwarded-for': '::ffff:203.0.113.9' })), '203.0.113.9');
  assert.equal(getClientIpKey(req({ 'x-forwarded-for': 'not-an-ip', 'x-real-ip': '203.0.113.4' })), '203.0.113.4');
  assert.equal(getClientIpKey(req({})), 'unknown');
});

test('public POST routes: jobs and inquiries reject bursts with 429; all previously unprotected routes wire a limiter', async () => {
  const jobs = await import('../app/api/public/jobs/route.js');
  await withEnv({ NODE_ENV: 'development' }, async () => {
    let lastStatus = null;
    for (let i = 0; i < 31; i += 1) {
      const res = await jobs.POST(fakeRequest({ body: {}, xff: '203.0.113.77' }));
      lastStatus = res.status;
      if (i === 30) assert.ok(res.headers.get('retry-after'), '429 must carry Retry-After');
    }
    assert.equal(lastStatus, 429, '31st job application from same IP must be rate-limited');
  });

  const inquiries = await import('../app/api/inquiries/route.js');
  await withEnv({ NODE_ENV: 'development' }, async () => {
    let lastStatus = null;
    for (let i = 0; i < 31; i += 1) {
      const res = await inquiries.POST(fakeRequest({ urlPath: '/api/inquiries/', body: {}, xff: '203.0.113.88' }));
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429, '31st enquiry from same IP must be rate-limited');
  });

  for (const routePath of [
    'app/api/public/autopay/route.js',
    'app/api/public/events/route.js',
    'app/api/public/internships/route.js',
    'app/api/public/jobs/route.js',
    'app/api/inquiries/route.js',
    'app/api/payments/sandbox/route.js',
  ]) {
    const src = await readFile(routePath, 'utf8');
    assert.ok(src.includes('createRateLimiter'), `${routePath} must create a rate limiter`);
    assert.ok(src.includes('getClientIpKey'), `${routePath} must key limits by client IP`);
    assert.ok(src.includes('429'), `${routePath} must return 429 when limited`);
  }
});

test('silent catches: owned libs contain no empty catch blocks and log unexpected errors', async () => {
  for (const libPath of [
    'app/lib/portal-auth.js',
    'app/lib/team-session.js',
    'app/lib/gallery-store.js',
    'app/lib/finance-store.js',
  ]) {
    const src = await readFile(libPath, 'utf8');
    assert.ok(!/catch\s*\{\s*\}/.test(src), `${libPath} must not contain empty catch {} blocks`);
    assert.ok(!/catch\s*\{[ \t]*\/\/[^\n]*\n\s*\}/.test(src), `${libPath} must not contain comment-only catch blocks`);
    assert.ok(/console\.(warn|error)/.test(src), `${libPath} must log unexpected errors`);
  }
});
