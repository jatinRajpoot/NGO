import { createJsonStore } from './json-store.js';
// Server-only durable store for Manager & Partner portal accounts.
// Neon JSONB via createJsonStore (prefix 'role-portals') with GCS/local
// fallback. Passwords scrypt-hashed via portal-auth.js; secrets never
// returned by list/auth helpers (stripped to hasPassword + public fields).

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { hashPassword, verifyPassword } from './portal-auth.js';
import { PARTNER_CATEGORIES } from './partners-store.js';

export const MANAGER_LEVELS = ['State Manager', 'District Manager', 'Operations Manager'];
export const ROLE_ACCOUNT_STATUSES = ['Active', 'Blocked'];
export { PARTNER_CATEGORIES };

let cachedBucket = null;
const collectionStore = createJsonStore({ prefix: 'role-portals', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.ROLE_PORTALS_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'role-portals'),
    path.join(tmpdir(), 'gsdd-role-portals-data'),
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      const target = dir.endsWith('role-portals') ? dir : path.join(dir, 'role-portals');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch { /* fall through */ }
  }
  const fallback = path.join(tmpdir(), 'gsdd-role-portals-data');
  if (!existsSync(fallback)) mkdirSync(fallback, { recursive: true });
  return fallback;
}
function getGcsBucket() {
  const bucketName = process.env.GALLERY_BUCKET;
  if (typeof bucketName !== 'string' || bucketName.trim().length === 0) return null;
  try {
    if (!cachedBucket) cachedBucket = new Storage();
    return cachedBucket.bucket(bucketName.trim());
  } catch { return null; }
}
const readJson = (name, seed) => collectionStore.read(name, seed);
const writeJson = (name, records) => collectionStore.write(name, records);
const withLock = (name, operation) => collectionStore.run(name, operation);
function cleanString(v, max = 300) { return String(v ?? '').trim().slice(0, max); }
function isDemoLoginBlocked(account) {
  return Boolean(account?.isDemoAccount) && process.env.NODE_ENV === 'production' && process.env.ENABLE_DEMO_SEED_DATA !== 'true';
}
function stripManager(m) { if (!m) return null; const { passwordHash, ...safe } = m; return { ...safe, hasPassword: Boolean(passwordHash) }; }
function stripPartner(p) { if (!p) return null; const { passwordHash, ...safe } = p; return { ...safe, hasPassword: Boolean(passwordHash) }; }
export { stripManager, stripPartner };

async function buildInitialManagers() {
  const hash = await hashPassword('password123');
  return [{
    id: 'mgr-seed-1', managerCode: 'MGR-BR-01', name: 'Demo State Manager', email: 'manager@gsddfoundation.org',
    phone: '9835012345', level: 'State Manager', state: 'Bihar', district: 'Araria',
    passwordHash: hash, tokenVersion: 1, isDemoAccount: true, status: 'Active',
    createdAt: '2026-01-15T09:00:00.000Z',
  }];
}
async function buildInitialPartnerAccounts() {
  const hash = await hashPassword('password123');
  return [{
    id: 'prtacc-seed-1', partnerCode: 'GSDD-PRT-X008', organizationName: 'GSDD Learning Hub Franchise - Forbesganj',
    contactPerson: 'Shankar Prasad', partnerType: 'Franchise', email: 'franchise.forbesganj@example.org',
    phone: '9431002008', state: 'Bihar', district: 'Araria', commissionRate: 15,
    passwordHash: hash, tokenVersion: 1, isDemoAccount: true, status: 'Active',
    createdAt: '2026-02-10T10:00:00.000Z',
  }];
}
function nextManagerCode(list) {
  const existing = new Set(list.map((m) => String(m.managerCode || '').toUpperCase()));
  for (let i = 0; i < 20; i++) {
    const c = `MGR-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`;
    if (!existing.has(c)) return c;
  }
  return `MGR-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`;
}
function nextPartnerCode(list) {
  const existing = new Set(list.map((p) => String(p.partnerCode || '').toUpperCase()));
  for (let i = 0; i < 20; i++) {
    const c = `GSDD-PRT-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
    if (!existing.has(c)) return c;
  }
  return `GSDD-PRT-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Managers
// ---------------------------------------------------------------------------
export async function listManagers() {
  const items = await readJson('managers', buildInitialManagers);
  return items.map(stripManager).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
export async function getManagerById(id) {
  const list = await readJson('managers', buildInitialManagers);
  const found = list.find((m) => m.id === id);
  return found ? stripManager(found) : null;
}
export async function authenticateManager(identifier, password) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  if (!cleanId || !password) return null;
  const list = await readJson('managers', buildInitialManagers);
  const mgr = list.find((m) => m.status === 'Active' && (String(m.email || '').toLowerCase() === cleanId || String(m.managerCode || '').toLowerCase() === cleanId));
  if (!mgr || isDemoLoginBlocked(mgr)) return null;
  const ok = await verifyPassword(String(password), mgr.passwordHash);
  return ok ? stripManager(mgr) : null;
}
export async function upsertManager(payload = {}) {
  const name = cleanString(payload.name, 140);
  const email = cleanString(payload.email, 160).toLowerCase();
  if (!payload.id && (!name || !email)) return { ok: false, status: 400, error: 'Manager name and email are required.' };
  if (typeof payload.password === 'string' && payload.password.length > 0 && payload.password.length < 8) {
    return { ok: false, status: 400, error: 'Password must be at least 8 characters long.' };
  }
  return withLock('managers', async () => {
    const list = await readJson('managers', buildInitialManagers);
    const idx = payload.id ? list.findIndex((m) => m.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    const finalEmail = email || base.email || '';
    if (finalEmail && list.some((m) => m.id !== base.id && String(m.email || '').toLowerCase() === finalEmail)) {
      return { ok: false, status: 409, error: 'A manager with this email already exists.' };
    }
    let passwordHash = base.passwordHash || null;
    if (typeof payload.password === 'string' && payload.password.length >= 8) passwordHash = await hashPassword(payload.password);
    const status = ROLE_ACCOUNT_STATUSES.includes(payload.status) ? payload.status : (base.status || 'Active');
    const fields = {
      name: name || base.name || '',
      email: finalEmail,
      phone: cleanString(payload.phone ?? base.phone, 24),
      level: MANAGER_LEVELS.includes(payload.level) ? payload.level : (base.level || 'District Manager'),
      state: cleanString(payload.state ?? base.state, 80),
      district: cleanString(payload.district ?? base.district, 80),
      status,
      passwordHash,
    };
    if (idx >= 0) {
      const tokenVersion = (base.tokenVersion || 1) + ((status !== base.status || passwordHash !== base.passwordHash) ? 1 : 0);
      list[idx] = { ...base, ...fields, tokenVersion };
      await writeJson('managers', list);
      return { ok: true, status: 200, manager: stripManager(list[idx]) };
    }
    const record = { id: `mgr-${randomUUID().slice(0, 8)}`, managerCode: cleanString(payload.managerCode, 32).toUpperCase() || nextManagerCode(list), ...fields, tokenVersion: 1, isDemoAccount: false, createdAt: new Date().toISOString() };
    list.unshift(record);
    await writeJson('managers', list);
    return { ok: true, status: 201, manager: stripManager(record) };
  });
}
export async function deleteManager(id) {
  return withLock('managers', async () => {
    const list = await readJson('managers', buildInitialManagers);
    const remaining = list.filter((m) => m.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Manager not found.' };
    await writeJson('managers', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// Partner accounts
// ---------------------------------------------------------------------------
export async function listPartnerAccounts() {
  const items = await readJson('partner_accounts', buildInitialPartnerAccounts);
  return items.map(stripPartner).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
export async function getPartnerAccountById(id) {
  const list = await readJson('partner_accounts', buildInitialPartnerAccounts);
  const found = list.find((p) => p.id === id);
  return found ? stripPartner(found) : null;
}
export async function authenticatePartnerAccount(identifier, password) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  if (!cleanId || !password) return null;
  const list = await readJson('partner_accounts', buildInitialPartnerAccounts);
  const acct = list.find((p) => p.status === 'Active' && (String(p.email || '').toLowerCase() === cleanId || String(p.partnerCode || '').toLowerCase() === cleanId));
  if (!acct || isDemoLoginBlocked(acct)) return null;
  const ok = await verifyPassword(String(password), acct.passwordHash);
  return ok ? stripPartner(acct) : null;
}
export async function upsertPartnerAccount(payload = {}) {
  const organizationName = cleanString(payload.organizationName, 180);
  const email = cleanString(payload.email, 160).toLowerCase();
  if (!payload.id && (!organizationName || !email)) return { ok: false, status: 400, error: 'Organization name and email are required.' };
  if (typeof payload.password === 'string' && payload.password.length > 0 && payload.password.length < 8) {
    return { ok: false, status: 400, error: 'Password must be at least 8 characters long.' };
  }
  return withLock('partner_accounts', async () => {
    const list = await readJson('partner_accounts', buildInitialPartnerAccounts);
    const idx = payload.id ? list.findIndex((p) => p.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    const finalEmail = email || base.email || '';
    if (finalEmail && list.some((p) => p.id !== base.id && String(p.email || '').toLowerCase() === finalEmail)) {
      return { ok: false, status: 409, error: 'A partner account with this email already exists.' };
    }
    let passwordHash = base.passwordHash || null;
    if (typeof payload.password === 'string' && payload.password.length >= 8) passwordHash = await hashPassword(payload.password);
    const status = ROLE_ACCOUNT_STATUSES.includes(payload.status) ? payload.status : (base.status || 'Active');
    const partnerTypeRaw = payload.partnerType ?? payload.category;
    const fields = {
      organizationName: organizationName || base.organizationName || '',
      contactPerson: cleanString(payload.contactPerson ?? base.contactPerson, 140),
      partnerType: PARTNER_CATEGORIES.includes(partnerTypeRaw) ? partnerTypeRaw : (base.partnerType || PARTNER_CATEGORIES[0]),
      email: finalEmail,
      phone: cleanString(payload.phone ?? base.phone, 24),
      state: cleanString(payload.state ?? base.state, 80),
      district: cleanString(payload.district ?? base.district, 80),
      commissionRate: Number(payload.commissionRate ?? base.commissionRate ?? 0) || 0,
      status,
      passwordHash,
    };
    if (idx >= 0) {
      const tokenVersion = (base.tokenVersion || 1) + ((status !== base.status || passwordHash !== base.passwordHash) ? 1 : 0);
      list[idx] = { ...base, ...fields, tokenVersion };
      await writeJson('partner_accounts', list);
      return { ok: true, status: 200, partnerAccount: stripPartner(list[idx]) };
    }
    const record = { id: `prtacc-${randomUUID().slice(0, 8)}`, partnerCode: cleanString(payload.partnerCode, 32).toUpperCase() || nextPartnerCode(list), ...fields, tokenVersion: 1, isDemoAccount: false, createdAt: new Date().toISOString() };
    list.unshift(record);
    await writeJson('partner_accounts', list);
    return { ok: true, status: 201, partnerAccount: stripPartner(record) };
  });
}
export async function deletePartnerAccount(id) {
  return withLock('partner_accounts', async () => {
    const list = await readJson('partner_accounts', buildInitialPartnerAccounts);
    const remaining = list.filter((p) => p.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Partner account not found.' };
    await writeJson('partner_accounts', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}
