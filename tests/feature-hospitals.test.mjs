import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

async function getFreePort() {
  const srv = net.createServer();
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

async function waitForServer(base, proc) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) throw new Error(`Server exited (${proc.exitCode})`);
    try {
      const res = await fetch(`${base}/api/public/beneficiaries/`);
      if (res.ok) return;
    } catch {
      // Server not ready yet.
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Timed out waiting for Next server.');
}

async function main() {
  const port = await getFreePort();
  const base = `http://127.0.0.1:${port}`;
  const testDataDir = await mkdtemp(path.join(tmpdir(), 'gsdd-hospital-test-'));

  const password = randomBytes(18).toString('hex');
  const salt = randomBytes(16).toString('hex');
  const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  const sessionSecret = randomBytes(48).toString('hex');

  const hasBuild = existsSync(path.join(process.cwd(), '.next', 'BUILD_ID'));
  const nextCmd = hasBuild ? 'start' : 'dev';

  const child = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', nextCmd, '--hostname', '127.0.0.1', '--port', String(port)],
    {
      env: {
        ...process.env,
        NODE_ENV: hasBuild ? 'production' : 'development',
        GALLERY_BUCKET: '',
        DATABASE_URL: '',
        HOSPITAL_DATA_DIR: testDataDir,
        PORTAL_DATA_DIR: testDataDir,
        ADMIN_DATA_DIR: testDataDir,
        ADMIN_USERNAME: 'hosp-test-admin',
        ADMIN_PASSWORD_HASH: passwordHash,
        ADMIN_SESSION_SECRET: sessionSecret,
        NEXT_TELEMETRY_DISABLED: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }
  );

  let logs = '';
  child.stdout.on('data', (d) => { logs = (logs + d).slice(-8000); });
  child.stderr.on('data', (d) => { logs = (logs + d).slice(-8000); });

  let adminCookie = '';
  const req = async (url, { method = 'GET', headers = {}, body, useAdmin = false, origin = base } = {}) =>
    fetch(`${base}${url}`, {
      method,
      headers: {
        ...(origin ? { Origin: origin } : {}),
        ...(useAdmin && adminCookie ? { Cookie: adminCookie } : {}),
        ...headers,
      },
      body,
    });

  try {
    await waitForServer(base, child);

    // 1. Auth boundary: all endpoints require authenticated admin session.
    for (const ep of [
      '/api/admin/hospitals/',
      '/api/admin/hospitals/HSP-2026-000001/',
      '/api/admin/hospitals/servers/',
      '/api/admin/hospitals/users/',
    ]) {
      assert.equal((await fetch(`${base}${ep}`)).status, 401, `Expected 401 on ${ep}`);
    }

    // 2. Admin login
    const loginRes = await req('/api/admin/auth/login/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'hosp-test-admin', password }),
    });
    assert.equal(loginRes.status, 200, `Login failed:\n${logs}`);
    const setCookies = typeof loginRes.headers.getSetCookie === 'function'
      ? loginRes.headers.getSetCookie()
      : [loginRes.headers.get('set-cookie')].filter(Boolean);
    adminCookie = setCookies.map((c) => c.split(';')[0]).join('; ');

    // 3. Cross-origin CSRF rejection on state-changing requests
    const csrfRes = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      origin: 'https://evil.example',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad Origin Hospital' }),
    });
    assert.equal(csrfRes.status, 403);

    // 4. Initial state must be empty (zero dummy data)
    const emptyRes = await (await req('/api/admin/hospitals/', { useAdmin: true })).json();
    assert.equal(emptyRes.ok, true);
    assert.equal(emptyRes.hospitals.length, 0);
    assert.deepEqual(emptyRes.stats.totalHospitals, 0);
    assert.deepEqual(emptyRes.stats.totalServers, 0);
    assert.deepEqual(emptyRes.stats.totalUsers, 0);

    // 5. Validation: missing required fields & invalid email
    const badRes = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Incomplete Hospital' }),
    });
    assert.equal(badRes.status, 400);

    const badEmailRes = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bad Email Hospital',
        address: 'Patna, Bihar',
        contactNumber: '9835000001',
        email: 'not-an-email',
        adminName: 'Dr. Test',
      }),
    });
    assert.equal(badEmailRes.status, 400);

    // 6. Create Hospital #1 with server config containing sensitive pattern (must be redacted!) + associated user
    const leakedMarker = `TESTKEY_${randomBytes(6).toString('hex')}`;
    const createH1 = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sunrise Care Hospital',
        address: 'Station Road, Araria, Bihar',
        contactNumber: '9835012345',
        email: 'admin@sunrisecare.test',
        adminName: 'Dr. Anita Verma',
        status: 'Active',
        serverStatus: 'Active',
        server: {
          serverName: 'Sunrise-HIS-01',
          host: 'his-sunrise.internal',
          port: 443,
          region: 'asia-south1',
          environment: 'Production',
          status: 'Active',
          notes: `Primary node api_key=${leakedMarker} nightly backup 02:00 IST`,
        },
        associatedUsers: [
          { name: 'Dr. Rohit Sen', email: 'rohit@sunrisecare.test', phone: '9431001122', role: 'Doctor', status: 'Active' },
        ],
      }),
    });
    assert.equal(createH1.status, 201);
    const h1Json = await createH1.json();
    assert.equal(h1Json.ok, true);
    assert.equal(h1Json.secretsRedacted, true);
    assert.match(h1Json.hospital.hospitalId, /^HSP-\d{4}-[A-F0-9]+$/);
    assert.ok(!JSON.stringify(h1Json).includes(leakedMarker), 'Sensitive credential value must NEVER be exposed');
    const h1 = h1Json.hospital;

    // 7. Duplicate Hospital ID prevention (409)
    const dupRes = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hospitalId: h1.hospitalId,
        name: 'Duplicate ID Hospital',
        address: 'Purnia, Bihar',
        contactNumber: '9835099999',
        email: 'dup@example.test',
        adminName: 'Dr. Dup',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 8. Create Hospital #2 (Inactive) for search, filters & pagination
    const createH2 = await req('/api/admin/hospitals/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Metro Health Clinic',
        address: 'MG Road, Patna, Bihar',
        contactNumber: '9835067890',
        email: 'admin@metrohealth.test',
        adminName: 'Dr. Vikram Das',
        status: 'Inactive',
        serverStatus: 'Inactive',
        server: {
          serverName: 'Metro-Backup-01',
          host: 'backup-metro.internal',
          region: 'asia-south1',
          environment: 'Backup',
          status: 'Inactive',
        },
      }),
    });
    assert.equal(createH2.status, 201);
    const h2 = (await createH2.json()).hospital;

    // 9. Dynamic stats & pagination
    const page1 = await (await req('/api/admin/hospitals/?page=1&pageSize=1', { useAdmin: true })).json();
    assert.equal(page1.stats.totalHospitals, 2);
    assert.equal(page1.stats.activeHospitals, 1);
    assert.equal(page1.stats.totalServers, 2);
    assert.equal(page1.stats.totalUsers, 1);
    assert.equal(page1.hospitals.length, 1);
    assert.equal(page1.totalPages, 2);

    const byLocation = await (await req('/api/admin/hospitals/?q=Patna', { useAdmin: true })).json();
    assert.equal(byLocation.hospitals.length, 1);
    assert.equal(byLocation.hospitals[0].hospitalId, h2.hospitalId);

    const byId = await (await req(`/api/admin/hospitals/?q=${encodeURIComponent(h1.hospitalId)}`, { useAdmin: true })).json();
    assert.equal(byId.hospitals.length, 1);
    assert.equal(byId.hospitals[0].name, 'Sunrise Care Hospital');

    // 10. Server Search & CRUD + secret redaction check
    const addSrv = await req('/api/admin/hospitals/servers/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hospitalId: h1.hospitalId,
        serverName: 'Sunrise-Analytics-02',
        host: 'analytics.internal',
        port: 8443,
        region: 'asia-south1',
        environment: 'Staging',
        status: 'Active',
      }),
    });
    assert.equal(addSrv.status, 201);
    const srv2 = (await addSrv.json()).server;

    const srvSearch = await (await req('/api/admin/hospitals/servers/?q=Sunrise-HIS', { useAdmin: true })).json();
    assert.equal(srvSearch.servers.length, 1);
    assert.equal(srvSearch.servers[0].hospitalName, 'Sunrise Care Hospital');
    assert.ok(!JSON.stringify(srvSearch).includes(leakedMarker), 'Secret must never appear in server search');

    const srvInactive = await (await req('/api/admin/hospitals/servers/?status=Inactive', { useAdmin: true })).json();
    assert.equal(srvInactive.servers.length, 1);
    assert.equal(srvInactive.servers[0].hospitalId, h2.hospitalId);

    const srvPatch = await req('/api/admin/hospitals/servers/', {
      method: 'PATCH',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: srv2.id, status: 'Inactive' }),
    });
    assert.equal(srvPatch.status, 200);
    assert.equal((await srvPatch.json()).server.status, 'Inactive');

    // 11. User Search & CRUD + duplicate email prevention per hospital
    const addUsr = await req('/api/admin/hospitals/users/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hospitalId: h1.hospitalId,
        name: 'Nurse Priya Kumari',
        email: 'priya@sunrisecare.test',
        phone: '9431098765',
        role: 'Nurse',
        status: 'Active',
      }),
    });
    assert.equal(addUsr.status, 201);
    const usr2 = (await addUsr.json()).user;

    const dupUsr = await req('/api/admin/hospitals/users/', {
      method: 'POST',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hospitalId: h1.hospitalId,
        name: 'Priya Dup',
        email: 'priya@sunrisecare.test',
      }),
    });
    assert.equal(dupUsr.status, 409);

    const usrByPhone = await (await req('/api/admin/hospitals/users/?q=9431098765', { useAdmin: true })).json();
    assert.equal(usrByPhone.users.length, 1);
    assert.equal(usrByPhone.users[0].hospitalName, 'Sunrise Care Hospital');
    assert.equal(usrByPhone.users[0].role, 'Nurse');

    const usrById = await (await req(`/api/admin/hospitals/users/?q=${encodeURIComponent(usr2.userId)}`, { useAdmin: true })).json();
    assert.equal(usrById.users.length, 1);

    const usrPatch = await req('/api/admin/hospitals/users/', {
      method: 'PATCH',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: usr2.id, status: 'Inactive', role: 'Operator' }),
    });
    assert.equal(usrPatch.status, 200);
    assert.equal((await usrPatch.json()).user.role, 'Operator');

    // 12. Hospital Details endpoint (Overview + Servers + Users)
    const detail = await (await req(`/api/admin/hospitals/${encodeURIComponent(h1.hospitalId)}/`, { useAdmin: true })).json();
    assert.equal(detail.ok, true);
    assert.equal(detail.hospital.totalServers, 2);
    assert.equal(detail.hospital.totalUsers, 2);
    assert.equal(detail.hospital.servers.length, 2);
    assert.equal(detail.hospital.users.length, 2);
    assert.ok(!JSON.stringify(detail).includes(leakedMarker));

    // 13. Edit Hospital
    const editRes = await req(`/api/admin/hospitals/${encodeURIComponent(h1.hospitalId)}/`, {
      method: 'PATCH',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sunrise Multispeciality Hospital' }),
    });
    assert.equal(editRes.status, 200);
    assert.equal((await editRes.json()).hospital.name, 'Sunrise Multispeciality Hospital');

    // 14. CSV export works and redacts secrets
    const csvRes = await req('/api/admin/hospitals/?export=csv', { useAdmin: true });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Sunrise Multispeciality Hospital'));
    assert.ok(!csvText.includes(leakedMarker));

    // 15. Cascade delete Hospital #1 removes linked servers and users
    const delH1 = await req(`/api/admin/hospitals/${encodeURIComponent(h1.hospitalId)}/`, {
      method: 'DELETE',
      useAdmin: true,
    });
    assert.equal(delH1.status, 200);
    const delH1Json = await delH1.json();
    assert.equal(delH1Json.deletedServers, 2);
    assert.equal(delH1Json.deletedUsers, 2);

    const delH2 = await req('/api/admin/hospitals/', {
      method: 'DELETE',
      useAdmin: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: h2.id }),
    });
    assert.equal(delH2.status, 200);

    const finalList = await (await req('/api/admin/hospitals/', { useAdmin: true })).json();
    assert.equal(finalList.stats.totalHospitals, 0);
    assert.equal(finalList.stats.totalServers, 0);
    assert.equal(finalList.stats.totalUsers, 0);

    console.log('PASS: feature-hospitals integration tests passed!');
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 500));
    await rm(testDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
