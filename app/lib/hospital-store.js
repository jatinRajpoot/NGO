import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { createJsonStore, toCsv } from './json-store.js';

// Server-only durable store for Hospital Management & Directory.
// Follows app/lib/support-store.js conventions: Neon PostgreSQL JSONB via
// createJsonStore with GCS/local atomic-file fallback, randomUUID IDs,
// optimistic CAS locking, strict input validation, and secret redaction.
// Zero dummy seed records: collections always start empty.

export const HOSPITAL_STATUSES = ['Active', 'Inactive'];
export const SERVER_STATUSES = ['Active', 'Inactive'];
export const USER_STATUSES = ['Active', 'Inactive'];
export const HOSPITAL_USER_ROLES = ['Hospital Admin', 'Doctor', 'Nurse', 'Staff', 'Operator', 'Viewer'];
export const SERVER_ENVIRONMENTS = ['Production', 'Staging', 'Development', 'Backup'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HOSPITAL_ID_RE = /^[A-Z0-9][A-Z0-9-]{2,39}$/;

// Keys that must NEVER be accepted into plain fields or exposed in API responses.
const SENSITIVE_FIELD_NAMES = new Set([
  'password',
  'passwd',
  'pwd',
  'secret',
  'clientsecret',
  'apikey',
  'api_key',
  'token',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'privatekey',
  'private_key',
  'connectionstring',
  'connection_string',
  'credentials',
  'sshkey',
  'ssh_key',
  'authheader',
]);

// Redact accidental credential-like patterns inside free-text config notes.
const SECRET_VALUE_PATTERNS = [
  /(password|passwd|pwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|private[_-]?key|token|authorization)\s*[:=]\s*([^\s,;]+)/gi,
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g,
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\b(postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/@]+:[^@\s]+@/gi,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

let cachedBucket = null;
const collectionStore = createJsonStore({
  prefix: 'hospitals',
  getBucket: getGcsBucket,
  getDirectory: getDataDir,
});

function getDataDir() {
  const candidates = [
    process.env.HOSPITAL_DATA_DIR,
    process.env.HEALTHCARE_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'hospitals'),
    path.join(tmpdir(), 'gsdd-hospitals-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('hospitals') ? dir : path.join(dir, 'hospitals');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch {
      // Directory unavailable; continue to next candidate path.
    }
  }
  const fallback = path.join(tmpdir(), 'gsdd-hospitals-data');
  if (!existsSync(fallback)) mkdirSync(fallback, { recursive: true });
  return fallback;
}

function getGcsBucket() {
  const bucketName = process.env.GALLERY_BUCKET;
  if (typeof bucketName !== 'string' || bucketName.trim().length === 0) return null;
  try {
    if (!cachedBucket) cachedBucket = new Storage();
    return cachedBucket.bucket(bucketName.trim());
  } catch {
    // GCS unavailable; Neon or local storage fallback applies.
    return null;
  }
}

const readCol = (name) => collectionStore.read(name, () => []);
const writeCol = (name, rows) => collectionStore.write(name, rows);
const withLock = (name, op) => collectionStore.run(name, op);

export { toCsv };

function cleanStr(value, max = 200) {
  return String(value ?? '').trim().slice(0, max);
}

function cleanEmail(value) {
  return cleanStr(value, 160).toLowerCase();
}

function cleanPhone(value) {
  return cleanStr(value, 32);
}

function cleanStatus(value, allowed = HOSPITAL_STATUSES, fallback = 'Active') {
  const raw = cleanStr(value, 24).toLowerCase();
  const match = allowed.find((item) => item.toLowerCase() === raw);
  return match || fallback;
}

function cleanRole(value) {
  const raw = cleanStr(value, 40).toLowerCase();
  const match = HOSPITAL_USER_ROLES.find((item) => item.toLowerCase() === raw);
  return match || 'Staff';
}

function cleanEnvironment(value) {
  const raw = cleanStr(value, 40).toLowerCase();
  const match = SERVER_ENVIRONMENTS.find((item) => item.toLowerCase() === raw);
  return match || 'Production';
}

function cleanPort(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 65535) return null;
  return n;
}

function hasSensitiveKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (SENSITIVE_FIELD_NAMES.has(normalized) && String(obj[key] ?? '').trim() !== '') {
      return true;
    }
  }
  return false;
}

function redactSecrets(text) {
  let out = String(text ?? '');
  let redacted = false;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    pattern.lastIndex = 0;
    const next = out.replace(pattern, (match, keyOrScheme) => {
      redacted = true;
      if (/^-----BEGIN/i.test(match)) return '[REDACTED_PRIVATE_KEY]';
      if (/^(postgres|mysql|mongodb|redis)/i.test(match)) return `${keyOrScheme}://[REDACTED]@`;
      if (/^(gh[pousr]_|sk-)/i.test(match)) return '[REDACTED_TOKEN]';
      return `${keyOrScheme}: [REDACTED]`;
    });
    out = next;
  }
  return { text: out.trim().slice(0, 1000), redacted };
}

function generatePublicId(prefix) {
  const year = new Date().getFullYear();
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function uniqueGeneratedId(prefix, existingSet) {
  for (let i = 0; i < 16; i += 1) {
    const candidate = generatePublicId(prefix);
    if (!existingSet.has(candidate)) return candidate;
  }
  return `${prefix}-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

function parsePagination(page, pageSize, defaultSize = 10, maxSize = 100) {
  const p = Math.max(1, Math.floor(Number(page) || 1));
  const size = Math.min(maxSize, Math.max(1, Math.floor(Number(pageSize) || defaultSize)));
  return { page: p, pageSize: size };
}

function paginate(items, page, pageSize) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

// Strict allow-list projections: sensitive server credentials are NEVER returned.
function sanitizeServer(srv, hospitalMap = null) {
  if (!srv) return null;
  const hospital = hospitalMap ? hospitalMap.get(srv.hospitalId) : null;
  return {
    id: srv.id,
    serverId: srv.serverId,
    hospitalId: srv.hospitalId,
    hospitalName: hospital?.name || srv.hospitalName || '',
    hospitalStatus: hospital?.status || '',
    serverName: srv.serverName,
    host: srv.host || '',
    port: srv.port ?? null,
    region: srv.region || '',
    environment: srv.environment || 'Production',
    notes: redactSecrets(srv.notes || '').text,
    hasCredentials: Boolean(srv.hasCredentials),
    status: srv.status === 'Inactive' ? 'Inactive' : 'Active',
    createdAt: srv.createdAt,
    updatedAt: srv.updatedAt,
  };
}

function sanitizeUser(usr, hospitalMap = null) {
  if (!usr) return null;
  const hospital = hospitalMap ? hospitalMap.get(usr.hospitalId) : null;
  return {
    id: usr.id,
    userId: usr.userId,
    hospitalId: usr.hospitalId,
    hospitalName: hospital?.name || usr.hospitalName || '',
    hospitalStatus: hospital?.status || '',
    name: usr.name,
    email: usr.email || '',
    phone: usr.phone || '',
    role: usr.role || 'Staff',
    status: usr.status === 'Inactive' ? 'Inactive' : 'Active',
    createdAt: usr.createdAt,
    updatedAt: usr.updatedAt,
  };
}

function buildHospitalMaps(hospitals, servers, users) {
  const hospitalMap = new Map(hospitals.map((h) => [h.hospitalId, h]));
  const serversByHospital = new Map();
  const usersByHospital = new Map();

  for (const s of servers) {
    if (!serversByHospital.has(s.hospitalId)) serversByHospital.set(s.hospitalId, []);
    serversByHospital.get(s.hospitalId).push(s);
  }
  for (const u of users) {
    if (!usersByHospital.has(u.hospitalId)) usersByHospital.set(u.hospitalId, []);
    usersByHospital.get(u.hospitalId).push(u);
  }
  return { hospitalMap, serversByHospital, usersByHospital };
}

function computeStats(hospitals, servers, users) {
  const activeHospitals = hospitals.filter((h) => h.status === 'Active').length;
  const activeServers = servers.filter((s) => s.status === 'Active').length;
  const activeUsers = users.filter((u) => u.status === 'Active').length;
  return {
    totalHospitals: hospitals.length,
    activeHospitals,
    inactiveHospitals: hospitals.length - activeHospitals,
    totalServers: servers.length,
    activeServers,
    inactiveServers: servers.length - activeServers,
    totalUsers: users.length,
    activeUsers,
    inactiveUsers: users.length - activeUsers,
  };
}

function enrichHospital(hospital, serversByHospital, usersByHospital) {
  const hServers = (serversByHospital.get(hospital.hospitalId) || [])
    .map((s) => sanitizeServer(s))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const hUsers = (usersByHospital.get(hospital.hospitalId) || [])
    .map((u) => sanitizeUser(u))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const activeServers = hServers.filter((s) => s.status === 'Active').length;
  const primaryServer = hServers[0] || null;
  const derivedServerStatus = hServers.length > 0
    ? (activeServers > 0 ? 'Active' : 'Inactive')
    : (hospital.serverStatus === 'Active' ? 'Active' : 'Inactive');

  return {
    id: hospital.id,
    hospitalId: hospital.hospitalId,
    name: hospital.name,
    address: hospital.address || '',
    contactNumber: hospital.contactNumber || '',
    email: hospital.email || '',
    adminName: hospital.adminName || '',
    serverStatus: derivedServerStatus,
    status: hospital.status === 'Inactive' ? 'Inactive' : 'Active',
    totalServers: hServers.length,
    activeServers,
    totalUsers: hUsers.length,
    primaryServer,
    createdAt: hospital.createdAt,
    updatedAt: hospital.updatedAt,
  };
}

function matchHospital(h, idOrCode) {
  const needle = cleanStr(idOrCode, 80);
  if (!needle) return false;
  return h.id === needle || h.hospitalId.toUpperCase() === needle.toUpperCase();
}

function parseUsersInput(rawUsers) {
  if (!Array.isArray(rawUsers)) return [];
  const parsed = [];
  for (const entry of rawUsers.slice(0, 50)) {
    if (!entry || typeof entry !== 'object') continue;
    const name = cleanStr(entry.name, 140);
    const email = cleanEmail(entry.email);
    const phone = cleanPhone(entry.phone);
    if (!name) continue;
    parsed.push({
      name,
      email,
      phone,
      role: cleanRole(entry.role),
      status: cleanStatus(entry.status, USER_STATUSES, 'Active'),
    });
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// Public API: Stats & Directory
// ---------------------------------------------------------------------------

export async function getHospitalStats() {
  const [hospitals, servers, users] = await Promise.all([
    readCol('hospitals'),
    readCol('servers'),
    readCol('users'),
  ]);
  return computeStats(hospitals, servers, users);
}

export async function listHospitals({
  q = '',
  status = 'all',
  serverStatus = 'all',
  page = 1,
  pageSize = 10,
} = {}) {
  const [hospitals, servers, users] = await Promise.all([
    readCol('hospitals'),
    readCol('servers'),
    readCol('users'),
  ]);
  const { serversByHospital, usersByHospital } = buildHospitalMaps(hospitals, servers, users);
  const query = cleanStr(q, 160).toLowerCase();
  const statusFilter = cleanStr(status, 24).toLowerCase();
  const srvStatusFilter = cleanStr(serverStatus, 24).toLowerCase();

  const filtered = hospitals
    .map((h) => enrichHospital(h, serversByHospital, usersByHospital))
    .filter((h) => {
      if (statusFilter && statusFilter !== 'all' && h.status.toLowerCase() !== statusFilter) return false;
      if (srvStatusFilter && srvStatusFilter !== 'all' && h.serverStatus.toLowerCase() !== srvStatusFilter) return false;
      if (query) {
        const hay = `${h.name} ${h.hospitalId} ${h.address} ${h.adminName} ${h.email} ${h.contactNumber}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  const { page: p, pageSize: size } = parsePagination(page, pageSize);
  const paged = paginate(filtered, p, size);
  return {
    ...paged,
    hospitals: paged.items,
    stats: computeStats(hospitals, servers, users),
  };
}

export async function getHospitalDetails(idOrCode) {
  const [hospitals, servers, users] = await Promise.all([
    readCol('hospitals'),
    readCol('servers'),
    readCol('users'),
  ]);
  const hospital = hospitals.find((h) => matchHospital(h, idOrCode));
  if (!hospital) return { ok: false, status: 404, error: 'Hospital not found.' };
  const { serversByHospital, usersByHospital } = buildHospitalMaps(hospitals, servers, users);
  const summary = enrichHospital(hospital, serversByHospital, usersByHospital);
  const linkedServers = (serversByHospital.get(hospital.hospitalId) || [])
    .map((s) => sanitizeServer(s))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const linkedUsers = (usersByHospital.get(hospital.hospitalId) || [])
    .map((u) => sanitizeUser(u))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  return {
    ok: true,
    status: 200,
    hospital: {
      ...summary,
      servers: linkedServers,
      users: linkedUsers,
    },
  };
}

// ---------------------------------------------------------------------------
// Hospital CRUD
// ---------------------------------------------------------------------------

export async function createHospital(payload = {}) {
  const name = cleanStr(payload.name, 160);
  const address = cleanStr(payload.address, 400);
  const contactNumber = cleanPhone(payload.contactNumber);
  const email = cleanEmail(payload.email);
  const adminName = cleanStr(payload.adminName, 140);
  const requestedHospitalId = cleanStr(payload.hospitalId, 40).toUpperCase();

  if (!name || !address || !contactNumber || !email || !adminName) {
    return {
      ok: false,
      status: 400,
      error: 'Hospital name, address, contact number, email address, and admin name are required.',
    };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, status: 400, error: 'Please provide a valid email address.' };
  }
  if (requestedHospitalId && !HOSPITAL_ID_RE.test(requestedHospitalId)) {
    return { ok: false, status: 400, error: 'Hospital ID must be 3-40 uppercase letters, numbers, or hyphens.' };
  }

  const serverInput = payload.server && typeof payload.server === 'object' ? payload.server : null;
  const serverDetailsText = typeof payload.serverDetails === 'string' ? payload.serverDetails : '';
  const serverName = cleanStr(serverInput?.serverName ?? payload.serverName, 140);
  const serverHost = cleanStr(serverInput?.host ?? payload.serverHost, 200);
  const serverPort = cleanPort(serverInput?.port ?? payload.serverPort);
  const serverRegion = cleanStr(serverInput?.region ?? payload.serverRegion, 80);
  const serverEnvironment = cleanEnvironment(serverInput?.environment ?? payload.serverEnvironment);
  const rawServerNotes = cleanStr(serverInput?.notes ?? serverDetailsText, 1000);
  const { text: cleanNotes, redacted: notesRedacted } = redactSecrets(rawServerNotes);
  const serverHadSensitiveField = hasSensitiveKey(serverInput) || hasSensitiveKey(payload);
  const serverStatus = cleanStatus(serverInput?.status ?? payload.serverStatus, SERVER_STATUSES, 'Active');
  const hospitalStatus = cleanStatus(payload.status, HOSPITAL_STATUSES, 'Active');
  const usersToCreate = parseUsersInput(payload.associatedUsers ?? payload.users);

  for (const u of usersToCreate) {
    if (u.email && !EMAIL_RE.test(u.email)) {
      return { ok: false, status: 400, error: `Invalid email address for associated user "${u.name}".` };
    }
  }

  return withLock('hospitals', async () => {
    const hospitals = await readCol('hospitals');
    const existingIds = new Set(hospitals.map((h) => h.hospitalId.toUpperCase()));
    const hospitalId = requestedHospitalId || uniqueGeneratedId('HSP', existingIds);

    if (existingIds.has(hospitalId)) {
      return { ok: false, status: 409, error: `Hospital ID "${hospitalId}" already exists.` };
    }

    const now = new Date().toISOString();
    const record = {
      id: `hosp-${randomUUID().slice(0, 8)}`,
      hospitalId,
      name,
      address,
      contactNumber,
      email,
      adminName,
      serverStatus,
      status: hospitalStatus,
      createdAt: now,
      updatedAt: now,
    };

    hospitals.unshift(record);
    await writeCol('hospitals', hospitals);

    // Create linked primary server when details are supplied (or default server metadata if status/config provided).
    let createdServer = null;
    if (serverName || serverHost || cleanNotes || serverRegion || serverInput) {
      createdServer = await withLock('servers', async () => {
        const servers = await readCol('servers');
        const srvIds = new Set(servers.map((s) => s.serverId.toUpperCase()));
        const serverRecord = {
          id: `srv-${randomUUID().slice(0, 8)}`,
          serverId: uniqueGeneratedId('SRV', srvIds),
          hospitalId: record.hospitalId,
          serverName: serverName || `${name} Primary Server`,
          host: serverHost,
          port: serverPort,
          region: serverRegion,
          environment: serverEnvironment,
          notes: cleanNotes,
          hasCredentials: Boolean(notesRedacted || serverHadSensitiveField),
          status: serverStatus,
          createdAt: now,
          updatedAt: now,
        };
        servers.unshift(serverRecord);
        await writeCol('servers', servers);
        return serverRecord;
      });
    }

    // Create linked associated users inside users collection.
    let createdUsers = [];
    if (usersToCreate.length > 0) {
      createdUsers = await withLock('users', async () => {
        const users = await readCol('users');
        const userIds = new Set(users.map((u) => u.userId.toUpperCase()));
        const added = [];
        for (const u of usersToCreate) {
          const userId = uniqueGeneratedId('HUSR', userIds);
          userIds.add(userId);
          const userRecord = {
            id: `husr-${randomUUID().slice(0, 8)}`,
            userId,
            hospitalId: record.hospitalId,
            name: u.name,
            email: u.email,
            phone: u.phone,
            role: u.role,
            status: u.status,
            createdAt: now,
            updatedAt: now,
          };
          users.unshift(userRecord);
          added.push(userRecord);
        }
        await writeCol('users', users);
        return added;
      });
    }

    return {
      ok: true,
      status: 201,
      secretsRedacted: Boolean(notesRedacted || serverHadSensitiveField),
      hospital: {
        ...record,
        totalServers: createdServer ? 1 : 0,
        activeServers: createdServer?.status === 'Active' ? 1 : 0,
        totalUsers: createdUsers.length,
        primaryServer: createdServer ? sanitizeServer(createdServer) : null,
        servers: createdServer ? [sanitizeServer(createdServer)] : [],
        users: createdUsers.map((u) => sanitizeUser(u)),
      },
    };
  });
}

export async function updateHospital(idOrCode, patch = {}) {
  return withLock('hospitals', async () => {
    const hospitals = await readCol('hospitals');
    const idx = hospitals.findIndex((h) => matchHospital(h, idOrCode));
    if (idx === -1) return { ok: false, status: 404, error: 'Hospital not found.' };

    const cur = hospitals[idx];
    const nextEmail = patch.email !== undefined ? cleanEmail(patch.email) : cur.email;
    if (!nextEmail || !EMAIL_RE.test(nextEmail)) {
      return { ok: false, status: 400, error: 'Please provide a valid email address.' };
    }

    const nextName = patch.name !== undefined ? cleanStr(patch.name, 160) : cur.name;
    const nextAddress = patch.address !== undefined ? cleanStr(patch.address, 400) : cur.address;
    const nextContact = patch.contactNumber !== undefined ? cleanPhone(patch.contactNumber) : cur.contactNumber;
    const nextAdmin = patch.adminName !== undefined ? cleanStr(patch.adminName, 140) : cur.adminName;
    if (!nextName || !nextAddress || !nextContact || !nextAdmin) {
      return {
        ok: false,
        status: 400,
        error: 'Hospital name, address, contact number, email address, and admin name are required.',
      };
    }

    const nextStatus = patch.status !== undefined
      ? cleanStatus(patch.status, HOSPITAL_STATUSES, cur.status)
      : cur.status;
    const nextServerStatus = patch.serverStatus !== undefined
      ? cleanStatus(patch.serverStatus, SERVER_STATUSES, cur.serverStatus)
      : cur.serverStatus;
    const now = new Date().toISOString();

    hospitals[idx] = {
      ...cur,
      name: nextName,
      address: nextAddress,
      contactNumber: nextContact,
      email: nextEmail,
      adminName: nextAdmin,
      serverStatus: nextServerStatus,
      status: nextStatus,
      updatedAt: now,
    };
    await writeCol('hospitals', hospitals);

    let secretsRedacted = false;
    // Update primary server metadata when provided inside hospital edit form.
    if (patch.server && typeof patch.server === 'object') {
      const serverPatch = patch.server;
      await withLock('servers', async () => {
        const servers = await readCol('servers');
        const sIdx = servers.findIndex((s) =>
          (serverPatch.id && s.id === serverPatch.id && s.hospitalId === cur.hospitalId)
          || s.hospitalId === cur.hospitalId
        );
        const rawNotes = serverPatch.notes !== undefined ? cleanStr(serverPatch.notes, 1000) : undefined;
        const redactedResult = rawNotes !== undefined ? redactSecrets(rawNotes) : null;
        if (redactedResult?.redacted || hasSensitiveKey(serverPatch)) secretsRedacted = true;

        if (sIdx !== -1) {
          const sCur = servers[sIdx];
          servers[sIdx] = {
            ...sCur,
            serverName: serverPatch.serverName !== undefined ? cleanStr(serverPatch.serverName, 140) || sCur.serverName : sCur.serverName,
            host: serverPatch.host !== undefined ? cleanStr(serverPatch.host, 200) : sCur.host,
            port: serverPatch.port !== undefined ? cleanPort(serverPatch.port) : sCur.port,
            region: serverPatch.region !== undefined ? cleanStr(serverPatch.region, 80) : sCur.region,
            environment: serverPatch.environment !== undefined ? cleanEnvironment(serverPatch.environment) : sCur.environment,
            notes: redactedResult ? redactedResult.text : sCur.notes,
            hasCredentials: Boolean(sCur.hasCredentials || redactedResult?.redacted || hasSensitiveKey(serverPatch)),
            status: serverPatch.status !== undefined ? cleanStatus(serverPatch.status, SERVER_STATUSES, sCur.status) : nextServerStatus,
            updatedAt: now,
          };
          await writeCol('servers', servers);
        } else if (serverPatch.serverName || serverPatch.host || (redactedResult && redactedResult.text) || serverPatch.region) {
          const srvIds = new Set(servers.map((s) => s.serverId.toUpperCase()));
          servers.unshift({
            id: `srv-${randomUUID().slice(0, 8)}`,
            serverId: uniqueGeneratedId('SRV', srvIds),
            hospitalId: cur.hospitalId,
            serverName: cleanStr(serverPatch.serverName, 140) || `${nextName} Primary Server`,
            host: cleanStr(serverPatch.host, 200),
            port: cleanPort(serverPatch.port),
            region: cleanStr(serverPatch.region, 80),
            environment: cleanEnvironment(serverPatch.environment),
            notes: redactedResult ? redactedResult.text : '',
            hasCredentials: Boolean(redactedResult?.redacted || hasSensitiveKey(serverPatch)),
            status: serverPatch.status !== undefined ? cleanStatus(serverPatch.status, SERVER_STATUSES, nextServerStatus) : nextServerStatus,
            createdAt: now,
            updatedAt: now,
          });
          await writeCol('servers', servers);
        }
      });
    }

    const [servers, users] = await Promise.all([readCol('servers'), readCol('users')]);
    const { serversByHospital, usersByHospital } = buildHospitalMaps(hospitals, servers, users);
    return {
      ok: true,
      status: 200,
      secretsRedacted,
      hospital: enrichHospital(hospitals[idx], serversByHospital, usersByHospital),
    };
  });
}

export async function deleteHospital(idOrCode) {
  return withLock('hospitals', async () => {
    const hospitals = await readCol('hospitals');
    const target = hospitals.find((h) => matchHospital(h, idOrCode));
    if (!target) return { ok: false, status: 404, error: 'Hospital not found.' };

    const remainingHospitals = hospitals.filter((h) => h.id !== target.id);
    await writeCol('hospitals', remainingHospitals);

    const deletedServers = await withLock('servers', async () => {
      const servers = await readCol('servers');
      const kept = servers.filter((s) => s.hospitalId !== target.hospitalId);
      if (kept.length !== servers.length) await writeCol('servers', kept);
      return servers.length - kept.length;
    });

    const deletedUsers = await withLock('users', async () => {
      const users = await readCol('users');
      const kept = users.filter((u) => u.hospitalId !== target.hospitalId);
      if (kept.length !== users.length) await writeCol('users', kept);
      return users.length - kept.length;
    });

    return {
      ok: true,
      status: 200,
      deletedCount: 1,
      deletedServers,
      deletedUsers,
    };
  });
}

// ---------------------------------------------------------------------------
// Servers CRUD & Search
// ---------------------------------------------------------------------------

export async function searchServers({
  q = '',
  status = 'all',
  hospitalId = '',
  page = 1,
  pageSize = 10,
} = {}) {
  const [hospitals, servers] = await Promise.all([readCol('hospitals'), readCol('servers')]);
  const hospitalMap = new Map(hospitals.map((h) => [h.hospitalId, h]));
  const query = cleanStr(q, 160).toLowerCase();
  const statusFilter = cleanStr(status, 24).toLowerCase();
  const hospFilter = cleanStr(hospitalId, 40).toUpperCase();

  const filtered = servers
    .map((s) => sanitizeServer(s, hospitalMap))
    .filter((s) => {
      if (hospFilter && s.hospitalId.toUpperCase() !== hospFilter) return false;
      if (statusFilter && statusFilter !== 'all' && s.status.toLowerCase() !== statusFilter) return false;
      if (query) {
        const hay = `${s.serverName} ${s.serverId} ${s.host} ${s.region} ${s.environment} ${s.hospitalId} ${s.hospitalName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  const { page: p, pageSize: size } = parsePagination(page, pageSize);
  const paged = paginate(filtered, p, size);
  return { ...paged, servers: paged.items };
}

export async function createServer(payload = {}) {
  const hospitalIdInput = cleanStr(payload.hospitalId, 40).toUpperCase();
  const serverName = cleanStr(payload.serverName, 140);
  if (!hospitalIdInput || !serverName) {
    return { ok: false, status: 400, error: 'Hospital ID and server name are required.' };
  }

  const hospitals = await readCol('hospitals');
  const hospital = hospitals.find((h) => matchHospital(h, hospitalIdInput));
  if (!hospital) {
    return { ok: false, status: 404, error: 'Associated hospital not found.' };
  }

  const requestedServerId = cleanStr(payload.serverId, 40).toUpperCase();
  const { text: notes, redacted } = redactSecrets(cleanStr(payload.notes, 1000));
  const hadSensitive = redacted || hasSensitiveKey(payload);
  const now = new Date().toISOString();

  return withLock('servers', async () => {
    const servers = await readCol('servers');
    const existingIds = new Set(servers.map((s) => s.serverId.toUpperCase()));
    const serverId = requestedServerId || uniqueGeneratedId('SRV', existingIds);
    if (existingIds.has(serverId)) {
      return { ok: false, status: 409, error: `Server ID "${serverId}" already exists.` };
    }

    const record = {
      id: `srv-${randomUUID().slice(0, 8)}`,
      serverId,
      hospitalId: hospital.hospitalId,
      serverName,
      host: cleanStr(payload.host, 200),
      port: cleanPort(payload.port),
      region: cleanStr(payload.region, 80),
      environment: cleanEnvironment(payload.environment),
      notes,
      hasCredentials: Boolean(hadSensitive),
      status: cleanStatus(payload.status, SERVER_STATUSES, 'Active'),
      createdAt: now,
      updatedAt: now,
    };
    servers.unshift(record);
    await writeCol('servers', servers);
    const hospitalMap = new Map([[hospital.hospitalId, hospital]]);
    return { ok: true, status: 201, secretsRedacted: Boolean(hadSensitive), server: sanitizeServer(record, hospitalMap) };
  });
}

export async function updateServer(id, patch = {}) {
  return withLock('servers', async () => {
    const servers = await readCol('servers');
    const idx = servers.findIndex((s) => s.id === id || s.serverId.toUpperCase() === cleanStr(id, 40).toUpperCase());
    if (idx === -1) return { ok: false, status: 404, error: 'Server not found.' };

    const cur = servers[idx];
    const redactedResult = patch.notes !== undefined ? redactSecrets(cleanStr(patch.notes, 1000)) : null;
    const hadSensitive = Boolean(redactedResult?.redacted || hasSensitiveKey(patch));

    servers[idx] = {
      ...cur,
      serverName: patch.serverName !== undefined ? cleanStr(patch.serverName, 140) || cur.serverName : cur.serverName,
      host: patch.host !== undefined ? cleanStr(patch.host, 200) : cur.host,
      port: patch.port !== undefined ? cleanPort(patch.port) : cur.port,
      region: patch.region !== undefined ? cleanStr(patch.region, 80) : cur.region,
      environment: patch.environment !== undefined ? cleanEnvironment(patch.environment) : cur.environment,
      notes: redactedResult ? redactedResult.text : cur.notes,
      hasCredentials: Boolean(cur.hasCredentials || hadSensitive),
      status: patch.status !== undefined ? cleanStatus(patch.status, SERVER_STATUSES, cur.status) : cur.status,
      updatedAt: new Date().toISOString(),
    };
    await writeCol('servers', servers);

    const hospitals = await readCol('hospitals');
    const hospitalMap = new Map(hospitals.map((h) => [h.hospitalId, h]));
    return { ok: true, status: 200, secretsRedacted: hadSensitive, server: sanitizeServer(servers[idx], hospitalMap) };
  });
}

export async function deleteServer(id) {
  return withLock('servers', async () => {
    const servers = await readCol('servers');
    const remaining = servers.filter((s) => s.id !== id && s.serverId.toUpperCase() !== cleanStr(id, 40).toUpperCase());
    if (remaining.length === servers.length) return { ok: false, status: 404, error: 'Server not found.' };
    await writeCol('servers', remaining);
    return { ok: true, status: 200, deletedCount: servers.length - remaining.length };
  });
}

// ---------------------------------------------------------------------------
// Hospital Users CRUD & Search
// ---------------------------------------------------------------------------

export async function searchHospitalUsers({
  q = '',
  status = 'all',
  role = 'all',
  hospitalId = '',
  page = 1,
  pageSize = 10,
} = {}) {
  const [hospitals, users] = await Promise.all([readCol('hospitals'), readCol('users')]);
  const hospitalMap = new Map(hospitals.map((h) => [h.hospitalId, h]));
  const query = cleanStr(q, 160).toLowerCase();
  const statusFilter = cleanStr(status, 24).toLowerCase();
  const roleFilter = cleanStr(role, 40).toLowerCase();
  const hospFilter = cleanStr(hospitalId, 40).toUpperCase();

  const filtered = users
    .map((u) => sanitizeUser(u, hospitalMap))
    .filter((u) => {
      if (hospFilter && u.hospitalId.toUpperCase() !== hospFilter) return false;
      if (statusFilter && statusFilter !== 'all' && u.status.toLowerCase() !== statusFilter) return false;
      if (roleFilter && roleFilter !== 'all' && u.role.toLowerCase() !== roleFilter) return false;
      if (query) {
        const hay = `${u.name} ${u.email} ${u.phone} ${u.userId} ${u.role} ${u.hospitalId} ${u.hospitalName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  const { page: p, pageSize: size } = parsePagination(page, pageSize);
  const paged = paginate(filtered, p, size);
  return { ...paged, users: paged.items };
}

export async function createHospitalUser(payload = {}) {
  const hospitalIdInput = cleanStr(payload.hospitalId, 40).toUpperCase();
  const name = cleanStr(payload.name, 140);
  const email = cleanEmail(payload.email);
  const phone = cleanPhone(payload.phone);

  if (!hospitalIdInput || !name) {
    return { ok: false, status: 400, error: 'Hospital ID and user name are required.' };
  }
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, status: 400, error: 'Please provide a valid email address.' };
  }

  const hospitals = await readCol('hospitals');
  const hospital = hospitals.find((h) => matchHospital(h, hospitalIdInput));
  if (!hospital) {
    return { ok: false, status: 404, error: 'Associated hospital not found.' };
  }

  const now = new Date().toISOString();
  return withLock('users', async () => {
    const users = await readCol('users');
    if (email && users.some((u) => u.hospitalId === hospital.hospitalId && u.email && u.email.toLowerCase() === email)) {
      return { ok: false, status: 409, error: 'A user with this email already exists in this hospital.' };
    }
    const existingIds = new Set(users.map((u) => u.userId.toUpperCase()));
    const record = {
      id: `husr-${randomUUID().slice(0, 8)}`,
      userId: uniqueGeneratedId('HUSR', existingIds),
      hospitalId: hospital.hospitalId,
      name,
      email,
      phone,
      role: cleanRole(payload.role),
      status: cleanStatus(payload.status, USER_STATUSES, 'Active'),
      createdAt: now,
      updatedAt: now,
    };
    users.unshift(record);
    await writeCol('users', users);
    const hospitalMap = new Map([[hospital.hospitalId, hospital]]);
    return { ok: true, status: 201, user: sanitizeUser(record, hospitalMap) };
  });
}

export async function updateHospitalUser(id, patch = {}) {
  return withLock('users', async () => {
    const users = await readCol('users');
    const idx = users.findIndex((u) => u.id === id || u.userId.toUpperCase() === cleanStr(id, 40).toUpperCase());
    if (idx === -1) return { ok: false, status: 404, error: 'User not found.' };

    const cur = users[idx];
    const nextEmail = patch.email !== undefined ? cleanEmail(patch.email) : cur.email;
    if (nextEmail && !EMAIL_RE.test(nextEmail)) {
      return { ok: false, status: 400, error: 'Please provide a valid email address.' };
    }
    if (nextEmail && users.some((u, i) => i !== idx && u.hospitalId === cur.hospitalId && u.email && u.email.toLowerCase() === nextEmail)) {
      return { ok: false, status: 409, error: 'Another user with this email already exists in this hospital.' };
    }

    users[idx] = {
      ...cur,
      name: patch.name !== undefined ? cleanStr(patch.name, 140) || cur.name : cur.name,
      email: nextEmail,
      phone: patch.phone !== undefined ? cleanPhone(patch.phone) : cur.phone,
      role: patch.role !== undefined ? cleanRole(patch.role) : cur.role,
      status: patch.status !== undefined ? cleanStatus(patch.status, USER_STATUSES, cur.status) : cur.status,
      updatedAt: new Date().toISOString(),
    };
    await writeCol('users', users);

    const hospitals = await readCol('hospitals');
    const hospitalMap = new Map(hospitals.map((h) => [h.hospitalId, h]));
    return { ok: true, status: 200, user: sanitizeUser(users[idx], hospitalMap) };
  });
}

export async function deleteHospitalUser(id) {
  return withLock('users', async () => {
    const users = await readCol('users');
    const remaining = users.filter((u) => u.id !== id && u.userId.toUpperCase() !== cleanStr(id, 40).toUpperCase());
    if (remaining.length === users.length) return { ok: false, status: 404, error: 'User not found.' };
    await writeCol('users', remaining);
    return { ok: true, status: 200, deletedCount: users.length - remaining.length };
  });
}
