import './helpers/register-source.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';

// Isolated temp data dir: set before any app/lib dynamic import so no store
// touches the repo .data/ directory. Cleaned up in after().
const tempRoot = await mkdtemp(path.join(tmpdir(), 'gsdd-smoke-'));
process.env.NODE_ENV = 'development';
process.env.GALLERY_BUCKET = '';
process.env.PORTAL_DATA_DIR = tempRoot;
process.env.ADMIN_DATA_DIR = tempRoot;
process.env.FINANCE_DATA_DIR = tempRoot;
process.env.POSTS_DATA_DIR = path.join(tempRoot, 'posts');
process.env.PORTAL_SESSION_SECRET = 'smoke-portal-secret-at-least-32-characters';
process.env.TEAM_SESSION_SECRET = 'smoke-team-secret-at-least-32-characters';
delete process.env.GSDD_DEMO_DATA;

after(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

const require = createRequire(import.meta.url);
const { parseSync } = require('next/dist/compiled/babel/core');

test('next.config.mjs: standalone output, security headers, image settings', async () => {
  const { default: nextConfig } = await import('../next.config.mjs');
  assert.equal(nextConfig.output, 'standalone');
  assert.deepEqual(nextConfig.images.formats, ['image/avif', 'image/webp']);
  assert.equal(nextConfig.images.minimumCacheTTL, 2678400);

  const headerRules = await nextConfig.headers();
  const globalRule = headerRules.find((rule) => rule.source === '/:path*');
  assert.ok(globalRule, 'global /:path* header rule must exist');
  const headers = Object.fromEntries(globalRule.headers.map((h) => [h.key, h.value]));
  for (const key of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Strict-Transport-Security',
  ]) assert.ok(headers[key], `missing security header: ${key}`);
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.match(headers['Content-Security-Policy'], /default-src 'self'/);
  assert.match(headers['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.match(headers['Strict-Transport-Security'], /max-age=31536000/);
});

test('posts-store sanitizeRichHtml strips script/handlers/javascript: URLs, keeps safe markup', async () => {
  const { sanitizeRichHtml } = await import('../app/lib/posts-store.js');
  const out = sanitizeRichHtml(
    '<script>alert(1)</script>' +
      '<p onclick="evil()"><strong>Safe text</strong> ' +
      '<a href="javascript:alert(2)">bad</a> ' +
      '<a href="https://example.org/good">good</a></p>' +
      '<img src="https://example.org/x.png" onerror="alert(3)">'
  );
  assert.ok(!out.includes('<script'), 'script tag must be stripped');
  assert.ok(!out.includes('alert'), 'script/handler payloads must be stripped');
  assert.ok(!out.includes('javascript:'), 'javascript: URLs must be stripped');
  assert.ok(!out.includes('onerror') && !out.includes('onclick'), 'event handlers must be stripped');
  assert.ok(out.includes('<p>'), 'safe <p> preserved');
  assert.ok(out.includes('<strong>Safe text</strong>'), 'safe <strong> preserved');
  assert.ok(out.includes('href="https://example.org/good"'), 'safe https link preserved');
  assert.ok(out.includes('target="_blank"') && out.includes('rel="noopener noreferrer"'));
});

test('rate-limit: allows under limit, blocks over limit, resets after window', async () => {
  const { createRateLimiter } = await import('../app/lib/rate-limit.js');
  const limiter = createRateLimiter({ windowMs: 80, maxAttempts: 3 });
  assert.equal(limiter.consume('key-a').allowed, true);
  assert.equal(limiter.consume('key-a').allowed, true);
  assert.equal(limiter.consume('key-a').allowed, true);
  const blocked = limiter.consume('key-a');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(limiter.isBlocked('key-a'), true);
  assert.equal(limiter.consume('key-other').allowed, true, 'other keys unaffected');
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.equal(limiter.isBlocked('key-a'), false, 'window must expire');
  assert.equal(limiter.consume('key-a').allowed, true, 'allowed again after reset');
});

test('portal-auth: token round-trip and tamper rejection', async () => {
  const { createPortalSessionToken, parsePortalSessionToken, verifyPortalSession } =
    await import('../app/lib/portal-auth.js');
  const token = createPortalSessionToken('member', 'member-123', 1);
  assert.equal(token.split('.').length, 7);
  const parsed = parsePortalSessionToken(token, 'member');
  assert.equal(parsed.subjectId, 'member-123');
  assert.equal(parsed.role, 'member');
  assert.equal(parsed.tokenVersion, 1);
  assert.equal((await verifyPortalSession(token, 'member', 1))?.subjectId, 'member-123');
  assert.equal(await verifyPortalSession(token, 'donor'), null, 'wrong role rejected');
  const tamperedSubject = token.replace('member-123', 'member-999');
  assert.equal(parsePortalSessionToken(tamperedSubject, 'member'), null, 'tampered subject rejected');
  const flipped = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
  assert.equal(parsePortalSessionToken(flipped, 'member'), null, 'tampered signature rejected');
});

test('team-session: token round-trip and tamper rejection', async () => {
  const { createTeamSessionToken, verifyTeamSessionToken } = await import('../app/lib/team-session.js');
  const token = createTeamSessionToken('team-member-1', 2);
  const verified = await verifyTeamSessionToken(token);
  assert.equal(verified.memberId, 'team-member-1');
  assert.equal(verified.tokenVersion, 2);
  const tamperedSubject = token.replace('team-member-1', 'team-member-9');
  assert.equal(await verifyTeamSessionToken(tamperedSubject), null, 'tampered subject rejected');
  const flipped = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
  assert.equal(await verifyTeamSessionToken(flipped), null, 'tampered signature rejected');
});

test('finance-store: donation + sandbox session creation/lookup in isolated temp dir', async () => {
  const finance = await import('../app/lib/finance-store.js');
  const created = await finance.createFinanceDonation({
    donorName: 'Smoke Donor',
    email: 'smoke@example.org',
    amount: 500,
    purpose: 'Education',
    method: 'UPI',
    source: 'visitor',
  });
  assert.equal(created.ok, true);
  assert.equal(created.status, 201);
  assert.match(created.donation.id, /^don-/);
  assert.equal(created.donation.amount, 500);
  assert.equal(created.donation.donorName, 'Smoke Donor');
  assert.equal(created.donation.status, 'Verified');
  assert.ok(created.donation.receiptNo, 'verified donation gets a receipt number');

  const listed = await finance.listFinanceDonations({ search: 'Smoke Donor' });
  assert.ok(listed.some((d) => d.id === created.donation.id), 'created donation is lookup-able');

  const invalid = await finance.createFinanceDonation({ donorName: '', amount: 0 });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.status, 400);

  const session = await finance.createGatewaySession({
    gateway: 'phonepe',
    mode: 'netbanking',
    donorName: 'Smoke Donor',
    amount: 100,
  });
  assert.equal(session.ok, true);
  assert.match(session.session.sessionId, /^GWSESS-/);
  assert.equal(session.session.amount, 100);

  const verified = await finance.verifyGatewaySession({
    sessionId: session.session.sessionId,
    username: 'test',
    password: 'test',
  });
  assert.equal(verified.ok, true);
  assert.equal(verified.isSandbox, true);
  assert.equal(verified.donation.status, 'Simulated');
  assert.equal(verified.donation.receiptNo, null, 'sandbox simulation never issues a receipt');

  const again = await finance.verifyGatewaySession({
    sessionId: session.session.sessionId,
    username: 'test',
    password: 'test',
  });
  assert.equal(again.ok, false);
  assert.equal(again.status, 409, 'double verification rejected');
});

test('health route responds cleanly and key route exports exist', async () => {
  const health = await import('../app/api/health/route.js');
  assert.equal(typeof health.GET, 'function');
  const res = health.GET();
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control') || '', /no-store/);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, 'healthy');
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));

  for (const routePath of [
    '../app/api/posts/route.js',
    '../app/api/news/route.js',
    '../app/api/public/campaigns/route.js',
    '../app/api/public/donations/route.js',
    '../app/api/payments/sandbox/route.js',
  ]) {
    const route = await import(routePath);
    assert.ok(
      typeof route.GET === 'function' || typeof route.POST === 'function',
      `${routePath} must export a route handler`
    );
  }
});

test('PublicPostsFeed and key pages parse cleanly', async () => {
  for (const filename of [
    'app/components/PublicPostsFeed.jsx',
    'app/page.jsx',
    'app/donate/page.jsx',
    'app/news/page.jsx',
    'app/activity-post/page.jsx',
  ]) {
    const source = await readFile(filename, 'utf8');
    parseSync(source, {
      filename,
      sourceType: 'unambiguous',
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
  }
});
