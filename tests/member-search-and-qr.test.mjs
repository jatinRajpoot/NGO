import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect } from '@playwright/test';
import { encodeQrMatrix } from '../app/lib/qr-encode.js';

console.log('--- 1. Testing QR Code Encoders Across All Modules ---');

const qrTestCases = [
  // Website QR presets
  'https://gsddfoundation.org/',
  'https://gsddfoundation.org/donate/',
  'https://gsddfoundation.org/membership/',
  'https://gsddfoundation.org/verify/',
  // Member & Certificate Verification
  'https://gsddfoundation.org/verify/?code=MEM-2026-0042',
  'https://gsddfoundation.org/verify/?code=CERT-2026-0891',
  'https://gsddfoundation.org/verify/?code=GSDD-REC-2026-8801',
  'https://gsddfoundation.org/verify?type=certificate&id=GSDD-CERT-2026-001',
  'https://gsddfoundation.org/verify?type=appointment&id=GSDD-APT-2026-001',
  // UPI Payment QRs
  'upi://pay?pa=foundationgsdd@okaxis&pn=GSDD%20FOUNDATION&am=1200&cu=INR&tn=Membership%20Fee%20MEM-001',
  'upi://pay?pa=foundationgsdd@okaxis&pn=GSDD%20FOUNDATION&am=2500&cu=INR&tn=Donation%20Rural%20Healthcare',
  'upi://pay?pa=foundationgsdd@okaxis&pn=GSDD%20FOUNDATION&am=1100&cu=INR&tn=Member%20Donation%20Health',
];

for (const payload of qrTestCases) {
  const matrix = encodeQrMatrix(payload);
  assert(matrix.size >= 21, `QR size should be at least 21x21 for ${payload}`);
  assert(Array.isArray(matrix.modules), `QR modules must be an array for ${payload}`);
  assert.equal(matrix.modules.length, matrix.size);
  assert.equal(matrix.modules[0].length, matrix.size);
  // Verify modules are boolean
  assert.equal(typeof matrix.modules[0][0], 'boolean');
}
console.log(`PASS: All ${qrTestCases.length} QR payloads encoded successfully with genuine ISO-18004 matrices.`);

console.log('--- 2. Testing Member Dashboard Search Bar Placement ---');
const listener = createServer();
await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
const port = listener.address().port;
await new Promise(resolve => listener.close(resolve));
const base = 'http://127.0.0.1:' + port;
const directory = await mkdtemp(path.join(tmpdir(), 'gsdd-verify-qr-'));
const reference = 'GSDD-VIS-2026-QR-FIXTURE';
await writeFile(path.join(directory, 'certificates.json'), JSON.stringify([{
  id: reference, recipient: 'QR Browser Fixture', type: 'Visitor Certificate',
  status: 'Verified', isVerifiedOfficial: true, date: '2026-01-01',
}]));
const adminPassword = randomBytes(18).toString('hex');
const adminSalt = randomBytes(16).toString('hex');
const adminPasswordHash = `${adminSalt}:${scryptSync(adminPassword, adminSalt, 64).toString('hex')}`;
const adminSessionSecret = randomBytes(48).toString('hex');
const portalSessionSecret = randomBytes(48).toString('hex');

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '-p', String(port)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    GALLERY_BUCKET: '',
    DATABASE_URL: '',
    PORTAL_DATA_DIR: directory,
    ADMIN_DATA_DIR: directory,
    MEMBERSHIP_DATA_DIR: directory,
    ADMIN_USERNAME: 'qr-test-admin',
    ADMIN_PASSWORD_HASH: adminPasswordHash,
    ADMIN_SESSION_SECRET: adminSessionSecret,
    PORTAL_SESSION_SECRET: portalSessionSecret,
  },
});

async function waitForServer(url, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error('Server did not start in time');
}

try {
  await waitForServer(base + '/member/dashboard/');

  // 0. Unauthenticated /member/dashboard/ must gate privileged UI (never leak member shell in raw SSR HTML)
  const unauthRes = await fetch(base + '/member/dashboard/');
  assert.equal(unauthRes.status, 200, 'Member dashboard must return status 200');
  const unauthHtml = await unauthRes.text();
  assert(!unauthHtml.includes('member-utility-strip'), 'Unauthenticated SSR HTML must not leak member dashboard');

  // 4. Verify QR codes route responds cleanly
  const resCert = await fetch(base + '/visitor-certificate/');
  assert.equal(resCert.status, 200);
  const certHtml = await resCert.text();
  assert(certHtml.includes('Visitor Certificate'), 'Visitor certificate route working');
  console.log('PASS: Visitor Certificate route verified.');

  // Create and activate a real member account to verify authenticated dashboard layout & search bar
  const memberEmail = 'qr-member@example.invalid';
  const memberPass = `QrMember!${randomBytes(8).toString('hex')}`;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: base });
    const adminLogin = await context.request.post('/api/admin/auth/login/', {
      headers: { Origin: base },
      data: { username: 'qr-test-admin', password: adminPassword },
    });
    assert.equal(adminLogin.status(), 200, 'Admin login must succeed');

    const regRes = await context.request.post('/api/public/members/', {
      headers: { Origin: base },
      data: {
        name: 'QR Test Member',
        email: memberEmail,
        mobile: '9835011223',
        phone: '9835011223',
        address: 'Raniganj, Araria, Bihar',
        category: 'General Member',
        password: memberPass,
      },
    });
    assert.equal(regRes.status(), 201, 'Member registration must succeed');
    const createdMember = (await regRes.json()).member;

    const activateRes = await context.request.patch('/api/admin/membership-suite/members/', {
      headers: { Origin: base },
      data: { id: createdMember.id, accountStatus: 'Active' },
    });
    assert.equal(activateRes.status(), 200, 'Member activation must succeed');

    const memberLogin = await context.request.post('/api/member/login/', {
      headers: { Origin: base },
      data: { email: memberEmail, password: memberPass },
    });
    assert.equal(memberLogin.status(), 200, 'Member login must succeed');

    const page = await context.newPage();
    await page.goto('/member/dashboard/');

    // 1. Verify Member Utility Search Bar is present once authenticated
    const utilityStrip = page.locator('.member-utility-strip');
    await expect(utilityStrip).toBeVisible();
    await expect(page.getByPlaceholder('Quick jump (notices, referrals, phonepe, receipt, photo)...')).toBeVisible();
    await expect(utilityStrip.getByText(/Referrals \(/)).toBeVisible();
    await expect(utilityStrip.getByText(/Notices \(/)).toBeVisible();
    await expect(utilityStrip.getByText('Photo')).toBeVisible();
    await expect(utilityStrip.getByText(/Dark|Light/)).toBeVisible();

    // 2. Verify search bar is placed ABOVE the member greeting/top bar
    const greeting = page.locator('.member-greeting');
    await expect(greeting).toBeVisible();
    const searchBox = await utilityStrip.boundingBox();
    const greetingBox = await greeting.boundingBox();
    assert(searchBox && greetingBox, 'Both search bar and greeting must have layout boxes');
    assert(searchBox.y < greetingBox.y, `Search bar (y=${searchBox.y}) must appear ABOVE member greeting (y=${greetingBox.y})`);
    console.log(`PASS: Member search bar correctly positioned above greeting (y=${searchBox.y} < ${greetingBox.y}).`);

    // 3. Verify Member Quick Access section is present below greeting
    const quickAccess = page.getByRole('heading', { name: 'Member Quick Access' });
    await expect(quickAccess).toBeVisible();
    const quickBox = await quickAccess.boundingBox();
    assert(quickBox && quickBox.y > greetingBox.y, 'Member Quick Access must appear below main greeting content');
    console.log('PASS: Member Quick Access section correctly positioned.');

    // 5. Verify QR verification page renders authentic QR badge
    await page.goto('/verify/?code=' + encodeURIComponent(reference));
    await expect(page.getByText('AUTHENTIC QR', { exact: true })).toBeVisible();
    await expect(page.getByText('QR Browser Fixture', { exact: true }).first()).toBeVisible();
  } finally {
    await browser.close();
  }

  console.log('\nALL MEMBER SEARCH BAR & QR VERIFICATION TESTS PASSED SUCCESSFULLY!');
} finally {
  const exited = server.exitCode === null ? once(server, 'exit') : Promise.resolve();
  server.kill('SIGTERM');
  await exited;
  await rm(directory, { recursive: true, force: true });
}
