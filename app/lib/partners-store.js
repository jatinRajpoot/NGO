import { createJsonStore } from './json-store.js';
// Server-only durable store for Partner organisations (schools, colleges,
// hospitals, CSR companies, franchise/DSA/affiliate network, ...) and
// Career Guidance programs (Training Programs & Skills Courses) with
// public applications. Mirrors app/lib/support-store.js conventions:
// Neon JSONB via createJsonStore with GCS/local fallback, randomUUID ids,
// strict input slicing, zero extra npm dependencies.

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';

export const PARTNER_CATEGORIES = [
  'NGO to NGO',
  'NGO to School',
  'NGO to Coaching',
  'NGO to College',
  'NGO to Hospital',
  'NGO to Farmer',
  'NGO to CSR Company',
  'Franchise',
  'DSA',
  'Affiliate',
];

export const JOB_TIERS = [
  'State Coordinator',
  'District Coordinator',
  'Block Coordinator',
  'Panchayat Coordinator',
  'General / Office',
];

export const GUIDANCE_TYPES = ['Training Program', 'Skills Course'];
export const GUIDANCE_MODES = ['Online', 'Offline', 'Hybrid'];
export const GUIDANCE_STATUSES = ['Active', 'Upcoming', 'Completed'];

let cachedBucket = null;
const collectionStore = createJsonStore({ prefix: 'partners', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.PARTNERS_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'partners'),
    path.join(tmpdir(), 'gsdd-partners-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('partners') ? dir : path.join(dir, 'partners');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch { /* fall through to next candidate directory */ }
  }
  const fallback = path.join(tmpdir(), 'gsdd-partners-data');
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

function cleanString(value, max = 300) {
  return String(value ?? '').trim().slice(0, max);
}

function nextPartnerCode(list) {
  const existing = new Set(list.map((p) => String(p.partnerCode || '').toUpperCase()));
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = `GSDD-PRT-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `GSDD-PRT-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Seeds
// ---------------------------------------------------------------------------

function buildInitialPartners() {
  const createdAt = '2026-02-10T10:00:00.000Z';
  return [
    {
      id: 'prt-seed-1', partnerCode: 'GSDD-PRT-N001', organizationName: 'Sewa Bharati Foundation (NGO)',
      contactPerson: 'Amitabh Verma', category: 'NGO to NGO', phone: '9431002001',
      email: 'partnerships@sewabharati-example.org', state: 'Bihar', district: 'Patna',
      address: 'Boring Canal Road, Patna', website: 'https://example.org/sewabharati',
      description: 'State-level NGO network collaborating on relief distribution and community health camps across North Bihar.',
      commissionRate: 0, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-2', partnerCode: 'GSDD-PRT-S002', organizationName: 'Govt. Middle School, Raniganj',
      contactPerson: 'Headmaster R.K. Jha', category: 'NGO to School', phone: '9431002002',
      email: 'school.raniganj@example.org', state: 'Bihar', district: 'Araria',
      address: 'Raniganj, NH 327E, Araria', website: '',
      description: 'Government school hosting weekend digital-literacy and sports-awareness clubs run with GSDD volunteers.',
      commissionRate: 0, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-3', partnerCode: 'GSDD-PRT-C003', organizationName: 'Achievers Coaching Institute',
      contactPerson: 'Nidhi Sharma', category: 'NGO to Coaching', phone: '9006002003',
      email: 'director@achievers-example.in', state: 'Bihar', district: 'Purnia',
      address: 'Line Bazar, Purnia', website: 'https://example.in/achievers',
      description: 'Coaching institute providing free scholarship seats and career-counselling sessions for GSDD beneficiary students.',
      commissionRate: 5, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-4', partnerCode: 'GSDD-PRT-L004', organizationName: 'Purnia College of Arts & Science',
      contactPerson: 'Dr. Sanjay Kumar', category: 'NGO to College', phone: '9431002004',
      email: 'principal@purniacollege-example.edu', state: 'Bihar', district: 'Purnia',
      address: 'College Road, Purnia', website: '',
      description: 'College partner for NSS-linked community surveys, internship placements, and skill-workshop venues.',
      commissionRate: 0, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-5', partnerCode: 'GSDD-PRT-H005', organizationName: 'Aarogya Multi-Speciality Hospital',
      contactPerson: 'Dr. Meera Gupta', category: 'NGO to Hospital', phone: '9431002005',
      email: 'care@aarogya-example-hospital.org', state: 'Bihar', district: 'Araria',
      address: 'Court Road, Araria', website: '',
      description: 'Partner hospital offering discounted OPD, diagnostics, and free monthly health-checkup camps for Health Card holders.',
      commissionRate: 10, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-6', partnerCode: 'GSDD-PRT-F006', organizationName: 'Kisan Producer Organisation, Bhagalpur',
      contactPerson: 'Ram Bilas Mahato', category: 'NGO to Farmer', phone: '9135002006',
      email: 'kisanpo@example.org', state: 'Bihar', district: 'Bhagalpur',
      address: 'Sultanganj Road, Bhagalpur', website: '',
      description: 'Farmer producer collective partnering on climate-smart agriculture training and government-scheme enrolment drives.',
      commissionRate: 0, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-7', partnerCode: 'GSDD-PRT-R007', organizationName: 'NorthEast CSR Trust',
      contactPerson: 'Proxy CSR Head', category: 'NGO to CSR Company', phone: '7008002007',
      email: 'csr@northeastcsr-example.com', state: 'Delhi (NCT)', district: 'New Delhi',
      address: 'Connaught Place, New Delhi', website: 'https://example.com/northeastcsr',
      description: 'CSR company funding digital-literacy labs and women-livelihood grants under its community-development mandate.',
      commissionRate: 0, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-8', partnerCode: 'GSDD-PRT-X008', organizationName: 'GSDD Learning Hub Franchise - Forbesganj',
      contactPerson: 'Shankar Prasad', category: 'Franchise', phone: '9431002008',
      email: 'franchise.forbesganj@example.org', state: 'Bihar', district: 'Araria',
      address: 'Main Road, Forbesganj', website: '',
      description: 'District learning-hub franchisee delivering computer basics and spoken-English batches with GSDD curriculum.',
      commissionRate: 15, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-9', partnerCode: 'GSDD-PRT-D009', organizationName: 'SevaSetu DSA Services',
      contactPerson: 'Vikash Yadav', category: 'DSA', phone: '9006002009',
      email: 'ops@sevasetu-example.in', state: 'Uttar Pradesh', district: 'Lucknow',
      address: 'Aliganj, Lucknow', website: 'https://example.in/sevasetu',
      description: 'Direct selling associate helping rural households enrol in welfare schemes, insurance awareness, and banking correspondents camps.',
      commissionRate: 12, status: 'Active', createdAt,
    },
    {
      id: 'prt-seed-10', partnerCode: 'GSDD-PRT-A010', organizationName: 'JanSahay Affiliate Network',
      contactPerson: 'Rekha Kumari', category: 'Affiliate', phone: '7008002010',
      email: 'hello@jansahay-example.org', state: 'Jharkhand', district: 'Ranchi',
      address: 'Lalpur, Ranchi', website: 'https://example.org/jansahay',
      description: 'Community affiliate network promoting membership drives and donation campaigns with transparent referral tracking.',
      commissionRate: 8, status: 'Active', createdAt,
    },
  ];
}

function buildInitialGuidancePrograms() {
  return [
    {
      id: 'gui-seed-1', title: 'Community Health Worker Training', type: 'Training Program',
      category: 'Healthcare', mode: 'Hybrid', duration: '6 weeks', feeRs: 499,
      eligibility: 'Age 18+, Class 10 pass; women candidates encouraged',
      location: 'GSDD Community Hall, Raniganj', state: 'Bihar', district: 'Araria',
      startDate: '2026-04-06',
      description: 'Practical training for community health volunteers: first aid, maternal-child health basics, hygiene education, referral pathways, and household survey methods.',
      syllabus: ['First aid & emergency response', 'Mother & child care basics', 'Hygiene and sanitation education', 'Disease prevention awareness', 'Field survey & referral practice'],
      status: 'Active',
    },
    {
      id: 'gui-seed-2', title: 'NGO Project Management Training', type: 'Training Program',
      category: 'Social Sector', mode: 'Online', duration: '4 weeks', feeRs: 999,
      eligibility: 'Open to coordinators, volunteers, and final-year students',
      location: 'Online (live sessions + recordings)', state: 'Bihar', district: 'Patna',
      startDate: '2026-05-04',
      description: 'End-to-end training on planning, budgeting, monitoring, and reporting small community projects, including donor-compliant documentation.',
      syllabus: ['Project cycle basics', 'Budgeting & M&E', 'Proposal writing', 'Compliance & reporting'],
      status: 'Upcoming',
    },
    {
      id: 'gui-seed-3', title: 'Rural Digital Marketing Training', type: 'Training Program',
      category: 'Digital Skills', mode: 'Hybrid', duration: '5 weeks', feeRs: 799,
      eligibility: 'Smartphone users; basic Hindi/English reading',
      location: 'GSDD Digital Lab, Purnia', state: 'Bihar', district: 'Purnia',
      startDate: '2026-03-16',
      description: 'Hands-on training in WhatsApp Business, social-media page management, and low-cost promotion for rural sellers, SHGs, and local shops.',
      syllabus: ['WhatsApp Business setup', 'Content & catalog basics', 'UPI payments for sellers', 'Customer follow-up practices'],
      status: 'Active',
    },
    {
      id: 'gui-seed-4', title: 'Computer Basics Course', type: 'Skills Course',
      category: 'Digital Literacy', mode: 'Offline', duration: '45 days', feeRs: 299,
      eligibility: 'Class 8 pass and above; absolute beginners welcome',
      location: 'GSDD Learning Hub, Raniganj', state: 'Bihar', district: 'Araria',
      startDate: '2026-04-01',
      description: 'Foundational computer course covering operating systems, typing, MS Office basics, internet safety, and everyday digital services.',
      syllabus: ['Computer fundamentals', 'Hindi & English typing', 'MS Word / Excel basics', 'Internet & cyber safety', 'Government services online'],
      status: 'Active',
    },
    {
      id: 'gui-seed-5', title: 'Tailoring & Entrepreneurship Course', type: 'Skills Course',
      category: 'Women Livelihood', mode: 'Offline', duration: '3 months', feeRs: 399,
      eligibility: 'Women aged 16+; sewing-machine practice provided',
      location: 'GSDD Women Skills Centre, Araria', state: 'Bihar', district: 'Araria',
      startDate: '2026-03-23',
      description: 'Practical tailoring course with boutique finishing, pricing, and micro-enterprise basics so graduates can start home-based income work.',
      syllabus: ['Stitching fundamentals', 'Blouse & garment finishing', 'Measurement & cutting', 'Pricing and order management', 'SHG and loan awareness'],
      status: 'Active',
    },
    {
      id: 'gui-seed-6', title: 'Tally & Office Accounting Course', type: 'Skills Course',
      category: 'Finance & Accounts', mode: 'Online', duration: '8 weeks', feeRs: 1499,
      eligibility: 'Class 12 pass; basic computer familiarity',
      location: 'Online (live + recorded sessions)', state: 'Uttar Pradesh', district: 'Lucknow',
      startDate: '2026-06-01',
      description: 'Job-oriented accounting course covering bookkeeping, GST basics, payroll entries, and office documentation using Tally Prime.',
      syllabus: ['Accounting fundamentals', 'Tally Prime vouchers', 'GST & invoice basics', 'Payroll and inventory', 'Office documentation'],
      status: 'Upcoming',
    },
  ];
}

function buildInitialGuidanceApplications() {
  return [];
}

// ---------------------------------------------------------------------------
// Partners
// ---------------------------------------------------------------------------

export async function listPartners({ category = 'all', state = '', district = '', q = '', activeOnly = false } = {}) {
  const items = await readJson('partners', buildInitialPartners);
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
        const hay = `${p.organizationName} ${p.contactPerson} ${p.category} ${p.partnerCode} ${p.district} ${p.state}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function cleanPartnerFields(payload, base = {}) {
  return {
    organizationName: cleanString(payload.organizationName ?? base.organizationName, 180),
    contactPerson: cleanString(payload.contactPerson ?? base.contactPerson, 140),
    category: PARTNER_CATEGORIES.includes(payload.category) ? payload.category : (base.category || PARTNER_CATEGORIES[0]),
    phone: cleanString(payload.phone ?? base.phone, 24),
    email: cleanString(payload.email ?? base.email, 160).toLowerCase(),
    state: cleanString(payload.state ?? base.state, 80),
    district: cleanString(payload.district ?? base.district, 80),
    address: cleanString(payload.address ?? base.address, 300),
    website: cleanString(payload.website ?? base.website, 200),
    description: cleanString(payload.description ?? base.description, 1500),
    commissionRate: Number(payload.commissionRate ?? base.commissionRate ?? 0) || 0,
    status: ['Active', 'Pending', 'Inactive'].includes(payload.status) ? payload.status : (base.status || 'Pending'),
  };
}

export async function applyPartner(payload = {}) {
  const organizationName = cleanString(payload.organizationName, 180);
  const phone = cleanString(payload.phone, 24);
  if (!organizationName || !phone) {
    return { ok: false, status: 400, error: 'Organization name and contact phone are required.' };
  }
  return withLock('partners', async () => {
    const list = await readJson('partners', buildInitialPartners);
    const record = {
      id: `prt-${randomUUID().slice(0, 8)}`,
      partnerCode: nextPartnerCode(list),
      ...cleanPartnerFields(payload),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    list.unshift(record);
    await writeJson('partners', list);
    return { ok: true, status: 201, partner: record };
  });
}

export async function upsertPartner(payload = {}) {
  const organizationName = cleanString(payload.organizationName, 180);
  if (!organizationName && !payload.id) {
    return { ok: false, status: 400, error: 'Organization name is required.' };
  }
  return withLock('partners', async () => {
    const list = await readJson('partners', buildInitialPartners);
    const now = new Date().toISOString();
    const idx = payload.id ? list.findIndex((p) => p.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    if (idx >= 0) {
      list[idx] = { ...base, ...cleanPartnerFields(payload, base) };
      await writeJson('partners', list);
      return { ok: true, status: 200, partner: list[idx] };
    }
    const record = {
      id: `prt-${randomUUID().slice(0, 8)}`,
      partnerCode: nextPartnerCode(list),
      ...cleanPartnerFields(payload, base),
      createdAt: now,
    };
    list.unshift(record);
    await writeJson('partners', list);
    return { ok: true, status: 201, partner: record };
  });
}

export async function deletePartner(id) {
  return withLock('partners', async () => {
    const list = await readJson('partners', buildInitialPartners);
    const remaining = list.filter((p) => p.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Partner not found.' };
    await writeJson('partners', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// Career Guidance: programs & applications
// ---------------------------------------------------------------------------

export async function listGuidancePrograms({ type = 'all', q = '', activeOnly = false } = {}) {
  const items = await readJson('guidance_programs', buildInitialGuidancePrograms);
  const t = String(type || 'all').trim().toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((g) => {
      if (activeOnly && !['Active', 'Upcoming'].includes(g.status)) return false;
      if (t && t !== 'all' && String(g.type || '').toLowerCase() !== t) return false;
      if (query) {
        const hay = `${g.title} ${g.category} ${g.description || ''} ${g.district} ${g.state}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
}

function cleanGuidanceFields(payload, base = {}) {
  return {
    title: cleanString(payload.title ?? base.title, 180),
    type: GUIDANCE_TYPES.includes(payload.type) ? payload.type : (base.type || 'Skills Course'),
    category: cleanString(payload.category ?? base.category, 80),
    mode: GUIDANCE_MODES.includes(payload.mode) ? payload.mode : (base.mode || 'Offline'),
    duration: cleanString(payload.duration ?? base.duration, 80),
    feeRs: Number(payload.feeRs ?? base.feeRs ?? 0) || 0,
    eligibility: cleanString(payload.eligibility ?? base.eligibility, 500),
    location: cleanString(payload.location ?? base.location, 200),
    state: cleanString(payload.state ?? base.state, 80),
    district: cleanString(payload.district ?? base.district, 80),
    startDate: cleanString(payload.startDate ?? base.startDate, 20),
    description: cleanString(payload.description ?? base.description, 2000),
    syllabus: Array.isArray(payload.syllabus)
      ? payload.syllabus.map((s) => cleanString(s, 200)).filter(Boolean).slice(0, 30)
      : (Array.isArray(base.syllabus) ? base.syllabus : []),
    status: GUIDANCE_STATUSES.includes(payload.status) ? payload.status : (base.status || 'Upcoming'),
  };
}

export async function upsertGuidanceProgram(payload = {}) {
  const title = cleanString(payload.title, 180);
  if (!title && !payload.id) return { ok: false, status: 400, error: 'Program title is required.' };
  return withLock('guidance_programs', async () => {
    const list = await readJson('guidance_programs', buildInitialGuidancePrograms);
    const idx = payload.id ? list.findIndex((g) => g.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    if (idx >= 0) {
      list[idx] = { ...base, ...cleanGuidanceFields(payload, base) };
      await writeJson('guidance_programs', list);
      return { ok: true, status: 200, program: list[idx] };
    }
    const record = { id: `gui-${randomUUID().slice(0, 8)}`, ...cleanGuidanceFields(payload, base) };
    list.unshift(record);
    await writeJson('guidance_programs', list);
    return { ok: true, status: 201, program: record };
  });
}

export async function deleteGuidanceProgram(id) {
  return withLock('guidance_programs', async () => {
    const list = await readJson('guidance_programs', buildInitialGuidancePrograms);
    const remaining = list.filter((g) => g.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Guidance program not found.' };
    await writeJson('guidance_programs', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

export async function applyGuidanceProgram(payload = {}) {
  const applicantName = cleanString(payload.applicantName || payload.name, 140);
  const mobile = cleanString(payload.mobile || payload.phone, 24);
  if (!applicantName || !mobile) {
    return { ok: false, status: 400, error: 'Your name and mobile number are required.' };
  }
  return withLock('guidance_applications', async () => {
    const programs = await readJson('guidance_programs', buildInitialGuidancePrograms);
    const program = payload.programId
      ? programs.find((g) => g.id === payload.programId)
      : programs.find((g) => String(g.title || '').toLowerCase() === cleanString(payload.programTitle || payload.title, 180).toLowerCase());
    const list = await readJson('guidance_applications', buildInitialGuidanceApplications);
    const record = {
      id: `gap-${randomUUID().slice(0, 8)}`,
      programId: program ? program.id : cleanString(payload.programId, 60),
      programTitle: program ? program.title : cleanString(payload.programTitle || payload.title, 180),
      applicantName,
      mobile,
      email: cleanString(payload.email, 160).toLowerCase(),
      district: cleanString(payload.district, 80),
      state: cleanString(payload.state, 80),
      message: cleanString(payload.message, 1000),
      status: 'New',
      createdAt: new Date().toISOString(),
    };
    list.unshift(record);
    await writeJson('guidance_applications', list);
    return { ok: true, status: 201, application: record };
  });
}

export async function listGuidanceApplications({ status = 'all', q = '' } = {}) {
  const items = await readJson('guidance_applications', buildInitialGuidanceApplications);
  const s = String(status || 'all').toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((a) => {
      if (s !== 'all' && String(a.status || '').toLowerCase() !== s) return false;
      if (query && !`${a.applicantName} ${a.mobile} ${a.programTitle} ${a.email}`.toLowerCase().includes(query)) return false;
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
