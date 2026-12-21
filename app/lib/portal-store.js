import { createJsonStore, publicReference } from './json-store';
// Server-only durable portal store for Visitor, Member, and Donor workflows.
// Persists JSON collections to GCS when GALLERY_BUCKET is configured, or atomically
// to PORTAL_DATA_DIR / ADMIN_DATA_DIR / .data/portal locally.

import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { organization } from '../data/site-data';
import { hashPassword, verifyPassword } from './portal-auth';
import { dispatchNotification } from './notifier';
import { verifyInternshipCertificate } from './operations-store';

let cachedGcsClient = null;
const collectionStore = createJsonStore({ prefix: 'portal', getBucket: getGcsBucket, getDirectory: getDataDir, bypassCache: true });
const withLock = collectionStore.run;
const legacyApplicationStore = createJsonStore({ prefix: 'portal', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'portal'),
    path.join(tmpdir(), 'gsdd-portal-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      // Try next directory
    }
  }
  return path.join(tmpdir(), 'gsdd-portal-data');
}

function getGcsBucket() {
  const bucketName = process.env.GALLERY_BUCKET;
  if (typeof bucketName !== 'string' || bucketName.trim().length === 0) return null;
  try {
    if (!cachedGcsClient) cachedGcsClient = new Storage();
    return cachedGcsClient.bucket(bucketName.trim());
  } catch {
    return null;
  }
}

const legacyMemberStore = createJsonStore({
  prefix: 'membership-suite', getBucket: getGcsBucket,
  getDirectory: () => {
    const base = process.env.MEMBERSHIP_DATA_DIR || process.env.PORTAL_DATA_DIR || process.env.ADMIN_DATA_DIR;
    const dir = base ? (base.endsWith('membership-suite') ? base : path.join(base, 'membership-suite')) : path.join(process.cwd(), '.data', 'membership-suite');
    mkdirSync(dir, { recursive: true });
    return dir;
  },
});

function normalizeMember(record) {
  const status = record.accountStatus || record.status || 'Active';
  return {
    fatherSpouse: '', address: '', bio: '', avatar: '', activities: [], certificates: [], messages: [], notifications: {},
    feeAmount: record.membershipFee ?? 1200, feeType: 'Annual', feeStatus: ['Paid', 'Free'].includes(record.paymentStatus) ? 'Paid' : 'Pending',
    category: 'General Member', designation: 'General Member', ...record,
    phone: record.phone || record.mobile || '', regNo: record.regNo || record.id,
    joinDate: record.joinDate || record.joinedAt, status, accountStatus: status, tokenVersion: record.tokenVersion || 1,
  };
}

const membershipPlans = {
  'life-member': { category: 'Life Member', fee: 11000 },
  'executive-member': { category: 'Executive Member', fee: 1200 },
  'core-member': { category: 'Core Member', fee: 1200 },
  'volunteer-member': { category: 'Active Volunteer', fee: 500 },
};

function membershipApplicationAccount(record, accountStatus = 'Pending') {
  const plan = membershipPlans[record.tier] || membershipPlans['executive-member'];
  return normalizeMember({
    ...record,
    id: record.appId,
    regNo: record.appId,
    category: plan.category,
    feeAmount: plan.fee,
    feeType: record.tier === 'life-member' ? 'Life' : 'Annual',
    feeStatus: 'Pending',
    paymentStatus: 'Pending',
    accountStatus,
    addedBy: 'Membership Plan Application',
    joinedAt: String(record.createdAt || '').slice(0, 10),
    verified: false,
  });
}

async function readMemberRecords() {
  return collectionStore.run('members', async () => {
    await legacyMemberStore.run('members-ext', async () => {
      const members = await collectionStore.read('members', buildInitialMembers);
      const legacy = await legacyMemberStore.read('members-ext', () => []);
      const pending = legacy.filter(m => !m.migratedToPortal);
      if (!pending.length) return;
      const designations = await legacyMemberStore.read('designations', () => []);
      for (const record of pending) {
        // Existing portal credentials always win over a duplicate public application.
        const current = members.find(m => m.email.toLowerCase() === record.email.toLowerCase());
        if (!current) {
          const trustedOfficeEntry = record.verified === true && record.addedBy === 'Admin Office';
          const fee = Number(designations.find(d => d.title === record.designation)?.feeRs ?? 500);
          members.push(normalizeMember(trustedOfficeEntry ? record : { ...record, membershipFee: fee, feeAmount: fee, feeStatus: 'Pending', paymentStatus: 'Pending', legacyReceiptNo: record.receiptNo || null, receiptNo: null }));
        }
      }
      await collectionStore.write('members', members);
      await legacyMemberStore.write('members-ext', legacy.map(m => ({ ...m, migratedToPortal: true })));
    });
    await legacyApplicationStore.run('membership-applications', async () => {
      const legacy = await legacyApplicationStore.read('membership-applications');
      const pending = legacy.filter(row => row.appId && row.email && !row.migratedToPortal);
      if (!pending.length) return;
      const members = await collectionStore.read('members', buildInitialMembers);
      for (const row of pending) {
        if (!members.some(member => member.email.toLowerCase() === row.email.toLowerCase())) {
          members.push(membershipApplicationAccount(row));
        }
        row.migratedToPortal = true;
      }
      await collectionStore.write('members', members);
      await legacyApplicationStore.write('membership-applications', legacy);
    });
    return collectionStore.read('members', buildInitialMembers);
  });
}

function legacyDomainStore(prefix, envName) {
  return createJsonStore({ prefix, getBucket: getGcsBucket, getDirectory: () => {
    const base = process.env[envName] || process.env.PORTAL_DATA_DIR || process.env.ADMIN_DATA_DIR;
    const dir = base ? (base.endsWith(prefix) ? base : path.join(base, prefix)) : path.join(process.cwd(), '.data', prefix);
    mkdirSync(dir, { recursive: true });
    return dir;
  } });
}
const legacyFinanceStore = legacyDomainStore('finance', 'FINANCE_DATA_DIR');
const legacySupportStore = legacyDomainStore('support', 'SUPPORT_DATA_DIR');

async function readMergedCollection(name, seed, legacy, legacyName) {
  return collectionStore.run(name, async () => {
    await legacy.run(legacyName, async () => {
      const current = await collectionStore.read(name, seed);
      let old = await legacy.read(legacyName, () => []);
      if (name === 'donations') {
        const sessions = await legacy.read('gateway-sessions', () => []);
        const simulated = new Set(sessions.filter(session => session.status === 'Completed' && session.txRef).map(session => session.txRef));
        old = old.map(row => simulated.has(row.utr) ? { ...row, isSandbox: true } : row);
      }
      const pending = old.filter(r => !r.migratedToPortal);
      if (!pending.length) return;
      for (const row of pending) {
        if (current.some(r => (r.id || r.ticketId) === row.id)) continue;
        if (name === 'certificates' && row.isVerifiedOfficial === undefined) {
          const isDemoSample = row.isDemoSample || ['cert-ext-1', 'cert-ext-2'].includes(row.id);
          current.push({ ...row, isDemoSample, isVerifiedOfficial: row.status === 'Active' && !isDemoSample });
        } else {
          current.push(row);
        }
      }
      await collectionStore.write(name, current);
      await legacy.write(legacyName, old.map(r => ({ ...r, migratedToPortal: true })));
    });
    return collectionStore.read(name, seed);
  });
}

async function readCollection(name, seed) {
  if (name === 'members') return readMemberRecords();
  if (name === 'donations') return readMergedCollection(name, seed, legacyFinanceStore, 'donations');
  if (name === 'inquiries') return readMergedCollection(name, seed, legacySupportStore, 'enquiries');
  if (name === 'certificates') return readMergedCollection(name, seed, legacyMemberStore, 'certificates-ext');
  return collectionStore.read(name, seed);
}

export const donationRecordStore = {
  run: operation => collectionStore.run('donations', operation),
  read: () => readCollection('donations', buildInitialDonations),
  write: records => collectionStore.write('donations', records),
};
export const certificateRecordStore = {
  run: operation => collectionStore.run('certificates', operation),
  read: async () => (await readCollection('certificates', buildInitialCertificates)).map(r => ({ ...r,
    certNo: r.certNo || r.id, recipientName: r.recipientName || r.recipient,
    issuedDate: r.issuedDate || r.date, kind: r.kind || (String(r.type).includes('Visitor') ? 'Visitor' : 'Member'),
    status: r.status === 'Verified' ? 'Active' : r.status,
  })),
  write: records => collectionStore.write('certificates', records),
};
export const enquiryRecordStore = {
  run: operation => collectionStore.run('inquiries', operation),
  read: async () => (await readCollection('inquiries', () => [])).map(r => ({
    ...r, id: r.id || r.ticketId, subject: r.subject || r.topic,
    status: r.status === 'Open' ? 'new' : r.status,
  })),
  write: records => collectionStore.write('inquiries', records),
};

export const memberAccountStore = {
  run: operation => collectionStore.run('members', operation),
  read: async () => (await readMemberRecords()).map(m => ({
    ...normalizeMember(m), mobile: m.phone || m.mobile || '', joinedAt: m.joinedAt || m.joinDate,
    membershipFee: m.membershipFee ?? m.feeAmount ?? 0,
    paymentStatus: m.paymentStatus || (m.feeStatus === 'Paid' ? 'Paid' : 'Pending'),
  })),
  write: members => collectionStore.write('members', members.map(normalizeMember)),
};
export const portalRecordStore = collectionStore;
export const readPortalRecords = (name) => readCollection(name, () => []);
const writeCollection = collectionStore.write;

function todayIso() {
  return new Date().toISOString().split('T')[0];
}

function isoDatePlusDays(days) {
  return new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
}

function isoDatePlusYears(years) {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().split('T')[0];
}

const SELF_REGISTRATION_DESIGNATIONS = new Set([
  'General Member',
  'Volunteer',
  'Student Member',
  'Supporter',
  'Associate Member',
]);

function safeSelfRegistrationDesignation(value) {
  const candidate = String(value || '').trim();
  return SELF_REGISTRATION_DESIGNATIONS.has(candidate) ? candidate : 'General Member';
}

function isDemoLoginBlocked(account) {
  return Boolean(account?.isDemoAccount)
    && process.env.NODE_ENV === 'production'
    && process.env.ENABLE_DEMO_SEED_DATA !== 'true';
}

function sanitizeMember(member) {
  if (!member) return null;
  const { passwordHash, ...safe } = member;
  return safe;
}

function sanitizeDonor(donor) {
  if (!donor) return null;
  const { passwordHash, ...safe } = donor;
  return safe;
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/[^0-9]/g, '');
}

function normalizeUtr(value) {
  return String(value || '').trim().toUpperCase();
}

function computeDonorTier(totalVerified) {
  if (totalVerified >= 50000) return 'Platinum Benefactor';
  if (totalVerified >= 25000) return 'Gold Patron';
  return 'Silver Donor';
}

// ---------------------------------------------------------------------------
// Initial Seed Factories (server-hashed passwords, official identifiers)
// ---------------------------------------------------------------------------

async function buildInitialMembers() {
  const demoHash1 = await hashPassword('password123');
  const demoHash2 = await hashPassword('password123');
  return [
    {
      id: 'GSDD-M-2026-001',
      name: 'Dr. Ramesh Kumar Sharma',
      fatherSpouse: 'Late K. N. Sharma',
      phone: '+91 98350 12345',
      email: 'ramesh.sharma@example.com',
      passwordHash: demoHash1,
      tokenVersion: 1,
      isDemoAccount: true,
      address: 'Raniganj Bazar, Araria, Bihar - 854334',
      designation: 'Patron',
      category: 'Life Member',
      feeType: 'Life (₹11,000)',
      feeAmount: 11000,
      feeStatus: 'Paid',
      status: 'Active',
      joinDate: '2026-01-10',
      validTill: 'Lifetime',
      bloodGroup: 'O+',
      avatar: '',
      bio: 'Senior medical advisor, patron and honorary founder trustee.',
      referralCode: 'RAMESH2026',
      referralCount: 14,
      activities: [
        { id: 'act-1', title: 'Raniganj Free Health Camp Screening', date: '2026-02-18', role: 'Lead Medical Advisor', status: 'Completed' },
        { id: 'act-2', title: 'Annual General Meeting 2026', date: '2026-01-25', role: 'Patron Speaker', status: 'Attended' },
        { id: 'act-3', title: 'Community Digital Health Orientation', date: '2026-03-01', role: 'Advisor', status: 'Completed' },
      ],
      certificates: [
        { id: 'cert-1', certNo: 'GSDD-M-2026-001', title: 'Official Life Membership Certificate', type: 'Membership Certificate', date: '2026-01-10', authority: 'Executive Body, GSDD' },
        { id: 'cert-2', certNo: 'GSDD-APT-2026-001', title: 'Appointment Letter - Chief Patron & Medical Advisor', type: 'Appointment Letter', date: '2026-01-15', authority: 'President, GSDD' },
        { id: 'cert-3', certNo: 'GSDD-ACH-2026-081', title: 'Certificate of Excellence & Humanitarian Service', type: 'Achievement Certificate', date: '2026-02-28', authority: 'President, GSDD' },
      ],
      notifications: {
        emailUpdates: true,
        whatsappUpdates: true,
        meetingAlerts: true,
        donationReceipts: true,
      },
      messages: [
        { id: 'msg-1', sender: 'Admin Office', text: 'Welcome Dr. Sharma to the GSDD Executive Board portal.', date: '2026-01-11', unread: false, deliveryStatus: 'delivered' },
        { id: 'msg-2', sender: 'General Secretary', text: 'Your quarterly healthcare initiative agenda has been approved.', date: '2026-02-20', unread: false, deliveryStatus: 'delivered' },
      ],
    },
    {
      id: 'GSDD-M-2026-002',
      name: 'Sunita Devi',
      fatherSpouse: 'Manoj Mandal',
      phone: '+91 94312 98765',
      email: 'sunita.devi@example.com',
      passwordHash: demoHash2,
      tokenVersion: 1,
      isDemoAccount: true,
      address: 'Ward No 4, Raniganj, Araria, Bihar - 854334',
      designation: 'Vice President',
      category: 'Executive Member',
      feeType: 'Annual (₹1,200)',
      feeAmount: 1200,
      feeStatus: 'Paid',
      status: 'Active',
      joinDate: '2026-01-15',
      validTill: isoDatePlusYears(1),
      bloodGroup: 'B+',
      avatar: '',
      bio: 'Leads grassroots women self-help groups and vocational training workshops.',
      referralCode: 'SUNITA2026',
      referralCount: 8,
      activities: [
        { id: 'act-1', title: 'Women Tailoring & Handicrafts Exhibition', date: '2026-02-22', role: 'Organizing Head', status: 'Completed' },
        { id: 'act-2', title: 'Self-Help Group Financial Literacy Drive', date: '2026-02-05', role: 'Trainer', status: 'Completed' },
      ],
      certificates: [
        { id: 'cert-1', certNo: 'GSDD-M-2026-002', title: 'Official Executive Membership Certificate', type: 'Membership Certificate', date: '2026-01-15', authority: 'Executive Body, GSDD' },
        { id: 'cert-2', certNo: 'GSDD-APT-2026-004', title: 'Appointment Letter - Vice President (Women Empowerment)', type: 'Appointment Letter', date: '2026-01-18', authority: 'President, GSDD' },
        { id: 'cert-3', certNo: 'GSDD-ACH-2026-082', title: 'Excellence Award in Community Mobilization', type: 'Achievement Certificate', date: '2026-03-02', authority: 'President, GSDD' },
      ],
      notifications: {
        emailUpdates: true,
        whatsappUpdates: true,
        meetingAlerts: true,
        donationReceipts: true,
      },
      messages: [
        { id: 'msg-1', sender: 'President', text: 'Thank you for successfully leading the Raniganj women workshop.', date: '2026-02-23', unread: false, deliveryStatus: 'delivered' },
      ],
    },
  ];
}

async function buildInitialDonors() {
  const demoHash1 = await hashPassword('password123');
  const demoHash2 = await hashPassword('password123');
  return [
    {
      id: 'GSDD-D-2026-101',
      name: 'Rajesh Patel',
      email: 'rajesh.patel@example.com',
      passwordHash: demoHash1,
      tokenVersion: 1,
      isDemoAccount: true,
      phone: '+91 98765 43210',
      pan: 'ABCDE1234F',
      city: 'Kolkata',
      state: 'West Bengal',
      pin: '700001',
      address: '42 Park Street, 3rd Floor, Kolkata',
      tier: 'Gold Patron',
      totalDonated: 38500,
      donationCount: 6,
      joinDate: '15 Jan 2025',
      profileBio: 'Passionate advocate for rural youth education, hygiene camps, and vocational skilling in Eastern India.',
      notifications: {
        emailReceipts: true,
        whatsappAlerts: true,
        monthlyReminders: true,
        quarterlyReports: true,
      },
      dispatchLog: [],
      certificates: [
        {
          id: 'GSDD-CERT-DONOR-2026-089',
          title: 'Patron Philanthropist Affiliation Certificate',
          category: 'Gold Category Benefactor',
          issueDate: '26 January 2026',
          authorizedBy: 'Executive Governing Board, GSDD Foundation',
          signatoryTitle: 'General Secretary & Founder Director',
          description: 'Sample recognition entry for demo donor profile.',
          isDemoSample: true,
        },
      ],
    },
    {
      id: 'GSDD-D-2026-102',
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      passwordHash: demoHash2,
      tokenVersion: 1,
      isDemoAccount: true,
      phone: '+91 94340 12345',
      pan: 'PQRSX9876K',
      city: 'Asansol',
      state: 'West Bengal',
      pin: '713301',
      address: '18 Station Road, Ushagram, Asansol',
      tier: 'Silver Donor',
      totalDonated: 12000,
      donationCount: 3,
      joinDate: '10 Feb 2026',
      profileBio: 'Dedicated to girls education, STEM learning scholarships, and skill building for marginalized children.',
      notifications: {
        emailReceipts: true,
        whatsappAlerts: true,
        monthlyReminders: false,
        quarterlyReports: true,
      },
      dispatchLog: [],
      certificates: [
        {
          id: 'GSDD-CERT-DONOR-2026-092',
          title: 'Community Builder Donor Certificate',
          category: 'Silver Benefactor',
          issueDate: '15 February 2026',
          authorizedBy: 'Board of Trustees, GSDD Foundation',
          signatoryTitle: 'President & Founder Director',
          description: 'Sample recognition entry for demo donor profile.',
          isDemoSample: true,
        },
      ],
    },
  ];
}

async function buildInitialDonations() {
  return [
    {
      id: 'don-seed-1042',
      trackingId: 'TRK-GSDD-1042',
      receiptNo: 'GSDD-REC-2026-1042',
      source: 'member',
      memberId: 'GSDD-M-2026-001',
      donorId: null,
      donorName: 'Dr. Ramesh Kumar Sharma',
      email: 'ramesh.sharma@example.com',
      pan: 'ABCPS1234D',
      amount: 25000,
      date: '2026-03-02',
      program: 'Rural Health & Medicine Fund',
      method: 'UPI',
      utr: 'UPI/60411299841',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-1015',
      trackingId: 'TRK-GSDD-1015',
      receiptNo: 'GSDD-REC-2026-1015',
      source: 'member',
      memberId: 'GSDD-M-2026-001',
      donorId: null,
      donorName: 'Dr. Ramesh Kumar Sharma',
      email: 'ramesh.sharma@example.com',
      pan: 'ABCPS1234D',
      amount: 11000,
      date: '2026-01-10',
      program: 'Life Patron Corpus Fund',
      method: 'NEFT',
      utr: 'NEFT/SBI1094821',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-1033',
      trackingId: 'TRK-GSDD-1033',
      receiptNo: 'GSDD-REC-2026-1033',
      source: 'member',
      memberId: 'GSDD-M-2026-002',
      donorId: null,
      donorName: 'Sunita Devi',
      email: 'sunita.devi@example.com',
      pan: '',
      amount: 5000,
      date: '2026-02-14',
      program: 'Women Livelihood Equipment',
      method: 'UPI',
      utr: 'UPI/604558912',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-4401',
      trackingId: 'TRK-GSDD-4401',
      receiptNo: 'GSDD-REC-2026-4401',
      source: 'donor',
      memberId: null,
      donorId: 'GSDD-D-2026-101',
      donorName: 'Rajesh Patel',
      email: 'rajesh.patel@example.com',
      pan: 'ABCDE1234F',
      amount: 2500,
      date: '2026-03-01',
      program: 'Rural Healthcare & Mobile Health Units',
      method: 'UPI',
      utr: 'UPI/384910294821',
      frequency: 'monthly',
      type: 'Recurring Monthly',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-3982',
      trackingId: 'TRK-GSDD-3982',
      receiptNo: 'GSDD-REC-2026-3982',
      source: 'donor',
      memberId: null,
      donorId: 'GSDD-D-2026-101',
      donorName: 'Rajesh Patel',
      email: 'rajesh.patel@example.com',
      pan: 'ABCDE1234F',
      amount: 2500,
      date: '2026-02-01',
      program: 'Rural Healthcare & Mobile Health Units',
      method: 'UPI',
      utr: 'UPI/375820194820',
      frequency: 'monthly',
      type: 'Recurring Monthly',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-3105',
      trackingId: 'TRK-GSDD-3105',
      receiptNo: 'GSDD-REC-2026-3105',
      source: 'donor',
      memberId: null,
      donorId: 'GSDD-D-2026-101',
      donorName: 'Rajesh Patel',
      email: 'rajesh.patel@example.com',
      pan: 'ABCDE1234F',
      amount: 15000,
      date: '2026-01-12',
      program: 'Child Education & Digital Literacy',
      method: 'Bank Transfer (NEFT)',
      utr: 'NEFT/SBIN26011299834',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-4120',
      trackingId: 'TRK-GSDD-4120',
      receiptNo: 'GSDD-REC-2026-4120',
      source: 'donor',
      memberId: null,
      donorId: 'GSDD-D-2026-102',
      donorName: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      pan: 'PQRSX9876K',
      amount: 5000,
      date: '2026-02-14',
      program: 'Child Education & Digital Literacy',
      method: 'UPI',
      utr: 'UPI/382910482019',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
    {
      id: 'don-seed-1041',
      trackingId: 'TRK-GSDD-1041',
      receiptNo: 'GSDD-REC-2026-1041',
      source: 'visitor',
      memberId: null,
      donorId: null,
      donorName: 'Meera Textiles Foundation',
      email: 'csr@meerafoundation.example',
      pan: 'AABCM9876E',
      amount: 100000,
      date: '2026-02-26',
      program: 'Skill Development & Digital Labs',
      method: 'Bank Transfer (NEFT)',
      utr: 'NEFT/HDFC26022601928',
      frequency: 'one-time',
      type: 'One-Time Donation',
      status: 'Verified',
      receipt80gIssued: true,
      taxDeductible: true,
      isDemoSample: true,
    },
  ];
}

async function buildInitialSubscriptions() {
  return [
    {
      id: 'GSDD-SUB-8812',
      donorId: 'GSDD-D-2026-101',
      program: 'Rural Healthcare & Mobile Health Units',
      amount: 2500,
      billingDay: '1st of every month',
      nextDeduction: isoDatePlusDays(30),
      paymentMethod: 'Demo Mandate (UPI Autopay Simulation)',
      status: 'Active',
      startDate: '2026-02-01',
      durationMonths: 12,
      completedDeductions: 2,
      totalRecurringPaid: 5000,
      isDemoMandate: true,
      deductionCycles: [],
    },
  ];
}

async function buildInitialCertificates() {
  return [
    {
      id: 'GSDD-ACH-2026-081',
      type: 'Certificate of Excellence & Achievement',
      recipient: 'Kavita Kumari (Volunteer Instructor)',
      email: 'kavita.kumari@example.com',
      organization: 'GSDD Foundation Volunteer Cohort',
      date: '2026-02-28',
      purpose: 'Outstanding contribution in conducting 60 days of free digital literacy workshops for rural girls in Raniganj.',
      authority: 'Manoj Kumar Bishwas (Founder / CEO), GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-081',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
    {
      id: 'GSDD-ACH-2026-082',
      type: 'Certificate of Community Impact',
      recipient: 'Manoj Kumar Mandal (Community Organizer)',
      email: 'manoj.mandal@example.com',
      organization: 'GSDD Foundation Health Outreach',
      date: '2026-03-02',
      purpose: 'Exemplary leadership in mobilizing 350+ villagers for blood donation and health screening camps.',
      authority: 'Arvind Kumar (Founder / MD), GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-082',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
    {
      id: 'GSDD-VIS-2026-015',
      type: 'Visitor Certificate of Honor & Appreciation',
      recipient: 'Shri Anand Prakash IAS (Retd.)',
      email: 'anand.prakash@example.com',
      organization: 'Policy Advisory Delegate',
      date: '2026-02-15',
      purpose: 'Chief Guest at Annual Skill Development Conclave 2026, Raniganj.',
      authority: 'Governing Board, GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-VIS-015',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
    {
      id: 'GSDD-VIS-2026-016',
      type: 'Distinguished Visitor Certificate',
      recipient: 'Dr. Neha Srivastava (CSR Delegate)',
      email: 'neha.srivastava@example.com',
      organization: 'CSR Assessment Panel',
      date: '2026-02-20',
      purpose: 'Field assessment visit to Raniganj Community Skill Centers.',
      authority: 'Governing Board, GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-VIS-016',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
    {
      id: 'GSDD-APT-2026-001',
      type: 'Official Foundation Appointment Letter',
      recipient: 'Rajesh Verma (Block Education Officer, Raniganj)',
      email: 'rajesh.verma@example.com',
      organization: 'GSDD Foundation District Committee',
      date: '2026-03-05',
      purpose: 'Discussion on digital literacy batch expansion across 5 government schools in Raniganj block.',
      authority: 'Governing Council, GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-APT-001',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
    {
      id: 'GSDD-APT-2026-002',
      type: 'Official Foundation Appointment Letter',
      recipient: 'Priya Darshini (CSR Lead, TechCare Solutions)',
      email: 'priya.darshini@example.com',
      organization: 'TechCare Solutions',
      date: '2026-03-08',
      purpose: 'Corporate Social Responsibility partnership for solar-powered computer labs in rural centers.',
      authority: 'Governing Council, GSDD Foundation',
      verificationCode: 'VERIFIED-GSDD-SEC8-APT-002',
      status: 'Verified',
      isVerifiedOfficial: true,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
    },
  ];
}

// ---------------------------------------------------------------------------
// Member Operations
// ---------------------------------------------------------------------------

export async function registerMemberAccount(input, { requireApproval = true } = {}) {
  const name = String(input?.name || '').trim();
  const fatherSpouse = String(input?.fatherSpouse || '').trim();
  const email = String(input?.email || '').trim().toLowerCase();
  const phone = String(input?.phone || '').trim();
  const password = String(input?.password || '');
  const category = String(input?.category || 'Executive Member').trim();
  // Public self-registration can never claim privileged designations.
  const designation = safeSelfRegistrationDesignation(input?.designation);
  const bloodGroup = String(input?.bloodGroup || 'O+').trim();
  const gender = String(input?.gender || 'Male').trim();
  const address = String(input?.address || '').trim();

  if (!name || !email || !phone || !address) {
    return { ok: false, status: 400, error: 'Name, email, phone, and address are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Enter a valid email address.' };
  }
  if (password.length < 8 || password.length > 1024) {
    return { ok: false, status: 400, error: 'Password must be at least 8 characters long.' };
  }

  const passwordHash = await hashPassword(password);

  return withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    if (members.some((m) => m.email.toLowerCase() === email)) {
      return { ok: false, status: 409, error: 'An account with this email is already registered.' };
    }

    const newId = `GSDD-M-2026-${randomBytes(3).toString('hex').toUpperCase()}`;
    const feeAmount = category === 'Life Member' ? 11000 : 1200;
    const feeType = category === 'Life Member' ? 'Life (₹11,000)' : 'Annual (₹1,200)';
    const firstWord = (name.split(/\s+/)[0] || 'MEMBER').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'MEMBER';

    const newMember = {
      id: newId,
      name,
      fatherSpouse,
      phone,
      email,
      passwordHash,
      tokenVersion: 1,
      isDemoAccount: false,
      address,
      designation,
      category,
      feeType,
      feeAmount,
      feeStatus: 'Pending',
      status: requireApproval ? 'Pending' : 'Active',
      joinDate: todayIso(),
      validTill: category === 'Life Member' ? 'Lifetime' : isoDatePlusYears(1),
      bloodGroup,
      gender,
      avatar: '',
      bio: `Registered ${designation} of GSDD Foundation.`,
      referralCode: `${firstWord}2026`,
      referralCount: 0,
      activities: [
        { id: `act-${randomUUID().slice(0, 8)}`, title: 'Foundation Membership Registration', date: todayIso(), role: designation, status: 'Registered' },
      ],
      certificates: [],
      notifications: {
        emailUpdates: true,
        whatsappUpdates: true,
        meetingAlerts: true,
        donationReceipts: true,
      },
      messages: [
        {
          id: `msg-${randomUUID().slice(0, 8)}`,
          sender: 'Welcome Desk',
          text: 'Welcome to GSDD Foundation! Your membership account is registered. Complete fee reconciliation to unlock official certificates and fee receipts.',
          date: todayIso(),
          unread: true,
          deliveryStatus: 'delivered',
        },
      ],
    };

    members.push(newMember);
    await writeCollection('members', members);
    return { ok: true, status: 201, member: sanitizeMember(newMember) };
  });
}

export async function authenticateMemberAccount(identifier, password) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanDigits = normalizePhoneDigits(identifier);
  if (!cleanId || typeof password !== 'string' || !password) {
    await verifyPassword(password || 'dummy', '');
    return null;
  }

  const members = await readCollection('members', buildInitialMembers);
  const found = members.find((m) => {
    const emailMatch = (m.email || '').toLowerCase() === cleanId;
    const idMatch = (m.id || '').toLowerCase() === cleanId;
    const phoneMatch = cleanDigits.length >= 8 && normalizePhoneDigits(m.phone) === cleanDigits;
    return emailMatch || idMatch || phoneMatch;
  });

  const valid = await verifyPassword(password, found ? found.passwordHash : '');
  if (!found || !valid || !['Active'].includes(found.accountStatus || found.status)) return null;
  if (isDemoLoginBlocked(found)) return null;
  return sanitizeMember(found);
}

export async function applyMembershipFeeStatuses(members, feePayments) {
  const payments = feePayments || await readCollection('fee-payments', () => []);
  const paymentsByMember = new Map();
  for (const payment of payments) {
    const rows = paymentsByMember.get(payment.memberId) || [];
    rows.push(payment);
    paymentsByMember.set(payment.memberId, rows);
  }
  return members.map(member => {
    const rows = paymentsByMember.get(member.id) || [];
    const verified = rows.find(payment => payment.status === 'Verified');
    const staffPaid = member.addedBy === 'Admin Office' && member.verified &&
      ['Paid', 'Free'].includes(member.paymentStatus);
    const feeStatus = verified || staffPaid ? 'Paid'
      : rows.some(payment => payment.status === 'Pending Verification') ? 'Pending Verification'
      : rows.length ? 'Pending' : member.feeStatus || 'Pending';
    const paymentStatus = staffPaid && member.paymentStatus === 'Free' ? 'Free' : feeStatus;
    const receiptNo = verified?.receiptNo || (staffPaid && paymentStatus !== 'Free' ? member.receiptNo : null);
    return { ...member, feeStatus, paymentStatus, receiptNo, feeReceiptDate: verified?.verifiedAt || member.joinDate };
  });
}

export async function getMemberWorkspace(memberId) {
  const members = await readCollection('members', buildInitialMembers);
  const found = members.find((m) => m.id === memberId);
  if (!found) return null;

  const donations = await readCollection('donations', buildInitialDonations);
  const feePayments = await readCollection('fee-payments', async () => []);

  const memberDonations = donations.filter(
    (d) => !d.isSandbox && (d.memberId === memberId || (d.source === 'member' && d.email.toLowerCase() === found.email.toLowerCase()))
  );
  const memberFees = feePayments.filter((p) => p.memberId === memberId);
  const [profile] = await applyMembershipFeeStatuses([found], memberFees);

  return {
    ...sanitizeMember(profile),
    donations: memberDonations,
    feePayments: memberFees,
    certificates: [...(found.certificates || []), ...(await readCollection('certificates', buildInitialCertificates)).filter(c => isOfficialCertificate(c) && (c.memberRegNo === (found.regNo || found.id) || c.memberId === found.id)).map(c => ({ ...c, id: c.certNo || c.id, recipient: c.recipient || c.recipientName, issueDate: c.date || c.issuedDate }))],
  };
}

export async function updateMemberProfile(memberId, patch, { allowPhotoUpdate = true } = {}) {
  return withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx === -1) return { ok: false, status: 404, error: 'Member not found' };

    const current = members[idx];
    const name = typeof patch?.name === 'string' && patch.name.trim() ? patch.name.trim().slice(0, 120) : current.name;
    const phone = typeof patch?.phone === 'string' && patch.phone.trim() ? patch.phone.trim().slice(0, 30) : current.phone;
    const address = typeof patch?.address === 'string' ? patch.address.trim().slice(0, 300) : current.address;
    const bio = typeof patch?.bio === 'string' ? patch.bio.trim().slice(0, 500) : current.bio;

    const photoSrc = allowPhotoUpdate && typeof patch?.photoSrc === 'string' && /^\/api\/members\/photo\/[A-Za-z0-9_.-]+\/$/.test(patch.photoSrc) ? patch.photoSrc : current.photoSrc;
    members[idx] = { ...current, name, phone, mobile: phone, address, bio, photoSrc };
    await writeCollection('members', members);
    return { ok: true, status: 200, member: await getMemberWorkspace(memberId) };
  });
}

export async function changeMemberPassword(memberId, currentPassword, newPassword) {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    return { ok: false, status: 400, error: 'Current password is required.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 1024) {
    return { ok: false, status: 400, error: 'New password must be at least 8 characters long.' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, status: 400, error: 'New password must differ from current password.' };
  }

  return withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx === -1) return { ok: false, status: 404, error: 'Member not found' };

    const valid = await verifyPassword(currentPassword, members[idx].passwordHash);
    if (!valid) {
      return { ok: false, status: 401, error: 'Current password does not match our records.' };
    }

    const newHash = await hashPassword(newPassword);
    members[idx] = {
      ...members[idx],
      passwordHash: newHash,
      tokenVersion: (members[idx].tokenVersion || 1) + 1,
    };
    await writeCollection('members', members);
    return { ok: true, status: 200, tokenVersion: members[idx].tokenVersion };
  });
}

export async function updateMemberNotifications(memberId, prefs) {
  return withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx === -1) return { ok: false, status: 404, error: 'Member not found' };

    const notifications = {
      emailUpdates: Boolean(prefs?.emailUpdates),
      whatsappUpdates: Boolean(prefs?.whatsappUpdates),
      meetingAlerts: Boolean(prefs?.meetingAlerts),
      donationReceipts: Boolean(prefs?.donationReceipts),
    };
    members[idx] = { ...members[idx], notifications };
    await writeCollection('members', members);
    return { ok: true, status: 200, notifications };
  });
}

export async function addMemberMessage(memberId, input) {
  const department = String(input?.department || 'General Admin Office').trim().slice(0, 120);
  const subject = String(input?.subject || '').trim().slice(0, 200);
  const text = String(input?.text || '').trim().slice(0, 2000);
  if (!subject || !text) {
    return { ok: false, status: 400, error: 'Subject and message content are required.' };
  }

  // Write first (email outside the lock so CAS retries never re-send).
  let memberNameForEmail = '';
  let memberEmailForEmail = '';
  const written = await withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx === -1) return { ok: false, status: 404, error: 'Member not found' };
    memberNameForEmail = members[idx].name;
    memberEmailForEmail = members[idx].email;

    const newMsg = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      sender: `You (To: ${department})`,
      department,
      subject,
      text,
      date: todayIso(),
      unread: false,
      deliveryStatus: 'pending',
      deliveryDetail: 'Dispatch pending',
    };

    members[idx] = {
      ...members[idx],
      messages: [newMsg, ...(members[idx].messages || [])],
    };
    await writeCollection('members', members);
    return { ok: true, status: 201, message: newMsg };
  });
  if (!written.ok) return written;

  const delivery = await dispatchNotification({
    channel: 'email',
    recipient: organization.email,
    subject: `[Member Message: ${department}] ${subject}`,
    text: `From: ${memberNameForEmail} (${memberId}, ${memberEmailForEmail})\n\n${text}`,
    metadata: { memberId, department },
  });

  let finalMessage = written.message;
  await withLock('members', async () => {
    const members = await readCollection('members', buildInitialMembers);
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx === -1) return;
    const messages = (members[idx].messages || []).map((m) =>
      m.id === written.message.id ? { ...m, deliveryStatus: delivery.status, deliveryDetail: delivery.detail } : m);
    members[idx] = { ...members[idx], messages };
    await writeCollection('members', members);
    finalMessage = messages.find((m) => m.id === written.message.id) || finalMessage;
  });
  return { ok: true, status: 201, message: finalMessage, delivery };
}

export async function submitMemberFeePayment(memberId, input) {
  const utr = normalizeUtr(input?.utr);
  const paymentMode = String(input?.paymentMode || 'UPI').trim().slice(0, 40);
  if (utr.length < 6 || utr.length > 80) {
    return { ok: false, status: 400, error: 'Enter a valid bank or UPI UTR reference (at least 6 characters).' };
  }

  const members = await readCollection('members', buildInitialMembers);
  const member = members.find((m) => m.id === memberId);
  if (!member) return { ok: false, status: 404, error: 'Member not found' };

  return withLock('fee-payments', async () => {
    const payments = await readCollection('fee-payments', async () => []);
    const [profile] = await applyMembershipFeeStatuses([member], payments);
    if (profile.feeStatus === 'Paid' || profile.feeStatus === 'Pending Verification') {
      return { ok: false, status: 409, error: 'This membership already has a paid or pending fee.' };
    }
    if (payments.some((p) => normalizeUtr(p.utr) === utr && p.status !== 'Rejected')) {
      return { ok: false, status: 409, error: 'This UTR / transaction reference has already been submitted.' };
    }

    const payment = {
      id: `FEE-${randomBytes(4).toString('hex').toUpperCase()}`,
      memberId: member.id,
      memberName: member.name,
      amount: Number(member.feeAmount ?? 1200),
      paymentMode,
      utr,
      status: 'Pending Verification',
      receiptIssued: false,
      receiptNo: null,
      submittedAt: new Date().toISOString(),
      verifiedAt: null,
      verifiedBy: null,
    };
    payments.unshift(payment);
    await writeCollection('fee-payments', payments);

    return { ok: true, status: 201, payment };
  });
}

// ---------------------------------------------------------------------------
// Donor Operations
// ---------------------------------------------------------------------------

export async function registerDonorAccount(input) {
  const name = String(input?.name || '').trim();
  const email = String(input?.email || '').trim().toLowerCase();
  const phone = String(input?.phone || '').trim();
  const password = String(input?.password || '');
  const pan = String(input?.pan || '').trim().toUpperCase();
  const donorType = String(input?.donorType || 'Individual Donor').trim();
  const preferredProgram = String(input?.preferredProgram || 'Child Education & Digital Literacy').trim();
  const city = String(input?.city || '').trim();
  const state = String(input?.state || '').trim();
  const pin = String(input?.pin || '').trim();
  const address = String(input?.address || '').trim();
  const whatsappConsent = Boolean(input?.whatsappConsent);

  if (!name || !email || !phone || !address) {
    return { ok: false, status: 400, error: 'Name, email, phone, and address are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Enter a valid email address.' };
  }
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return { ok: false, status: 400, error: 'Please provide a valid 10-character PAN (e.g. ABCDE1234F).' };
  }
  if (password.length < 8 || password.length > 1024) {
    return { ok: false, status: 400, error: 'Password must be at least 8 characters long.' };
  }

  const passwordHash = await hashPassword(password);

  return withLock('donors', async () => {
    const donors = await readCollection('donors', buildInitialDonors);
    if (donors.some((d) => d.email.toLowerCase() === email)) {
      return { ok: false, status: 409, error: 'A donor account with this email is already registered.' };
    }

    const newId = `GSDD-D-2026-${randomBytes(3).toString('hex').toUpperCase()}`;
    const newDonor = {
      id: newId,
      name,
      email,
      passwordHash,
      tokenVersion: 1,
      isDemoAccount: false,
      phone,
      pan,
      donorType,
      preferredProgram,
      city,
      state,
      pin,
      address: `${address}${city ? `, ${city}` : ''}${state ? `, ${state}` : ''}${pin ? ` - ${pin}` : ''}`,
      tier: 'Silver Donor',
      totalDonated: 0,
      donationCount: 0,
      joinDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      profileBio: `Dedicated philanthropist supporting ${preferredProgram}.`,
      notifications: {
        emailReceipts: true,
        whatsappAlerts: whatsappConsent,
        monthlyReminders: true,
        quarterlyReports: true,
      },
      dispatchLog: [],
      certificates: [],
    };

    donors.push(newDonor);
    await writeCollection('donors', donors);
    return { ok: true, status: 201, donor: sanitizeDonor(newDonor) };
  });
}

export async function authenticateDonorAccount(identifier, password) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanDigits = normalizePhoneDigits(identifier);
  if (!cleanId || typeof password !== 'string' || !password) {
    await verifyPassword(password || 'dummy', '');
    return null;
  }

  const donors = await readCollection('donors', buildInitialDonors);
  const found = donors.find((d) => {
    const emailMatch = (d.email || '').toLowerCase() === cleanId;
    const idMatch = (d.id || '').toLowerCase() === cleanId;
    const phoneMatch = cleanDigits.length >= 8 && normalizePhoneDigits(d.phone) === cleanDigits;
    return emailMatch || idMatch || phoneMatch;
  });

  const valid = await verifyPassword(password, found ? found.passwordHash : '');
  if (!found || !valid) return null;
  if (isDemoLoginBlocked(found)) return null;
  return sanitizeDonor(found);
}

export async function getDonorWorkspace(donorId) {
  const donors = await readCollection('donors', buildInitialDonors);
  const found = donors.find((d) => d.id === donorId);
  if (!found) return null;

  const donations = await readCollection('donations', buildInitialDonations);
  const subscriptions = await readCollection('subscriptions', buildInitialSubscriptions);

  const donorDonations = donations.filter(
    (d) => !d.isSandbox && (d.donorId === donorId || (d.source === 'donor' && d.email.toLowerCase() === found.email.toLowerCase()))
  );
  const donorSubs = subscriptions.filter((s) => s.donorId === donorId);
  const verifiedDonations = donorDonations.filter((d) => d.status === 'Verified');
  const verifiedTotal = verifiedDonations.reduce((acc, d) => acc + Number(d.amount || 0), 0);

  return {
    ...sanitizeDonor(found),
    totalDonated: verifiedTotal,
    donationCount: verifiedDonations.length,
    tier: computeDonorTier(verifiedTotal),
    activeSubscriptions: donorSubs.filter((s) => s.status === 'Active').length,
    donations: donorDonations,
    subscriptions: donorSubs,
  };
}

export async function updateDonorProfile(donorId, patch) {
  const pan = typeof patch?.pan === 'string' ? patch.pan.trim().toUpperCase() : undefined;
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return { ok: false, status: 400, error: 'Enter a valid 10-character PAN number.' };
  }

  return withLock('donors', async () => {
    const donors = await readCollection('donors', buildInitialDonors);
    const idx = donors.findIndex((d) => d.id === donorId);
    if (idx === -1) return { ok: false, status: 404, error: 'Donor not found' };

    const current = donors[idx];
    donors[idx] = {
      ...current,
      name: typeof patch?.name === 'string' && patch.name.trim() ? patch.name.trim().slice(0, 120) : current.name,
      phone: typeof patch?.phone === 'string' && patch.phone.trim() ? patch.phone.trim().slice(0, 30) : current.phone,
      pan: pan !== undefined ? pan : current.pan,
      address: typeof patch?.address === 'string' ? patch.address.trim().slice(0, 300) : current.address,
      city: typeof patch?.city === 'string' ? patch.city.trim().slice(0, 80) : current.city,
      state: typeof patch?.state === 'string' ? patch.state.trim().slice(0, 80) : current.state,
      pin: typeof patch?.pin === 'string' ? patch.pin.trim().slice(0, 12) : current.pin,
      profileBio: typeof patch?.profileBio === 'string' ? patch.profileBio.trim().slice(0, 500) : current.profileBio,
    };
    await writeCollection('donors', donors);
    return { ok: true, status: 200, donor: await getDonorWorkspace(donorId) };
  });
}

export async function changeDonorPassword(donorId, currentPassword, newPassword) {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    return { ok: false, status: 400, error: 'Current password is required.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 1024) {
    return { ok: false, status: 400, error: 'New password must be at least 8 characters long.' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, status: 400, error: 'New password must differ from current password.' };
  }

  return withLock('donors', async () => {
    const donors = await readCollection('donors', buildInitialDonors);
    const idx = donors.findIndex((d) => d.id === donorId);
    if (idx === -1) return { ok: false, status: 404, error: 'Donor not found' };

    const valid = await verifyPassword(currentPassword, donors[idx].passwordHash);
    if (!valid) {
      return { ok: false, status: 401, error: 'Current password does not match our records.' };
    }

    const newHash = await hashPassword(newPassword);
    donors[idx] = {
      ...donors[idx],
      passwordHash: newHash,
      tokenVersion: (donors[idx].tokenVersion || 1) + 1,
    };
    await writeCollection('donors', donors);
    return { ok: true, status: 200, tokenVersion: donors[idx].tokenVersion };
  });
}

export async function createDonorSubscription(donorId, input) {
  const program = String(input?.program || 'Rural Healthcare & Mobile Health Units').trim().slice(0, 160);
  const amount = Number(input?.amount);
  const billingDay = String(input?.billingDay || '1st of every month').trim().slice(0, 60);
  const paymentMethod = String(input?.paymentMethod || 'Demo Mandate (UPI Autopay Simulation)').trim().slice(0, 80);
  const idempotencyKey = String(input?.idempotencyKey || '').trim().slice(0, 128);

  if (!Number.isFinite(amount) || amount < 500 || amount > 10000000) {
    return { ok: false, status: 400, error: 'Monthly pledge amount must be at least ₹500.' };
  }

  return withLock('subscriptions', async () => {
    const subs = await readCollection('subscriptions', buildInitialSubscriptions);
    if (idempotencyKey) {
      const existing = subs.find((s) => s.donorId === donorId && s.idempotencyKey === idempotencyKey);
      if (existing) {
        return { ok: true, status: 200, idempotentReplay: true, subscription: existing };
      }
    }
    const sub = {
      id: `GSDD-SUB-${randomBytes(3).toString('hex').toUpperCase()}`,
      donorId,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      program,
      amount: Math.round(amount),
      billingDay,
      nextDeduction: isoDatePlusDays(30),
      paymentMethod,
      status: 'Active',
      startDate: todayIso(),
      durationMonths: 12,
      completedDeductions: 0,
      totalRecurringPaid: 0,
      isDemoMandate: true,
      deductionCycles: [],
    };
    subs.unshift(sub);
    await writeCollection('subscriptions', subs);
    return { ok: true, status: 201, subscription: sub };
  });
}

export async function updateDonorSubscriptionStatus(donorId, subscriptionId, input) {
  const targetStatus = String(input?.status || '').trim();
  const reason = String(input?.reason || '').trim().slice(0, 300);
  if (!['Active', 'Paused', 'Cancelled'].includes(targetStatus)) {
    return { ok: false, status: 400, error: 'Status must be Active, Paused, or Cancelled.' };
  }

  return withLock('subscriptions', async () => {
    const subs = await readCollection('subscriptions', buildInitialSubscriptions);
    const idx = subs.findIndex((s) => s.id === subscriptionId && s.donorId === donorId);
    if (idx === -1) return { ok: false, status: 404, error: 'Subscription mandate not found.' };

    const current = subs[idx];
    if (current.status === 'Cancelled' && targetStatus !== 'Cancelled') {
      return { ok: false, status: 409, error: 'Cancelled mandates cannot be reactivated; create a new mandate instead.' };
    }

    subs[idx] = {
      ...current,
      status: targetStatus,
      cancelReason: targetStatus === 'Cancelled' ? reason || 'Cancelled by donor' : current.cancelReason,
      updatedAt: new Date().toISOString(),
    };
    await writeCollection('subscriptions', subs);
    return { ok: true, status: 200, subscription: subs[idx] };
  });
}

export async function processSubscriptionCycleDeduction(donorId, subscriptionId, idempotencyKey) {
  const cleanKey = String(idempotencyKey || '').trim().slice(0, 128);
  if (!cleanKey) {
    return { ok: false, status: 400, error: 'idempotencyKey is required for cycle deduction.' };
  }

  // Phase 1: claim the cycle under the subscriptions lock only. Never hold
  // subscriptions while acquiring donations (AB/BA deadlock against
  // reconcilePortalItem's donations -> subscriptions order).
  let claimed = null;
  const phase1 = await withLock('subscriptions', async () => {
    const subs = await readCollection('subscriptions', buildInitialSubscriptions);
    const idx = subs.findIndex((s) => s.id === subscriptionId && s.donorId === donorId);
    if (idx === -1) return { ok: false, status: 404, error: 'Subscription mandate not found.' };

    const sub = subs[idx];
    const existingCycle = (sub.deductionCycles || []).find((c) => c.idempotencyKey === cleanKey);
    if (existingCycle) {
      claimed = { cycle: existingCycle, subscription: sub, replay: true };
      return { ok: true, status: 200, idempotentReplay: true, cycle: existingCycle, subscription: sub };
    }
    if (sub.status !== 'Active') {
      return { ok: false, status: 409, error: `Cannot process deduction when mandate status is ${sub.status}.` };
    }

    const donors = await readCollection('donors', buildInitialDonors);
    const donor = donors.find((d) => d.id === donorId);
    if (!donor) return { ok: false, status: 404, error: 'Donor not found.' };

    const trackingId = `TRK-CYCLE-${randomBytes(4).toString('hex').toUpperCase()}`;
    const cycleNumber = (sub.deductionCycles || []).length + 1;
    const cycleRecord = {
      cycleNumber,
      idempotencyKey: cleanKey,
      trackingId,
      amount: sub.amount,
      status: 'Pending Settlement',
      createdAt: new Date().toISOString(),
    };

    const updatedSub = {
      ...sub,
      deductionCycles: [cycleRecord, ...(sub.deductionCycles || [])],
    };
    subs[idx] = updatedSub;
    await writeCollection('subscriptions', subs);
    claimed = { cycle: cycleRecord, subscription: updatedSub, replay: false, donor, sub };
    return { ok: true, status: 201, idempotentReplay: false, cycle: cycleRecord, subscription: updatedSub };
  });
  if (!phase1.ok) return phase1;

  // Phase 2: insert the donation OUTSIDE the subscriptions lock, idempotent
  // by trackingId (also repairs a replay whose donation insert never landed).
  const trackingId = claimed.cycle.trackingId;
  const subForDonation = claimed.sub || claimed.subscription;
  let donorForDonation = claimed.donor;
  if (!donorForDonation) {
    const donors = await readCollection('donors', buildInitialDonors);
    donorForDonation = donors.find((d) => d.id === donorId);
  }
  if (donorForDonation) {
    await withLock('donations', async () => {
      const donations = await readCollection('donations', buildInitialDonations);
      if (donations.some((d) => d.trackingId === trackingId)) return;
      donations.unshift({
        id: `don-${randomUUID().slice(0, 8)}`,
        trackingId,
        receiptNo: null,
        source: 'donor_recurring_demo',
        memberId: null,
        donorId: donorForDonation.id,
        donorName: donorForDonation.name,
        email: donorForDonation.email,
        pan: donorForDonation.pan || '',
        amount: subForDonation.amount,
        date: todayIso(),
        program: subForDonation.program,
        method: subForDonation.paymentMethod,
        utr: `DEMO-CYCLE-${trackingId}`,
        frequency: 'monthly',
        type: 'Demo Mandate Cycle (Pending Settlement)',
        status: 'Pending Settlement',
        receipt80gIssued: false,
        taxDeductible: false,
        isDemoSample: true,
        subscriptionId: subForDonation.id,
      });
      await writeCollection('donations', donations);
    });
  }

  return phase1;
}

export async function updateDonorNotificationsAndDispatch(donorId, input) {
  if (input?.action === 'test_dispatch') {
    const channel = input?.channel === 'whatsapp' ? 'whatsapp' : 'email';
    let dispatchRecipient = null;
    let dispatchName = '';
    let pendingLogId = null;
    const written = await withLock('donors', async () => {
      const donors = await readCollection('donors', buildInitialDonors);
      const idx = donors.findIndex((d) => d.id === donorId);
      if (idx === -1) return { ok: false, status: 404, error: 'Donor not found' };
      const current = donors[idx];
      dispatchRecipient = channel === 'email' ? current.email : current.phone;
      dispatchName = current.name;
      pendingLogId = `LOG-${randomBytes(3).toString('hex').toUpperCase()}`;
      const logEntry = {
        id: pendingLogId,
        channel: channel === 'email' ? 'Email' : 'WhatsApp',
        recipient: dispatchRecipient,
        status: 'pending',
        delivered: false,
        detail: 'Dispatch pending',
        timestamp: new Date().toISOString(),
      };
      const dispatchLog = [logEntry, ...(current.dispatchLog || [])].slice(0, 25);
      donors[idx] = { ...current, dispatchLog };
      await writeCollection('donors', donors);
      return { ok: true, status: 200, dispatchLog };
    });
    if (!written.ok) return written;

    const delivery = await dispatchNotification({
      channel,
      recipient: dispatchRecipient,
      subject: 'GSDD Foundation Donor Notification Test',
      text: `Notification channel verification for ${dispatchName} (${donorId}).`,
      metadata: { donorId },
    });

    let finalLogEntry = null;
    let finalDispatchLog = written.dispatchLog;
    await withLock('donors', async () => {
      const donors = await readCollection('donors', buildInitialDonors);
      const idx = donors.findIndex((d) => d.id === donorId);
      if (idx === -1) return;
      const dispatchLog = (donors[idx].dispatchLog || []).map((entry) =>
        entry.id === pendingLogId
          ? { ...entry, status: delivery.status, delivered: delivery.delivered, detail: delivery.detail, timestamp: delivery.timestamp }
          : entry);
      donors[idx] = { ...donors[idx], dispatchLog };
      await writeCollection('donors', donors);
      finalDispatchLog = dispatchLog;
      finalLogEntry = dispatchLog.find((e) => e.id === pendingLogId) || null;
    });
    return { ok: true, status: 200, delivery, logEntry: finalLogEntry, dispatchLog: finalDispatchLog };
  }

  return withLock('donors', async () => {
    const donors = await readCollection('donors', buildInitialDonors);
    const idx = donors.findIndex((d) => d.id === donorId);
    if (idx === -1) return { ok: false, status: 404, error: 'Donor not found' };

    const notifications = {
      emailReceipts: Boolean(input?.emailReceipts),
      whatsappAlerts: Boolean(input?.whatsappAlerts),
      monthlyReminders: Boolean(input?.monthlyReminders),
      quarterlyReports: Boolean(input?.quarterlyReports),
    };
    donors[idx] = { ...donors[idx], notifications };
    await writeCollection('donors', donors);
    return { ok: true, status: 200, notifications };
  });
}

// ---------------------------------------------------------------------------
// Donations (Visitor, Member, Donor)
// ---------------------------------------------------------------------------

export async function createPendingDonation(input) {
  const source = String(input?.source || 'visitor').trim();
  const memberId = input?.memberId || null;
  const donorId = input?.donorId || null;
  const donorName = String(input?.donorName || '').trim().slice(0, 140);
  const email = String(input?.email || '').trim().toLowerCase().slice(0, 254);
  const phone = String(input?.phone || '').trim().slice(0, 30);
  const pan = String(input?.pan || '').trim().toUpperCase().slice(0, 10);
  const amount = Number(input?.amount);
  const frequency = input?.frequency === 'monthly' ? 'monthly' : 'one-time';
  const program = String(input?.program || input?.purpose || 'General Welfare').trim().slice(0, 160);
  const method = String(input?.method || input?.paymentMode || 'UPI').trim().slice(0, 60);
  const rawUtr = normalizeUtr(input?.utr);
  const cashNote = String(input?.cashNote || '').trim().slice(0, 200);

  if (!donorName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Donor name and a valid email address are required.' };
  }
  if (!Number.isFinite(amount) || amount < 100 || amount > 100000000) {
    return { ok: false, status: 400, error: 'Donation amount must be at least ₹100.' };
  }
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return { ok: false, status: 400, error: 'PAN must be 10 characters (e.g. ABCDE1234F).' };
  }

  const isCash = method.toLowerCase().includes('cash');
  if (!isCash && (rawUtr.length < 6 || rawUtr.length > 80)) {
    return { ok: false, status: 400, error: 'Please enter a valid UPI / Bank / Card transaction reference (minimum 6 characters).' };
  }
  if (isCash && !cashNote) {
    return { ok: false, status: 400, error: 'Please enter the office counter or executive name for cash deposit verification.' };
  }

  return withLock('donations', async () => {
    const donations = await readCollection('donations', buildInitialDonations);
    if (!isCash && donations.some((d) => normalizeUtr(d.utr) === rawUtr && d.status !== 'Rejected')) {
      return { ok: false, status: 409, error: 'This transaction UTR/reference has already been submitted.' };
    }

    const trackingId = `TRK-GSDD-${randomBytes(4).toString('hex').toUpperCase()}`;
    const record = {
      id: `don-${randomUUID().slice(0, 8)}`,
      trackingId,
      receiptNo: null,
      source,
      ...(input.campaignId ? { campaignId: input.campaignId, campaignLedgerTracked: true } : {}),
      memberId,
      donorId,
      donorName,
      email,
      phone,
      pan,
      amount: Math.round(amount),
      date: todayIso(),
      program,
      method,
      utr: isCash ? `CASH-PLEDGE-${trackingId}` : rawUtr,
      cashNote: isCash ? cashNote : '',
      frequency,
      type: isCash ? 'Cash Pledge (Pending Counter Verification)' : frequency === 'monthly' ? 'Recurring Pledge' : 'One-Time Donation',
      status: 'Pending Verification',
      receipt80gIssued: false,
      taxDeductible: false,
      createdAt: new Date().toISOString(),
      verifiedAt: null,
      verifiedBy: null,
    };

    donations.unshift(record);
    await writeCollection('donations', donations);
    return { ok: true, status: 201, donation: record };
  });
}

export async function lookupDonationStatus(trackingIdOrReceipt) {
  const q = String(trackingIdOrReceipt || '').trim().toUpperCase();
  if (!q) return null;
  const donations = await readCollection('donations', buildInitialDonations);
  const found = donations.find(
    (d) => (d.trackingId && d.trackingId.toUpperCase() === q) || (d.receiptNo && d.receiptNo.toUpperCase() === q)
  );
  if (!found) return null;
  return {
    trackingId: found.trackingId,
    receiptNo: found.receiptNo,
    donorName: found.donorName,
    amount: found.amount,
    program: found.program || found.purpose,
    method: found.method,
    date: found.date || found.createdAt?.slice(0, 10),
    status: found.status,
    receipt80gIssued: Boolean(found.receipt80gIssued),
    taxExemption: found.receipt80gIssued ? organization.tax80g : null,
  };
}

// ---------------------------------------------------------------------------
// Certificates, Inquiries & Membership Applications
// ---------------------------------------------------------------------------

export async function requestVisitorCertificate(input) {
  const recipient = String(input?.name || '').trim().slice(0, 120);
  const orgName = String(input?.organization || '').trim().slice(0, 120) || 'Independent Visitor';
  const email = String(input?.email || '').trim().toLowerCase().slice(0, 254);
  const phone = String(input?.phone || '').trim().slice(0, 30);
  const purpose = String(input?.purpose || '').trim().slice(0, 240);
  const visitDate = String(input?.date || '').trim().slice(0, 20);
  const comments = String(input?.comments || '').trim().slice(0, 300);

  if (!recipient || !purpose || !visitDate) {
    return { ok: false, status: 400, error: 'Full name, visit purpose, and date are required.' };
  }

  return withLock('certificates', async () => {
    const certs = await readCollection('certificates', buildInitialCertificates);
    const requestId = `GSDD-REQ-2026-${randomBytes(3).toString('hex').toUpperCase()}`;

    const record = {
      id: requestId,
      type: 'Visitor Certificate Request (Pending Staff Issuance)',
      recipient,
      email,
      phone,
      organization: orgName,
      date: visitDate,
      purpose,
      comments,
      authority: 'Pending GSDD Foundation Verification',
      verificationCode: null,
      status: 'Pending Staff Approval',
      isVerifiedOfficial: false,
      cin: organization.cin,
      darpan: organization.darpan,
      tax80g: organization.tax80g,
      createdAt: new Date().toISOString(),
    };

    certs.unshift(record);
    await writeCollection('certificates', certs);
    return { ok: true, status: 201, certificate: record };
  });
}

function isOfficialCertificate(certificate) {
  if (certificate.isDemoSample || certificate.isDemoRecord || ['cert-ext-1', 'cert-ext-2'].includes(certificate.id)) return false;
  const staffIssued = certificate.isVerifiedOfficial ?? Boolean(certificate.certNo && certificate.issuedBy && certificate.issuedDate);
  return staffIssued && ['Verified', 'Active'].includes(certificate.status);
}

export async function verifyDocumentCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase().slice(0, 100);
  if (!code) return { found: false, verified: false };

  const certs = await readCollection('certificates', buildInitialCertificates);
  const cert = certs.find(
    (c) =>
      (c.id && c.id.toUpperCase() === code) ||
      (c.certNo && c.certNo.toUpperCase() === code) ||
      (c.requestId && c.requestId.toUpperCase() === code) ||
      (c.verificationCode && c.verificationCode.toUpperCase() === code)
  );
  if (cert) {
    return {
      found: true,
      verified: isOfficialCertificate(cert),
      status: cert.status,
      document: {
        code: cert.certNo || cert.id,
        type: cert.type || `${cert.kind || 'Foundation'} Certificate`,
        recipient: cert.recipient || cert.recipientName,
        date: cert.date || cert.issuedDate,
        purpose: cert.purpose || cert.program,
        authority: cert.authority || cert.issuedBy,
        status: cert.status,
        isVerifiedOfficial: isOfficialCertificate(cert),
      },
    };
  }

  const donations = await readCollection('donations', buildInitialDonations);
  const donation = donations.find(
    (d) => (d.receiptNo && d.receiptNo.toUpperCase() === code) || (d.trackingId && d.trackingId.toUpperCase() === code)
  );
  if (donation) {
    const verified = !donation.isSandbox && !donation.isDemoSample && !donation.isDemoRecord && ['Verified', 'Success', 'Paid', 'Completed'].includes(donation.status) && Boolean(donation.receiptNo && donation.receipt80gIssued);
    return {
      found: true,
      verified,
      status: donation.status,
      document: {
        code: donation.receiptNo || donation.trackingId,
        type: verified ? 'Official 80G Donation Receipt' : 'Donation Submission (Unverified)',
        recipient: donation.donorName,
        date: donation.date || donation.createdAt?.slice(0, 10),
        purpose: `${donation.program || donation.purpose || 'Donation'} • Amount: ₹${Number(donation.amount).toLocaleString('en-IN')} • Status: ${donation.status}`,
        authority: organization.legalName,
        status: donation.status,
        isVerifiedOfficial: verified,
      },
    };
  }

  const members = await readCollection('members', buildInitialMembers);
  const member = members.find(m => [m.id, m.regNo].some(ref => ref?.toUpperCase() === code));
  if (member) {
    const [{ feeStatus }] = await applyMembershipFeeStatuses([member]);
    const verified = !member.isDemoAccount && member.status === 'Active' && feeStatus === 'Paid';
    return {
      found: true,
      verified,
      status: verified ? 'Verified' : `Member Status: ${member.status} (Fee: ${feeStatus})`,
      document: {
        code: member.regNo || member.id,
        type: 'Foundation Member ID',
        recipient: `${member.name} (${member.designation})`,
        date: member.joinDate,
        purpose: `${member.category} • Fee Status: ${feeStatus}`,
        authority: 'Executive Body, GSDD Foundation',
        status: member.status,
        isVerifiedOfficial: verified,
      },
    };
  }

  const internResult = await verifyInternshipCertificate(code);
  if (internResult.found && internResult.certificate) {
    const cert = internResult.certificate;
    const verified = Boolean(internResult.verified);
    return {
      found: true,
      verified,
      status: cert.status,
      document: {
        code: cert.certificateId || cert.referenceId,
        type: 'Foundation Internship Certificate',
        recipient: cert.internName,
        date: cert.issuedAt || 'Pending approval',
        purpose: cert.internshipTitle,
        authority: 'Governing Council, GSDD Foundation',
        status: cert.status,
        isVerifiedOfficial: verified,
      },
    };
  }

  return { found: false, verified: false };
}

export async function createInquiryTicket(input) {
  const name = String(input?.name || '').trim().slice(0, 120);
  const email = String(input?.email || '').trim().toLowerCase().slice(0, 254);
  const phone = String(input?.phone || '').trim().slice(0, 30);
  const topic = String(input?.topic || 'General enquiry').trim().slice(0, 100);
  const message = String(input?.message || '').trim().slice(0, 2000);

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
    return { ok: false, status: 400, error: 'Name, valid email, and message are required.' };
  }

  const written = await withLock('inquiries', async () => {
    const inquiries = await readCollection('inquiries', async () => []);
    const ticketId = `GSDD-ENQ-2026-${randomBytes(3).toString('hex').toUpperCase()}`;

    const ticket = {
      ticketId,
      name,
      email,
      phone: phone || 'Not provided',
      topic,
      message,
      status: 'Open',
      deliveryStatus: 'pending',
      createdAt: new Date().toISOString(),
    };
    inquiries.unshift(ticket);
    await writeCollection('inquiries', inquiries);
    return { ok: true, status: 201, ticket };
  });
  if (!written.ok) return written;

  const delivery = await dispatchNotification({
    channel: 'email',
    recipient: organization.email,
    subject: `Website Enquiry [${written.ticket.ticketId}]: ${topic}`,
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || 'Not provided'}\nTopic: ${topic}\n\n${message}`,
    metadata: { ticketId: written.ticket.ticketId },
  });

  let finalTicket = { ...written.ticket, deliveryStatus: delivery.status };
  await withLock('inquiries', async () => {
    const inquiries = await readCollection('inquiries', async () => []);
    const idx = inquiries.findIndex((t) => t.ticketId === written.ticket.ticketId);
    if (idx === -1) return;
    inquiries[idx] = { ...inquiries[idx], deliveryStatus: delivery.status };
    await writeCollection('inquiries', inquiries);
    finalTicket = inquiries[idx];
  });
  return { ok: true, status: 201, ticket: finalTicket, delivery };
}

export async function createMembershipApplication(input, { requireApproval = true } = {}) {
  const name = String(input?.name || '').trim().slice(0, 120);
  const fatherSpouse = String(input?.fatherSpouse || '').trim().slice(0, 120);
  const phone = String(input?.phone || '').trim().slice(0, 30);
  const email = String(input?.email || '').trim().toLowerCase().slice(0, 254);
  const tier = String(input?.tier || 'executive-member').trim().slice(0, 60);
  // Public self-registration can never claim privileged designations.
  const designation = safeSelfRegistrationDesignation(input?.designation);
  const address = String(input?.address || '').trim().slice(0, 300);
  const interest = String(input?.interest || '').trim().slice(0, 150);
  const bloodGroup = String(input?.bloodGroup || 'O+').trim().slice(0, 10);

  if (!name || !phone || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !address) {
    return { ok: false, status: 400, error: 'Name, phone, valid email, and address are required.' };
  }

  if (!Object.hasOwn(membershipPlans, tier)) {
    return { ok: false, status: 400, error: 'Choose an available membership plan.' };
  }
  const password = input?.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 1024) {
    return { ok: false, status: 400, error: 'Password must be 8 to 1024 characters.' };
  }
  const passwordHash = await hashPassword(password);

  return withLock('members', async () => {
    const members = await readMemberRecords();
    if (members.some(member => member.email.toLowerCase() === email)) {
      return { ok: false, status: 409, error: 'A member or application with this email already exists.' };
    }
    const appId = publicReference('GSDD-M-APP');
    const record = {
      appId,
      name,
      fatherSpouse,
      phone,
      email,
      tier,
      designation,
      address,
      interest,
      bloodGroup,
      status: requireApproval ? 'Pending Committee Review' : 'Active',
      appliedDate: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
      createdAt: new Date().toISOString(),
    };
    members.unshift(membershipApplicationAccount({ ...record, passwordHash }, requireApproval ? 'Pending' : 'Active'));
    await writeCollection('members', members);
    return { ok: true, status: 201, application: record };
  });
}

// ---------------------------------------------------------------------------
// Admin Reconciliation (Verify & Settle Donations, Fee Payments, Certificates)
// ---------------------------------------------------------------------------

export async function listPendingReconciliations({ feePayments: preloadedFeePayments } = {}) {
  const [donations, feePayments, certificates, inquiries] = await Promise.all([
    readCollection('donations', buildInitialDonations),
    preloadedFeePayments ? Promise.resolve(preloadedFeePayments) : readCollection('fee-payments', async () => []),
    readCollection('certificates', buildInitialCertificates),
    readCollection('inquiries', async () => []),
  ]);

  return {
    pendingDonations: donations.filter((d) => d.status === 'Pending Verification' || d.status === 'Pending Settlement'),
    pendingFeePayments: feePayments.filter((p) => p.status === 'Pending Verification'),
    pendingCertificates: certificates.filter((c) => c.status === 'Pending Staff Approval'),
    inquiries: inquiries.slice(0, 50),
  };
}

export async function reconcilePortalItem({ kind, id, action, adminUser = 'admin', bankRef = '', changes = null }) {
  const approve = action === 'approve';
  if (!['approve', 'reject'].includes(action) && !(kind === 'donation' && action === 'reopen')) {
    return { ok: false, status: 400, error: 'Invalid reconciliation action.' };
  }

  if (kind === 'donation') {
    return withLock('donations', async () => {
      const donations = await readCollection('donations', buildInitialDonations);
      const idx = donations.findIndex((d) => d.id === id || d.trackingId === id);
      if (idx === -1) return { ok: false, status: 404, error: 'Donation record not found' };

      const current = donations[idx];
      if (current.isSandbox || current.isDemoSample || current.isDemoRecord) return { ok: false, status: 400, error: 'Test records cannot be reconciled into real payments.' };
      const edited = { ...current, ...changes };
      if (changes?.utr && normalizeUtr(changes.utr) !== normalizeUtr(current.utr) &&
          donations.some((d, index) => index !== idx && normalizeUtr(d.utr) === normalizeUtr(changes.utr) && !['Rejected', 'Failed'].includes(d.status))) {
        return { ok: false, status: 409, error: 'This transaction reference has already been submitted.' };
      }
      const alreadyVerified = ['Verified', 'Success', 'Paid', 'Completed'].includes(current.status);
      if (approve) {
        if (alreadyVerified) {
          if (changes) {
            donations[idx] = edited;
            await writeCollection('donations', donations);
          }
          // Self-heal subscription cycle if a previous cross-collection write failed.
          if (current.subscriptionId) {
            await withLock('subscriptions', async () => {
              const subs = await readCollection('subscriptions', buildInitialSubscriptions);
              const sIdx = subs.findIndex((s) => s.id === current.subscriptionId);
              if (sIdx !== -1) {
                const sub = subs[sIdx];
                const targetCycle = (sub.deductionCycles || []).find((c) => c.trackingId === current.trackingId);
                if (targetCycle && targetCycle.status !== 'Verified') {
                  const cycles = (sub.deductionCycles || []).map((c) =>
                    c.trackingId === current.trackingId ? { ...c, status: 'Verified', receiptNo: donations[idx].receiptNo } : c
                  );
                  subs[sIdx] = {
                    ...sub,
                    completedDeductions: (sub.completedDeductions || 0) + 1,
                    totalRecurringPaid: (sub.totalRecurringPaid || 0) + Number(current.amount || 0),
                    deductionCycles: cycles,
                  };
                  await writeCollection('subscriptions', subs);
                }
              }
            });
          }
          return { ok: true, status: 200, donation: donations[idx] };
        }
        const receiptNo = current.receiptNo || `GSDD-REC-2026-${randomBytes(3).toString('hex').toUpperCase()}`;
        donations[idx] = {
          ...edited,
          status: 'Verified',
          receiptNo,
          receipt80gIssued: true,
          taxDeductible: true,
          bankRef: String(bankRef || edited.utr || '').trim().slice(0, 80),
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      } else {
        donations[idx] = {
          ...edited,
          status: action === 'reopen' ? 'Pending Verification' : 'Rejected',
          bankRef: null,
          receiptNo: null,
          receipt80gIssued: false,
          taxDeductible: false,
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      }
      await writeCollection('donations', donations);
      if (approve && current.subscriptionId) {
        await withLock('subscriptions', async () => {
          const subs = await readCollection('subscriptions', buildInitialSubscriptions);
          const sIdx = subs.findIndex((s) => s.id === current.subscriptionId);
          if (sIdx !== -1) {
            const sub = subs[sIdx];
            const targetCycle = (sub.deductionCycles || []).find((c) => c.trackingId === current.trackingId);
            if (!targetCycle || targetCycle.status !== 'Verified') {
              const cycles = (sub.deductionCycles || []).map((c) =>
                c.trackingId === current.trackingId ? { ...c, status: 'Verified', receiptNo: donations[idx].receiptNo } : c
              );
              subs[sIdx] = {
                ...sub,
                completedDeductions: (sub.completedDeductions || 0) + 1,
                totalRecurringPaid: (sub.totalRecurringPaid || 0) + Number(current.amount || 0),
                deductionCycles: cycles,
              };
              await writeCollection('subscriptions', subs);
            }
          }
        });
      }
      if (!approve && alreadyVerified && current.subscriptionId) {
        // Roll back the previously credited subscription cycle (idempotently).
        await withLock('subscriptions', async () => {
          const subs = await readCollection('subscriptions', buildInitialSubscriptions);
          const sIdx = subs.findIndex((s) => s.id === current.subscriptionId);
          if (sIdx !== -1) {
            const sub = subs[sIdx];
            const targetCycle = (sub.deductionCycles || []).find((c) => c.trackingId === current.trackingId);
            if (!targetCycle || targetCycle.status === 'Verified') {
              const cycleStatus = action === 'reopen' ? 'Pending Settlement' : 'Rejected';
              const cycles = (sub.deductionCycles || []).map((c) =>
                c.trackingId === current.trackingId ? { ...c, status: cycleStatus, receiptNo: null } : c
              );
              subs[sIdx] = {
                ...sub,
                completedDeductions: Math.max(0, (sub.completedDeductions || 0) - 1),
                totalRecurringPaid: Math.max(0, (sub.totalRecurringPaid || 0) - Number(current.amount || 0)),
                deductionCycles: cycles,
              };
              await writeCollection('subscriptions', subs);
            }
          }
        });
      }
      return { ok: true, status: 200, donation: donations[idx] };
    });
  }

  if (kind === 'fee_payment') {
    return withLock('fee-payments', async () => {
      const payments = await readCollection('fee-payments', async () => []);
      const idx = payments.findIndex((p) => p.id === id);
      if (idx === -1) return { ok: false, status: 404, error: 'Fee payment record not found' };

      const current = payments[idx];
      if (approve) {
        if (current.status === 'Verified') {
          return { ok: true, status: 200, payment: current };
        }
        const receiptNo = current.receiptNo || publicReference('GSDD-FEE');
        payments[idx] = {
          ...current,
          status: 'Verified',
          receiptIssued: true,
          receiptNo,
          bankRef: bankRef || current.utr,
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      } else {
        payments[idx] = {
          ...current,
          status: 'Rejected',
          receiptIssued: false,
          receiptNo: null,
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      }
      await writeCollection('fee-payments', payments);
      return { ok: true, status: 200, payment: payments[idx] };
    });
  }

  if (kind === 'certificate') {
    return withLock('certificates', async () => {
      const certs = await readCollection('certificates', buildInitialCertificates);
      const idx = certs.findIndex(c => c.id === id || c.requestId === id);
      if (idx === -1) return { ok: false, status: 404, error: 'Certificate record not found' };

      const current = certs[idx];
      if (approve) {
        if (isOfficialCertificate(current)) return { ok: true, status: 200, certificate: current };
        const officialId = current.id.startsWith('GSDD-REQ-')
          ? `GSDD-VIS-2026-${randomBytes(3).toString('hex').toUpperCase()}`
          : current.id;
        certs[idx] = {
          ...current,
          id: officialId,
          requestId: current.requestId || current.id,
          certNo: officialId,
          issuedDate: todayIso(),
          type: 'Visitor Certificate of Participation & Honor',
          authority: 'Manoj Kumar Bishwas (Founder / CEO), GSDD Foundation',
          verificationCode: `VERIFIED-GSDD-${randomBytes(3).toString('hex').toUpperCase()}`,
          status: 'Verified',
          isVerifiedOfficial: true,
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      } else {
        certs[idx] = {
          ...current,
          status: 'Rejected',
          isVerifiedOfficial: false,
          verifiedAt: new Date().toISOString(),
          verifiedBy: adminUser,
        };
      }
      await writeCollection('certificates', certs);
      return { ok: true, status: 200, certificate: certs[idx] };
    });
  }

  return { ok: false, status: 400, error: 'Unsupported reconciliation kind' };
}
