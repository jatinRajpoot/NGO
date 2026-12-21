import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { defaultTeamMembers } from '../app/team/team-data.js';

console.log('--- Testing Team Member Data & Schema ---');
assert(Array.isArray(defaultTeamMembers), 'defaultTeamMembers must be an array');
assert(defaultTeamMembers.length >= 2, 'Must have at least 2 demo team members');

for (const tm of defaultTeamMembers) {
  assert(tm.id, 'Team member must have ID');
  assert(tm.name, 'Team member must have name');
  assert(tm.email, 'Team member must have email');
  assert(tm.phone, 'Team member must have phone');
  assert(tm.role, 'Team member must have role');
  assert(tm.designation, 'Team member must have designation');
  assert(tm.department, 'Team member must have department');
  assert(tm.bio, 'Team member must have bio');
  assert(Array.isArray(tm.responsibilities), 'Team member must have responsibilities array');
  assert(Array.isArray(tm.notifications), 'Team member must have notifications array');
  assert(Array.isArray(tm.certificates), 'Team member must have certificates array');
}
console.log('PASS: Team member schema & demo profiles verified successfully.');

console.log('--- Testing Team Member HTTP Endpoints ---');
const port = 3014;
const server = spawn('node', ['./node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
  stdio: 'inherit',
  env: { ...process.env, PORT: String(port) },
});

async function waitForServer(url, timeout = 35000) {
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
  await waitForServer(`http://localhost:${port}/team/login`);

  // 1. Team Login Route
  const resLogin = await fetch(`http://localhost:${port}/team/login`);
  assert.equal(resLogin.status, 200, 'Team login should return 200');
  const textLogin = await resLogin.text();
  assert(textLogin.includes('Team Member Login'), 'Login page should render title');
  assert(!textLogin.includes('Preview Team Portal'), 'Team login must not expose unauthenticated preview bypass');
  console.log('PASS: /team/login route verified.');

  // 2. Team Portal Dashboard Route (unauthenticated must gate privileged UI)
  const resPortal = await fetch(`http://localhost:${port}/team/portal`);
  assert.equal(resPortal.status, 200, 'Team portal should return 200');
  const textPortal = await resPortal.text();
  assert(!textPortal.includes('Update Profile &amp; Photo') && !textPortal.includes('Update Profile & Photo'), 'Unauthenticated team portal must not expose profile edit controls');
  console.log('PASS: /team/portal route gates unauthenticated visitors cleanly.');

  // 3. Certificate Recipient & Verification Route
  const resVerify = await fetch(`http://localhost:${port}/verify`);
  assert.equal(resVerify.status, 200, 'Verify route should return 200');
  const textVerify = await resVerify.text();
  assert(textVerify.includes('View &amp; Print Certificate') || textVerify.includes('View & Print Certificate'), 'Verify page should render View & Print Certificate tab');
  assert(textVerify.includes('Receive Certificate (Email)'), 'Verify page should render Receive Certificate tab');
  assert(textVerify.includes('Certificate ID Search &amp; Details') || textVerify.includes('Certificate ID Search & Details'), 'Verify page should render Search tab');
  assert(textVerify.includes('QR Code Scanner &amp; Authenticity') || textVerify.includes('QR Code Scanner & Authenticity'), 'Verify page should render QR Scanner tab');
  assert(textVerify.includes('Search for an issued certificate ID'), 'Verify page must ask for a real certificate ID');
  assert(!textVerify.includes('Verified Certificate: GSDD-ACH-2026-081'), 'Sample certificates must not appear pre-verified');
  assert(textVerify.includes('GSDD Foundation'), 'Verify page should retain the foundation identity');
  console.log('PASS: /verify Certificate Recipient & Verification portal verified (QR Scan, Authenticity Original vs Fake, ID Search, Details).');

  console.log('ALL TEAM MEMBER & CERTIFICATE RECIPIENT PORTAL TESTS PASSED!');
} finally {
  server.kill('SIGTERM');
}
