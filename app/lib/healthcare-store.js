import { createJsonStore } from './json-store.js';
// Server-only durable store for Health Cards (+ QR verification & renewal),
// the Healthcare Partner Network directory, and partner appointments.
// Mirrors app/lib/support-store.js conventions: Neon JSONB via
// createJsonStore with GCS/local fallback, randomUUID ids, and strict
// input slicing. Full Aadhaar numbers are NEVER stored or returned —
// only the last 4 digits are kept (`aadhaarLast4`).

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';

export const HEALTHCARE_CATEGORIES = [
  'Partner Hospitals',
  'Partner Clinics',
  'Diagnostic & Pathology Labs',
  'Partner Medical Stores / Pharmacies',
  'Doctors & Specialists',
  'Eye & Dental Care',
];

export const HEALTH_CARD_PLANS = {
  single: { id: 'single', name: 'Individual Health Card', feeRs: 201, validityMonths: 6, maxMembers: 1 },
  family: { id: 'family', name: 'Family Health Card', feeRs: 499, validityMonths: 6, maxMembers: 5 },
};

export const HEALTH_CARD_STATUSES = ['Active', 'Pending', 'Expired'];
export const HEALTH_CARD_PAYMENT_STATUSES = ['Paid', 'Pending'];

let cachedBucket = null;
const collectionStore = createJsonStore({ prefix: 'healthcare', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.HEALTHCARE_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'healthcare'),
    path.join(tmpdir(), 'gsdd-healthcare-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('healthcare') ? dir : path.join(dir, 'healthcare');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch { /* fall through to next candidate directory */ }
  }
  const fallback = path.join(tmpdir(), 'gsdd-healthcare-data');
  if (!existsSync(fallback)) mkdirSync(fallback, { recursive: true });
  return fallback;
}

function getGcsBucket() {
  const bucketName = process.env.GALLERY_BUCKET;
  if (typeof bucketName !== 'string' || bucketName.trim().length === 0) return null;
  try {
    if (!cachedBucket) cachedBucket = new Storage();
    return cachedBucket.bucket(bucketName.trim());
  } catch { /* GCS unavailable; Neon/local fallback applies */ return null; }
}

const readJson = (name, seed) => collectionStore.read(name, seed);
const writeJson = (name, records) => collectionStore.write(name, records);
const withLock = (name, operation) => collectionStore.run(name, operation);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function cleanString(value, max = 300) {
  return String(value ?? '').trim().slice(0, max);
}

function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/** Keep ONLY the last 4 digits of an Aadhaar number; '' when unusable. */
function aadhaarLast4Of(value) {
  const digits = digitsOnly(value);
  return digits.length >= 4 ? digits.slice(-4) : '';
}

function maskedAadhaar(aadhaarLast4) {
  const last4 = digitsOnly(aadhaarLast4).slice(-4);
  return last4 ? `XXXX-XXXX-${last4}` : '';
}

function addMonths(date, months) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + Number(months || 0));
  return next;
}

function isoDateOf(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function sameDateOnly(a, b) {
  if (!a || !b) return false;
  const da = isoDateOf(a) || String(a).slice(0, 10);
  const db = isoDateOf(b) || String(b).slice(0, 10);
  return da !== '' && da === db;
}

function cleanFamilyMembers(raw, planType) {
  const plan = HEALTH_CARD_PLANS[planType] || HEALTH_CARD_PLANS.single;
  const maxExtra = Math.max(0, plan.maxMembers - 1);
  if (!Array.isArray(raw) || maxExtra === 0) return [];
  return raw
    .slice(0, maxExtra)
    .map((m) => ({
      name: cleanString(m?.name, 140),
      relation: cleanString(m?.relation || m?.relationship, 40),
      age: Number(m?.age || 0) || '',
      gender: cleanString(m?.gender, 24),
    }))
    .filter((m) => m.name);
}

function cleanPhotoDataUrl(value) {
  const raw = cleanString(value, 900000);
  return raw.startsWith('data:image/') ? raw : '';
}

function nextHealthId(list) {
  const existing = new Set(list.map((c) => String(c.healthId || '').toUpperCase()));
  for (let attempt = 0; attempt < 20; attempt++) {
    const suffix = randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase();
    const candidate = `GSDD-HC-${suffix}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `GSDD-HC-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Seeds (non-sensitive demo data)
// ---------------------------------------------------------------------------

function buildInitialHealthCards() {
  const issuedAt = '2026-01-15T10:00:00.000Z';
  return [
    {
      id: 'hc-seed-1',
      healthId: 'GSDD-HC-260101',
      planType: 'family',
      feeRs: 499,
      holderName: 'Ramesh Kumar Sah',
      fatherOrSpouseName: 'Late Bhola Sah',
      dob: '1988-06-14',
      gender: 'Male',
      bloodGroup: 'B+',
      mobile: '9431000001',
      email: 'ramesh.sah@example.org',
      aadhaarLast4: '4421',
      address: 'Ward 5, Raniganj, Near NH 327E',
      panchayat: 'Raniganj',
      block: 'Araria',
      district: 'Araria',
      state: 'Bihar',
      pincode: '854311',
      photoDataUrl: '',
      familyMembers: [
        { name: 'Sunita Devi', relation: 'Spouse', age: 34, gender: 'Female' },
        { name: 'Aryan Kumar', relation: 'Child 1', age: 9, gender: 'Male' },
        { name: 'Ananya Kumari', relation: 'Child 2', age: 6, gender: 'Female' },
      ],
      status: 'Active',
      paymentStatus: 'Paid',
      paymentRef: 'RZP-2604-8841',
      issuedAt,
      validUntil: '2026-07-15T10:00:00.000Z',
      renewals: [],
    },
    {
      id: 'hc-seed-2',
      healthId: 'GSDD-HC-260102',
      planType: 'single',
      feeRs: 201,
      holderName: 'Priya Singh',
      fatherOrSpouseName: 'Surendra Singh',
      dob: '1996-11-02',
      gender: 'Female',
      bloodGroup: 'O+',
      mobile: '9431000002',
      email: 'priya.singh@example.org',
      aadhaarLast4: '7789',
      address: 'Kasba Block, Main Road',
      panchayat: 'Kasba',
      block: 'Kasba',
      district: 'Purnia',
      state: 'Bihar',
      pincode: '854330',
      photoDataUrl: '',
      familyMembers: [],
      status: 'Active',
      paymentStatus: 'Paid',
      paymentRef: 'UPI-2604-9102',
      issuedAt: '2026-03-02T09:30:00.000Z',
      validUntil: '2026-09-02T09:30:00.000Z',
      renewals: [],
    },
  ];
}

function buildInitialHealthcarePartners() {
  const now = '2026-03-01T09:00:00.000Z';
  return [
    {
      id: 'hcp-seed-1', name: 'Aarogya Multi-Speciality Hospital', category: 'Partner Hospitals',
      specialization: 'General Medicine, Surgery, ICU', discountText: '20% Off on OPD & Diagnostics',
      phone: '9431001001', email: 'care@aarogya-example-hospital.org',
      address: 'Court Road, Araria', state: 'Bihar', district: 'Araria', pincode: '854311',
      timings: 'Mon-Sun 09:00 AM - 08:00 PM', featured: true, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-2', name: 'LifeCare Hospital & Trauma Centre', category: 'Partner Hospitals',
      specialization: 'Orthopedics, Emergency, General Surgery', discountText: '15% Off on IPD & Investigations',
      phone: '9431001002', email: 'contact@lifecare-example.org',
      address: 'Boring Road, Patna', state: 'Bihar', district: 'Patna', pincode: '800001',
      timings: '24x7 Emergency', featured: true, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-3', name: 'Seva Sadan Hospital', category: 'Partner Hospitals',
      specialization: 'Pediatrics, Gynecology, General Medicine', discountText: '10% Off on Consultation',
      phone: '9431001003', email: 'sevasadan@example.org',
      address: 'Line Bazar, Purnia', state: 'Bihar', district: 'Purnia', pincode: '854301',
      timings: 'Mon-Sat 10:00 AM - 06:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-4', name: 'City Care Clinic', category: 'Partner Clinics',
      specialization: 'General Physician, Diabetes Care', discountText: 'Flat 20% Off on OPD Consultation',
      phone: '9135001004', email: 'citycare@example.org',
      address: 'Tilaganj Market, Bhagalpur', state: 'Bihar', district: 'Bhagalpur', pincode: '812001',
      timings: 'Mon-Sun 09:00 AM - 09:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-5', name: 'Janata Diagnostic & Pathology Lab', category: 'Diagnostic & Pathology Labs',
      specialization: 'Hematology, Biochemistry, Pathology', discountText: '25% Off on Lab Tests',
      phone: '9431001005', email: 'reports@janatadiag-example.org',
      address: 'Hospital Road, Araria', state: 'Bihar', district: 'Araria', pincode: '854311',
      timings: 'Mon-Sun 07:00 AM - 09:00 PM', featured: true, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-6', name: 'Suraksha Diagnostics Centre', category: 'Diagnostic & Pathology Labs',
      specialization: 'Radiology, ECG, Pathology', discountText: '30% Off on Health Packages',
      phone: '9006001006', email: 'hello@surakshadiag-example.org',
      address: 'Hazratganj, Lucknow', state: 'Uttar Pradesh', district: 'Lucknow', pincode: '226001',
      timings: 'Mon-Sun 08:00 AM - 08:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-7', name: 'Arogya Medical Store', category: 'Partner Medical Stores / Pharmacies',
      specialization: 'Allopathic Medicines, Surgical Items', discountText: '10% Off on Medicines',
      phone: '9431001007', email: 'arogyamedical@example.org',
      address: 'Main Chowk, Raniganj, Araria', state: 'Bihar', district: 'Araria', pincode: '854334',
      timings: 'Mon-Sun 08:00 AM - 10:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-8', name: 'Jeevan Medical Hall', category: 'Partner Medical Stores / Pharmacies',
      specialization: 'Generic Medicines, Baby Care', discountText: '12% Off on Generic Medicines',
      phone: '9431001008', email: 'jeevanmedical@example.org',
      address: 'Kankarbagh, Patna', state: 'Bihar', district: 'Patna', pincode: '800020',
      timings: 'Mon-Sun 09:00 AM - 10:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-9', name: 'Dr. Kavita Verma - Physician', category: 'Doctors & Specialists',
      specialization: 'Internal Medicine, Thyroid & Diabetes', discountText: 'Free First Consultation for Card Holders',
      phone: '9006001009', email: 'drkavita@example.org',
      address: 'Lanka, Varanasi', state: 'Uttar Pradesh', district: 'Varanasi', pincode: '221005',
      timings: 'Tue-Sun 11:00 AM - 07:00 PM', featured: true, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-10', name: 'Dr. Imran Ansari - Cardiologist', category: 'Doctors & Specialists',
      specialization: 'Cardiology, ECG, Echo', discountText: '20% Off on Cardiac Consultation',
      phone: '7008001010', email: 'drimran@example.org',
      address: 'Lalpur, Ranchi', state: 'Jharkhand', district: 'Ranchi', pincode: '834001',
      timings: 'Mon-Sat 10:00 AM - 05:00 PM', featured: false, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-11', name: 'BrightVision Eye Care Centre', category: 'Eye & Dental Care',
      specialization: 'Eye Care, Cataract, LASIK Consultation', discountText: '25% Off on Eye Checkup & Glasses',
      phone: '9315001011', email: 'care@brightvision-example.org',
      address: 'Karol Bagh, New Delhi', state: 'Delhi (NCT)', district: 'New Delhi', pincode: '110005',
      timings: 'Mon-Sun 09:30 AM - 07:30 PM', featured: true, status: 'Active', createdAt: now,
    },
    {
      id: 'hcp-seed-12', name: 'Smile Dental Clinic', category: 'Eye & Dental Care',
      specialization: 'Dental Implants, Root Canal, Braces', discountText: '20% Off on Dental Treatments',
      phone: '9431001012', email: 'smiledental@example.org',
      address: 'Bariatu Road, Ranchi', state: 'Jharkhand', district: 'Ranchi', pincode: '834009',
      timings: 'Mon-Sat 10:00 AM - 08:00 PM', featured: false, status: 'Active', createdAt: now,
    },
  ];
}

function buildInitialHealthcareAppointments() {
  return [];
}

// ---------------------------------------------------------------------------
// Health Cards
// ---------------------------------------------------------------------------

export async function applyHealthCard(payload = {}) {
  const holderName = cleanString(payload.holderName || payload.name || payload.fullName, 140);
  const mobile = digitsOnly(payload.mobile).slice(0, 15);
  if (!holderName || mobile.length < 10) {
    return { ok: false, status: 400, error: 'Full name and a valid 10-digit mobile number are required.' };
  }
  const planType = HEALTH_CARD_PLANS[payload.planType] ? payload.planType : 'single';
  const plan = HEALTH_CARD_PLANS[planType];

  return withLock('health_cards', async () => {
    const list = await readJson('health_cards', buildInitialHealthCards);
    const now = new Date().toISOString();
    const paid = payload.paymentStatus === 'Paid' || Boolean(cleanString(payload.paymentRef, 120));
    const record = {
      id: `hc-${randomUUID().slice(0, 8)}`,
      healthId: nextHealthId(list),
      planType,
      feeRs: plan.feeRs,
      holderName,
      fatherOrSpouseName: cleanString(payload.fatherOrSpouseName, 140),
      dob: cleanString(payload.dob, 20),
      gender: cleanString(payload.gender, 24),
      bloodGroup: cleanString(payload.bloodGroup, 12),
      mobile,
      email: cleanString(payload.email, 160).toLowerCase(),
      // ONLY last 4 digits are ever persisted — full Aadhaar is discarded here.
      aadhaarLast4: aadhaarLast4Of(payload.aadhaar || payload.aadhaarLast4),
      address: cleanString(payload.address, 300),
      panchayat: cleanString(payload.panchayat, 100),
      block: cleanString(payload.block, 100),
      district: cleanString(payload.district, 80),
      state: cleanString(payload.state || 'Bihar', 80),
      pincode: cleanString(payload.pincode, 12),
      photoDataUrl: cleanPhotoDataUrl(payload.photoDataUrl),
      familyMembers: cleanFamilyMembers(payload.familyMembers, planType),
      status: paid ? 'Active' : 'Pending',
      paymentStatus: paid ? 'Paid' : 'Pending',
      paymentRef: cleanString(payload.paymentRef, 120),
      issuedAt: now,
      validUntil: addMonths(new Date(now), plan.validityMonths).toISOString(),
      renewals: [],
    };
    list.unshift(record);
    await writeJson('health_cards', list);
    return { ok: true, status: 201, healthCard: record };
  });
}

// Backward-compatible aliases for the cleaned-up seed IDs: older captures,
// tests, and scripts may still search for the DEMO health IDs.
const HEALTH_ID_ALIASES = {
  'GSDD-HC-DEMO01': 'GSDD-HC-260101',
  'GSDD-HC-DEMO02': 'GSDD-HC-260102',
};

function healthIdCandidates(wantedUpper) {
  const candidates = new Set([wantedUpper]);
  if (HEALTH_ID_ALIASES[wantedUpper]) candidates.add(HEALTH_ID_ALIASES[wantedUpper]);
  for (const [alias, canonical] of Object.entries(HEALTH_ID_ALIASES)) {
    if (canonical === wantedUpper) candidates.add(alias);
  }
  return candidates;
}

function healthCardMatches(card, wantedUpper) {
  return healthIdCandidates(wantedUpper).has(String(card.healthId || '').toUpperCase());
}

/**
 * Lookup for download / QR verification.
 * - With a matching mobile OR DOB: returns the full card (`authenticated: true`).
 * - Without (or with mismatched) credentials: returns only a safe,
 *   non-PII verification summary (`authenticated: false`) — never mobile,
 *   email, DOB, address, photo, or family-member details.
 */
export async function verifyHealthCardLookup({ healthId, mobile, dob } = {}) {
  const wanted = cleanString(healthId, 40).toUpperCase();
  if (!wanted) return { ok: false, status: 400, verified: false, error: 'Health ID is required.' };
  const list = await readJson('health_cards', buildInitialHealthCards);
  const card = list.find((c) => healthCardMatches(c, wanted));
  if (!card) return { ok: false, status: 404, verified: false, error: 'Health card not found.' };

  const mobileDigits = digitsOnly(mobile);
  const mobileMatch = mobileDigits.length >= 10 && digitsOnly(card.mobile).endsWith(mobileDigits.slice(-10));
  const dobMatch = sameDateOnly(dob, card.dob);
  const authenticated = Boolean(mobileMatch || dobMatch);

  if (authenticated) {
    return { ok: true, status: 200, verified: true, authenticated: true, level: 'full', healthCard: card };
  }
  return {
    ok: true,
    status: 200,
    verified: true,
    authenticated: false,
    level: 'summary',
    summary: {
      healthId: card.healthId,
      planType: card.planType,
      planName: HEALTH_CARD_PLANS[card.planType]?.name || card.planType,
      holderName: card.holderName,
      status: card.status,
      paymentStatus: card.paymentStatus,
      issuedAt: card.issuedAt,
      validUntil: card.validUntil,
      district: card.district,
      state: card.state,
      aadhaarMasked: maskedAadhaar(card.aadhaarLast4),
    },
  };
}

export async function renewHealthCard({ healthId, mobile, paymentRef, feeRs } = {}) {
  const wanted = cleanString(healthId, 40).toUpperCase();
  if (!wanted) return { ok: false, status: 400, error: 'Health ID is required.' };
  const mobileDigits = digitsOnly(mobile);
  if (mobileDigits.length < 10) {
    return { ok: false, status: 400, error: 'Registered mobile number is required to renew.' };
  }
  return withLock('health_cards', async () => {
    const list = await readJson('health_cards', buildInitialHealthCards);
    const idx = list.findIndex((c) => healthCardMatches(c, wanted));
    if (idx === -1) return { ok: false, status: 404, error: 'Health card not found.' };
    const cur = list[idx];
    if (!digitsOnly(cur.mobile).endsWith(mobileDigits.slice(-10))) {
      return { ok: false, status: 403, error: 'Mobile number does not match this health card.' };
    }
    const cleanRef = cleanString(paymentRef, 120);
    if (cleanRef) {
      const normalizedRef = cleanRef.toLowerCase();
      const alreadyUsed = list.some((card) => {
        if (String(card.paymentRef || '').trim().toLowerCase() === normalizedRef) return true;
        return Array.isArray(card.renewals) && card.renewals.some(
          (r) => String(r?.paymentRef || '').trim().toLowerCase() === normalizedRef
        );
      });
      if (alreadyUsed) {
        return { ok: false, status: 409, error: 'This payment reference has already been used for a health card payment or renewal.' };
      }
    }
    const plan = HEALTH_CARD_PLANS[cur.planType] || HEALTH_CARD_PLANS.single;
    const now = new Date();
    const previousValidUntil = cur.validUntil || now.toISOString();
    const base = new Date(previousValidUntil) > now ? new Date(previousValidUntil) : now;
    const newValidUntil = addMonths(base, plan.validityMonths).toISOString();
    const renewalFee = Number(feeRs) > 0 ? Math.round(Number(feeRs)) : plan.feeRs;
    cur.renewals = Array.isArray(cur.renewals) ? cur.renewals : [];
    cur.renewals.unshift({
      renewedAt: now.toISOString(),
      previousValidUntil,
      newValidUntil,
      feeRs: renewalFee,
      paymentRef: cleanRef,
    });
    cur.validUntil = newValidUntil;
    cur.status = 'Active';
    cur.paymentStatus = cleanRef ? 'Paid' : cur.paymentStatus;
    if (cleanRef) cur.paymentRef = cleanRef;
    list[idx] = cur;
    await writeJson('health_cards', list);
    return { ok: true, status: 200, healthCard: list[idx] };
  });
}

export async function listHealthCardsAdmin({ status = 'all', planType = 'all', state = '', district = '', q = '' } = {}) {
  const items = await readJson('health_cards', buildInitialHealthCards);
  const s = String(status || 'all').toLowerCase();
  const p = String(planType || 'all').toLowerCase();
  const st = String(state || '').trim().toLowerCase();
  const di = String(district || '').trim().toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((c) => {
      if (s !== 'all' && String(c.status || '').toLowerCase() !== s) return false;
      if (p !== 'all' && String(c.planType || '').toLowerCase() !== p) return false;
      if (st && String(c.state || '').toLowerCase() !== st) return false;
      if (di && String(c.district || '').toLowerCase() !== di) return false;
      if (query) {
        const hay = `${c.healthId} ${c.holderName} ${c.mobile} ${c.email} ${c.district} ${c.state}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.issuedAt || '').localeCompare(String(a.issuedAt || '')));
}

export async function updateHealthCardAdmin(id, patch = {}) {
  return withLock('health_cards', async () => {
    const list = await readJson('health_cards', buildInitialHealthCards);
    const idx = list.findIndex((c) => c.id === id || String(c.healthId || '').toUpperCase() === String(id || '').toUpperCase());
    if (idx === -1) return { ok: false, status: 404, error: 'Health card not found.' };
    const cur = list[idx];
    const next = { ...cur };
    if (HEALTH_CARD_STATUSES.includes(patch.status)) next.status = patch.status;
    if (HEALTH_CARD_PAYMENT_STATUSES.includes(patch.paymentStatus)) next.paymentStatus = patch.paymentStatus;
    if (typeof patch.paymentRef === 'string') next.paymentRef = patch.paymentRef.trim().slice(0, 120);
    if (typeof patch.validUntil === 'string' && patch.validUntil.trim()) next.validUntil = patch.validUntil.trim().slice(0, 40);
    if (typeof patch.holderName === 'string' && patch.holderName.trim()) next.holderName = patch.holderName.trim().slice(0, 140);
    if (typeof patch.mobile === 'string' && digitsOnly(patch.mobile).length >= 10) next.mobile = digitsOnly(patch.mobile).slice(0, 15);
    if (typeof patch.email === 'string') next.email = patch.email.trim().toLowerCase().slice(0, 160);
    if (typeof patch.aadhaarLast4 === 'string') next.aadhaarLast4 = aadhaarLast4Of(patch.aadhaarLast4);
    if (typeof patch.aadhaar === 'string') next.aadhaarLast4 = aadhaarLast4Of(patch.aadhaar);
    if (HEALTH_CARD_PLANS[patch.planType]) next.planType = patch.planType;
    if (Array.isArray(patch.familyMembers)) next.familyMembers = cleanFamilyMembers(patch.familyMembers, next.planType);
    list[idx] = next;
    await writeJson('health_cards', list);
    return { ok: true, status: 200, healthCard: list[idx] };
  });
}

export async function deleteHealthCardAdmin(id) {
  return withLock('health_cards', async () => {
    const list = await readJson('health_cards', buildInitialHealthCards);
    const remaining = list.filter((c) => c.id !== id && String(c.healthId || '').toUpperCase() !== String(id || '').toUpperCase());
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Health card not found.' };
    await writeJson('health_cards', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// Healthcare Partner Network
// ---------------------------------------------------------------------------

export async function listHealthcarePartners({ category = 'all', state = '', district = '', q = '', activeOnly = false } = {}) {
  const items = await readJson('healthcare_partners', buildInitialHealthcarePartners);
  const cat = String(category || 'all').trim().toLowerCase();
  const st = String(state || '').trim().toLowerCase();
  const di = String(district || '').trim().toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((p) => {
      if (activeOnly && p.status !== 'Active') return false;
      if (cat && cat !== 'all' && String(p.category || '').toLowerCase() !== cat) return false;
      if (st && String(p.state || '').toLowerCase() !== st) return false;
      if (di && String(p.district || '').toLowerCase() !== di) return false;
      if (query) {
        const hay = `${p.name} ${p.category} ${p.specialization} ${p.district} ${p.state} ${p.discountText}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => Number(b.featured || false) - Number(a.featured || false) || String(a.name).localeCompare(String(b.name)));
}

export async function upsertHealthcarePartner(payload = {}) {
  const name = cleanString(payload.name, 180);
  if (!name) return { ok: false, status: 400, error: 'Partner name is required.' };
  const category = HEALTHCARE_CATEGORIES.includes(payload.category) ? payload.category : HEALTHCARE_CATEGORIES[0];
  return withLock('healthcare_partners', async () => {
    const list = await readJson('healthcare_partners', buildInitialHealthcarePartners);
    const now = new Date().toISOString();
    const existingIdx = payload.id ? list.findIndex((p) => p.id === payload.id) : -1;
    const base = existingIdx >= 0 ? list[existingIdx] : {};
    const record = {
      ...base,
      id: existingIdx >= 0 ? base.id : `hcp-${randomUUID().slice(0, 8)}`,
      name,
      category,
      specialization: cleanString(payload.specialization ?? base.specialization, 300),
      discountText: cleanString(payload.discountText ?? base.discountText, 160),
      phone: cleanString(payload.phone ?? base.phone, 24),
      email: cleanString(payload.email ?? base.email, 160).toLowerCase(),
      address: cleanString(payload.address ?? base.address, 300),
      state: cleanString(payload.state ?? base.state, 80),
      district: cleanString(payload.district ?? base.district, 80),
      pincode: cleanString(payload.pincode ?? base.pincode, 12),
      timings: cleanString(payload.timings ?? base.timings, 120),
      featured: Boolean(payload.featured ?? base.featured),
      status: ['Active', 'Inactive'].includes(payload.status) ? payload.status : (base.status || 'Active'),
      createdAt: base.createdAt || now,
    };
    if (existingIdx >= 0) list[existingIdx] = record; else list.unshift(record);
    await writeJson('healthcare_partners', list);
    return { ok: true, status: existingIdx >= 0 ? 200 : 201, partner: record };
  });
}

export async function deleteHealthcarePartner(id) {
  return withLock('healthcare_partners', async () => {
    const list = await readJson('healthcare_partners', buildInitialHealthcarePartners);
    const remaining = list.filter((p) => p.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Healthcare partner not found.' };
    await writeJson('healthcare_partners', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export async function bookHealthcareAppointment(payload = {}) {
  const patientName = cleanString(payload.patientName || payload.name, 140);
  const mobile = digitsOnly(payload.mobile).slice(0, 15);
  if (!patientName || mobile.length < 10) {
    return { ok: false, status: 400, error: 'Patient name and a valid 10-digit mobile number are required.' };
  }
  return withLock('healthcare_appointments', async () => {
    const list = await readJson('healthcare_appointments', buildInitialHealthcareAppointments);
    const partners = await readJson('healthcare_partners', buildInitialHealthcarePartners);
    const partner = partners.find((p) => p.id === payload.partnerId);
    const record = {
      id: `apt-${randomUUID().slice(0, 8)}`,
      partnerId: partner ? partner.id : cleanString(payload.partnerId, 60),
      partnerName: partner ? partner.name : cleanString(payload.partnerName, 180),
      category: partner ? partner.category : cleanString(payload.category, 80),
      patientName,
      mobile,
      email: cleanString(payload.email, 160).toLowerCase(),
      healthId: cleanString(payload.healthId, 40).toUpperCase(),
      appointmentType: ['Physical Visit', 'Teleconsultation'].includes(payload.appointmentType) ? payload.appointmentType : 'Physical Visit',
      preferredDate: cleanString(payload.preferredDate || payload.date, 20),
      symptoms: cleanString(payload.symptoms || payload.description, 1000),
      state: cleanString(payload.state || partner?.state, 80),
      district: cleanString(payload.district || partner?.district, 80),
      status: 'Booked',
      createdAt: new Date().toISOString(),
    };
    list.unshift(record);
    await writeJson('healthcare_appointments', list);
    return { ok: true, status: 201, appointment: record };
  });
}

export async function listHealthcareAppointments({ status = 'all', q = '' } = {}) {
  const items = await readJson('healthcare_appointments', buildInitialHealthcareAppointments);
  const s = String(status || 'all').toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((a) => {
      if (s !== 'all' && String(a.status || '').toLowerCase() !== s) return false;
      if (query && !`${a.patientName} ${a.mobile} ${a.partnerName} ${a.healthId}`.toLowerCase().includes(query)) return false;
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
