import { createJsonStore, publicReference } from './json-store';
// Server-only durable store for public ID Card renewal requests submitted
// through /api/public/id-card/. Kept separate from the existing portal /
// membership-suite stores so the public hub never writes member records
// directly; renewals are recorded here for office verification.

import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';

let cachedBucket = null;
const PREFIX = 'id-card-renewals';
const collectionStore = createJsonStore({ prefix: PREFIX, getBucket: getGcsBucket, getDirectory: getDataDir });
const withLock = collectionStore.run;

function getDataDir() {
  const candidates = [
    process.env.ID_CARD_RENEWALS_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', PREFIX),
    path.join(tmpdir(), 'gsdd-id-card-renewals-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith(PREFIX) ? dir : path.join(dir, PREFIX);
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch (err) {
      console.warn(`[id-card-renewals-store] data dir unavailable (${dir}); trying next candidate: ${err?.message || err}`);
    }
  }
  const fallback = path.join(tmpdir(), 'gsdd-id-card-renewals-data');
  if (!existsSync(fallback)) mkdirSync(fallback, { recursive: true });
  return fallback;
}

function getGcsBucket() {
  const bucketName = process.env.GALLERY_BUCKET;
  if (typeof bucketName !== 'string' || bucketName.trim().length === 0) return null;
  try {
    if (!cachedBucket) cachedBucket = new Storage();
    return cachedBucket.bucket(bucketName.trim());
  } catch (err) {
    console.warn(`[id-card-renewals-store] GCS bucket unavailable; falling back to local storage: ${err?.message || err}`);
    return null;
  }
}

function normalizeUtr(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}

export async function listIdCardRenewals() {
  return collectionStore.read('renewals', () => []);
}

export async function findIdCardRenewalByUtr(utrNumber) {
  const clean = normalizeUtr(utrNumber);
  if (!clean) return null;
  const renewals = await listIdCardRenewals();
  return renewals.find((row) => normalizeUtr(row.utrNumber || row.utr) === clean) || null;
}

export async function recordIdCardRenewal(record = {}) {
  const utrNumber = String(record.utrNumber || record.utr || '').trim().slice(0, 80);
  if (!record.membershipId || !utrNumber) {
    return { ok: false, status: 400, error: 'Membership ID and UTR / receipt number are required.' };
  }
  return withLock('renewals', async () => {
    const renewals = await collectionStore.read('renewals', () => []);
    const duplicate = renewals.some(
      (row) => normalizeUtr(row.utrNumber || row.utr) === normalizeUtr(utrNumber) && row.status !== 'Rejected',
    );
    if (duplicate) {
      return { ok: false, status: 409, error: 'This UTR / transaction reference has already been submitted for an ID card renewal.' };
    }
    const renewal = {
      id: record.id || publicReference('GSDD-ID-RENEW'),
      receiptRef: record.receiptRef || null,
      membershipId: String(record.membershipId).trim().slice(0, 80),
      name: String(record.name || '').trim().slice(0, 140),
      designation: String(record.designation || '').trim().slice(0, 120),
      amount: Math.max(0, Math.round(Number(record.amount || record.fee || 0))),
      fee: Math.max(0, Math.round(Number(record.fee || record.amount || 0))),
      paymentMode: String(record.paymentMode || 'UPI').trim().slice(0, 40),
      utrNumber,
      utr: utrNumber,
      status: record.status || 'Pending Verification',
      validFrom: record.validFrom || null,
      validUntil: record.validUntil || null,
      newValidUntil: record.newValidUntil || record.validUntil || null,
      submittedAt: record.submittedAt || new Date().toISOString(),
    };
    renewal.receiptRef = renewal.receiptRef || renewal.id;
    renewals.unshift(renewal);
    await collectionStore.write('renewals', renewals);
    return { ok: true, status: 201, renewal };
  });
}
