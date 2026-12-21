import { createJsonStore } from './json-store.js';
import { organization } from '../data/site-data.js';
// Server-only durable store for the Audit Reports & Certificate Vault,
// Podcasts (Video + Radio Community), and the structured HR Policy.
// Mirrors app/lib/support-store.js conventions: Neon JSONB via
// createJsonStore with GCS/local fallback, randomUUID ids, strict input
// slicing. Seed metadata (CIN, Darpan, 12A/80G, PAN, TAN, Udyam) is read
// from app/data/site-data.js at runtime so vault entries always match the
// foundation's published legal identifiers.

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';

export const VAULT_GROUPS = ['audit', 'certificate'];

export const AUDIT_CATEGORIES = [
  'Annual Report',
  'Financial Report',
  'Approvals Notice',
  'Government Letter',
];

export const CERTIFICATE_CATEGORIES = [
  'Legal Certificate',
  'Tax Status',
  '12A / 80G',
  'Achievement Certificate',
];

export const VAULT_CATEGORIES = [...AUDIT_CATEGORIES, ...CERTIFICATE_CATEGORIES];

export const PODCAST_MEDIA_TYPES = ['Video', 'Radio Community'];

let cachedBucket = null;
const collectionStore = createJsonStore({ prefix: 'documents', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.DOCUMENTS_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'documents'),
    path.join(tmpdir(), 'gsdd-documents-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('documents') ? dir : path.join(dir, 'documents');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch { /* fall through to next candidate directory */ }
  }
  const fallback = path.join(tmpdir(), 'gsdd-documents-data');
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

function cleanStringList(value, maxItems = 12, maxLen = 300) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => cleanString(v, maxLen)).filter(Boolean).slice(0, maxItems);
}

// ---------------------------------------------------------------------------
// Seeds: Vault documents (real GSDD Foundation metadata from site-data.js)
// ---------------------------------------------------------------------------

function buildInitialVaultDocuments() {
  const createdAt = '2026-03-01T09:00:00.000Z';
  return [
    {
      id: 'doc-seed-1', title: 'Annual Report 2025-26', group: 'audit', category: 'Annual Report',
      fiscalYear: '2025-26', referenceNumber: 'GSDD/AR/2025-26', issuedBy: organization.legalName,
      issueDate: '2026-03-31',
      summary: `${organization.legalName} (${organization.shortName}) annual report for FY 2025-26: programmes, governance, and community-impact summary for the incorporation-to-current period.`,
      documentUrl: '',
      highlights: [
        'Section 8 company registered with CIN ' + organization.cin,
        'Registered office: ' + organization.address,
        'Focus areas: health awareness, education & skills, digital inclusion, rural development',
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-2', title: 'Financial Report & Audit Summary 2025-26', group: 'audit', category: 'Financial Report',
      fiscalYear: '2025-26', referenceNumber: 'GSDD/FR/2025-26', issuedBy: organization.legalName,
      issueDate: '2026-04-15',
      summary: 'Audited financial summary for FY 2025-26 including income, expenditure by programme area, and balance-sheet highlights for public transparency.',
      documentUrl: '',
      highlights: [
        'PAN: ' + organization.pan,
        'TAN: ' + organization.tan,
        'Statutory audit cycle aligned to Sections 12A/80G compliance',
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-3', title: '12A & 80G Approvals Notice', group: 'audit', category: 'Approvals Notice',
      fiscalYear: '2026-27', referenceNumber: organization.tax12a + ' / ' + organization.tax80g,
      issuedBy: 'Income Tax Department of India', issueDate: '2026-04-01',
      summary: 'Public notice of income-tax registrations held by the foundation: Section 12A registration and Section 80G identifier as published on the official credentials page.',
      documentUrl: '',
      highlights: [
        'Section 12A Registration: ' + organization.tax12a,
        'Section 80G identifier: ' + organization.tax80g,
        'Confirm current eligibility and documentation directly with the foundation',
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-4', title: 'MCA Incorporation & Government Correspondence', group: 'audit', category: 'Government Letter',
      fiscalYear: '2025-26', referenceNumber: organization.cin,
      issuedBy: 'Ministry of Corporate Affairs, Government of India', issueDate: '2026-01-20',
      summary: 'Government correspondence evidencing incorporation as a Section 8 company and ongoing MCA/ROC compliance filings.',
      documentUrl: '',
      highlights: [
        'Corporate Identity Number (CIN): ' + organization.cin,
        'Section 8 Company, Bihar jurisdiction',
        'MSME / Udyam Registration: ' + organization.udyam,
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-5', title: 'Certificate of Incorporation (CIN)', group: 'certificate', category: 'Legal Certificate',
      fiscalYear: '2025-26', referenceNumber: organization.cin,
      issuedBy: 'Ministry of Corporate Affairs, Government of India', issueDate: '2026-01-20',
      summary: 'Certificate of incorporation of ' + organization.legalName + ' as a Section 8 (non-profit) company.',
      documentUrl: '',
      highlights: [
        'CIN: ' + organization.cin,
        'Legal name: ' + organization.legalName,
        'Registered office: ' + organization.address,
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-6', title: 'NITI Aayog NGO Darpan Registration', group: 'certificate', category: 'Legal Certificate',
      fiscalYear: '2026-27', referenceNumber: organization.darpan,
      issuedBy: 'NITI Aayog, Government of India', issueDate: '2026-02-01',
      summary: 'NGO Darpan unique ID evidencing registration of the foundation on the NITI Aayog NGO Darpan portal.',
      documentUrl: '',
      highlights: [
        'Darpan ID: ' + organization.darpan,
        'Portal: NITI Aayog NGO Darpan, Government of India',
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-7', title: 'PAN Card (Tax Identity)', group: 'certificate', category: 'Tax Status',
      fiscalYear: '2026-27', referenceNumber: organization.pan,
      issuedBy: 'Income Tax Department of India', issueDate: '2026-01-20',
      summary: 'Permanent Account Number allocated to the foundation for tax administration and statutory filings.',
      documentUrl: '',
      highlights: ['PAN: ' + organization.pan, 'TAN: ' + organization.tan],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-8', title: '12A / 80G Tax Exemption Certificates', group: 'certificate', category: '12A / 80G',
      fiscalYear: '2026-27', referenceNumber: organization.tax12a + ' / ' + organization.tax80g,
      issuedBy: 'Income Tax Department of India', issueDate: '2026-04-01',
      summary: 'Section 12A registration certificate and Section 80G identifier enabling donor tax benefits as applicable.',
      documentUrl: '',
      highlights: [
        'Section 12A: ' + organization.tax12a,
        'Section 80G: ' + organization.tax80g,
        'Verify current validity with the foundation office before claiming benefits',
      ],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-9', title: 'MSME / Udyam Registration Certificate', group: 'certificate', category: 'Legal Certificate',
      fiscalYear: '2025-26', referenceNumber: organization.udyam,
      issuedBy: 'Ministry of Micro, Small & Medium Enterprises', issueDate: '2026-01-25',
      summary: 'Udyam registration of the foundation as a micro/small enterprise for statutory recognition.',
      documentUrl: '',
      highlights: ['Udyam Number: ' + organization.udyam],
      status: 'Published', createdAt,
    },
    {
      id: 'doc-seed-10', title: 'Community Impact Achievement Certificate 2026', group: 'certificate', category: 'Achievement Certificate',
      fiscalYear: '2026-27', referenceNumber: 'GSDD/ACH/2026/01',
      issuedBy: organization.shortName, issueDate: '2026-03-15',
      summary: 'Achievement certificate recognising community volunteers and coordinators for verified field impact in health-awareness and digital-literacy drives.',
      documentUrl: '',
      highlights: [
        'Issued under ' + organization.legalName,
        'QR-verifiable certificates issued through member, donor, and achievement portals',
      ],
      status: 'Published', createdAt,
    },
  ];
}

function buildInitialPodcasts() {
  return [
    {
      id: 'pod-seed-1', title: 'From Tablets to Confidence: Digital Literacy in the Village', mediaType: 'Video',
      host: 'GSDD Studio', guest: 'Raniganj Learning Hub Students', duration: '18:24',
      publishedDate: '2026-03-08', episodeNumber: 1, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/images/computer-lab.jpg',
      description: 'Video podcast with students from the Raniganj learning hub discussing first-time computer use, Hindi typing practice, and staying safe online.',
      status: 'Published',
    },
    {
      id: 'pod-seed-2', title: 'Women’s Tailoring & First Income Stories', mediaType: 'Video',
      host: 'GSDD Studio', guest: 'Women Skills Centre Graduates', duration: '22:10',
      publishedDate: '2026-03-22', episodeNumber: 2, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/media/women-workshop.jpg',
      description: 'Graduates of the tailoring and entrepreneurship course share how machine skills, pricing basics, and SHG linkage changed household income.',
      status: 'Published',
    },
    {
      id: 'pod-seed-3', title: 'Preventive Health at Home: Hygiene Habits That Stick', mediaType: 'Video',
      host: 'GSDD Health Desk', guest: 'Partner Clinic Physician', duration: '15:47',
      publishedDate: '2026-04-05', episodeNumber: 3, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/images/health-check.jpg',
      description: 'A practical video conversation on hand hygiene, safe water storage, vaccination schedules, and when to visit a partner clinic.',
      status: 'Published',
    },
    {
      id: 'pod-seed-4', title: 'Radio Community: Monsoon Health Advisory for Araria District', mediaType: 'Radio Community',
      host: 'Community Radio Volunteer', guest: 'District Health Educator', duration: '12:30',
      publishedDate: '2026-03-01', episodeNumber: 1, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/images/rural-community.jpg',
      description: 'Community-radio advisory on monsoon-season precautions: clean water, mosquito control, and recognising fever warning signs early.',
      status: 'Published',
    },
    {
      id: 'pod-seed-5', title: 'Radio Community: Government Schemes in Simple Words', mediaType: 'Radio Community',
      host: 'Community Radio Volunteer', guest: 'Block Development Office Representative', duration: '14:05',
      publishedDate: '2026-03-15', episodeNumber: 2, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/images/rural-woman.jpg',
      description: 'Radio explainer simplifying pension, ration-card, and scholarship processes, with exact documents and office steps for listeners.',
      status: 'Published',
    },
    {
      id: 'pod-seed-6', title: 'Radio Community: Youth Careers Open Forum', mediaType: 'Radio Community',
      host: 'GSDD Youth Circle', guest: 'District & Block Coordinators', duration: '16:52',
      publishedDate: '2026-03-29', episodeNumber: 3, embedUrl: '', audioUrl: '',
      thumbnailUrl: '/media/community-learning.jpg',
      description: 'Open phone-in style forum where young listeners ask about coordinator roles, skill courses, and honest pathways to first jobs.',
      status: 'Published',
    },
  ];
}

function buildInitialHrPolicy() {
  return {
    title: 'Human Resources Policy',
    organization: organization.legalName,
    effectiveDate: '2026-04-01',
    version: '1.0',
    updatedAt: '2026-04-01T09:00:00.000Z',
    sections: [
      {
        id: 'code-of-conduct',
        heading: 'Code of Conduct',
        paragraphs: [
          `All staff, coordinators, volunteers, and interns of ${organization.legalName} (${organization.shortName}) must act with integrity, respect community dignity, and keep beneficiary information confidential.`,
          'Personal gain from foundation resources, gifts from vendors, or misuse of donor funds is strictly prohibited and may lead to disciplinary action.',
        ],
        points: [
          'Treat every community member with courtesy, without discrimination of caste, religion, gender, or ability.',
          'Never promise personal benefits in exchange for enrolment, donations, or scheme facilitation.',
          'Report conflicts of interest to the reporting manager immediately.',
        ],
      },
      {
        id: 'coordinator-hierarchy',
        heading: 'Coordinator Hierarchy & Recruitment',
        paragraphs: [
          'Field coordination follows a clear hierarchy: Panchayat Coordinator -> Block Coordinator -> District Coordinator -> State Coordinator, supervised by the programme management team.',
          'Recruitment is merit-based and transparent. Vacancies are announced publicly with role, location, eligibility, and selection steps.',
        ],
        points: [
          'Panchayat Coordinators maintain village-level beneficiary and volunteer lists.',
          'Block Coordinators supervise panchayat teams and verify field reports.',
          'District Coordinators plan district programmes and consolidate monthly reports.',
          'State Coordinators oversee district performance and escalate compliance issues.',
        ],
      },
      {
        id: 'leave-working-hours',
        heading: 'Leave & Working Hours',
        paragraphs: [
          'Standard office hours are 10:00 AM to 5:00 PM, Monday to Saturday, excluding gazetted holidays. Field staff may follow camp and programme schedules announced in advance.',
          'Leave must be applied for in advance through the reporting coordinator, except in emergencies where intimation on the same day is acceptable.',
        ],
        points: [
          'Earned leave accrues as per applicable policy and must be balanced against programme duties.',
          'Weekly rest days and festival holidays follow the official holiday calendar.',
          'Field travel time is planned with the District Coordinator to avoid unsafe late-night travel.',
        ],
      },
      {
        id: 'safeguarding-posh',
        heading: 'Safeguarding & POSH',
        paragraphs: [
          'The foundation maintains a zero-tolerance stance on harassment, abuse, and exploitation of children, women, and vulnerable adults in programmes, offices, and official travel.',
          'An Internal Committee functions under the POSH Act, 2013 framework for workplace complaints, and safeguarding concerns involving beneficiaries are escalated the same day.',
        ],
        points: [
          'Any safeguarding concern must be reported immediately to the designated focal person.',
          'Retaliation against a complainant or witness is itself a punishable misconduct.',
          'Confidentiality of survivor identity is protected throughout the inquiry process.',
        ],
      },
      {
        id: 'whistleblower-grievance',
        heading: 'Whistleblower & Grievance Redressal',
        paragraphs: [
          'Staff and community members may raise grievances about services, conduct, or misuse of resources through coordinators, the contact page, or the complaint-tracking system.',
          'Whistleblower reports made in good faith are protected; malicious false reporting may attract disciplinary action after due inquiry.',
        ],
        points: [
          'Every grievance receives a reference number and a recorded outcome.',
          'Unresolved matters escalate from Block to District to State level within defined timelines.',
          'No grievance is closed without informing the complainant of the decision.',
        ],
      },
      {
        id: 'volunteer-internship',
        heading: 'Volunteer & Internship Guidelines',
        paragraphs: [
          'Volunteers and interns join for defined periods with clear task descriptions, a named supervisor, and proof of engagement on completion.',
          'Internship work must be educational and supervised; interns are not substitutes for paid staff positions.',
        ],
        points: [
          'Completion certificates are issued only after verified attendance and task submission.',
          'Travel reimbursement, where applicable, follows prior written approval.',
          'Data created during volunteering belongs to programme records and must not be copied for personal use.',
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Vault documents
// ---------------------------------------------------------------------------

export async function listVaultDocuments({ group = 'all', category = 'all', year = '', q = '', publishedOnly = false } = {}) {
  const items = await readJson('vault_documents', buildInitialVaultDocuments);
  const g = String(group || 'all').trim().toLowerCase();
  const c = String(category || 'all').trim().toLowerCase();
  const y = String(year || '').trim();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((d) => {
      if (publishedOnly && d.status !== 'Published') return false;
      if (g && g !== 'all' && String(d.group || '').toLowerCase() !== g) return false;
      if (c && c !== 'all' && String(d.category || '').toLowerCase() !== c) return false;
      if (y && String(d.fiscalYear || '') !== y) return false;
      if (query) {
        const hay = `${d.title} ${d.category} ${d.referenceNumber} ${d.issuedBy} ${d.summary}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(b.issueDate || '').localeCompare(String(a.issueDate || '')));
}

function cleanVaultFields(payload, base = {}) {
  const group = VAULT_GROUPS.includes(payload.group) ? payload.group : (base.group || 'audit');
  const allowedCategories = group === 'audit' ? AUDIT_CATEGORIES : CERTIFICATE_CATEGORIES;
  return {
    title: cleanString(payload.title ?? base.title, 220),
    group,
    category: allowedCategories.includes(payload.category) ? payload.category : (base.category || allowedCategories[0]),
    fiscalYear: cleanString(payload.fiscalYear ?? base.fiscalYear, 20),
    referenceNumber: cleanString(payload.referenceNumber ?? base.referenceNumber, 80),
    issuedBy: cleanString(payload.issuedBy ?? base.issuedBy, 200),
    issueDate: cleanString(payload.issueDate ?? base.issueDate, 20),
    summary: cleanString(payload.summary ?? base.summary, 2000),
    documentUrl: cleanString(payload.documentUrl ?? base.documentUrl, 600),
    highlights: Array.isArray(payload.highlights) ? cleanStringList(payload.highlights) : (Array.isArray(base.highlights) ? base.highlights : []),
    status: ['Published', 'Draft'].includes(payload.status) ? payload.status : (base.status || 'Draft'),
  };
}

export async function upsertVaultDocument(payload = {}) {
  const title = cleanString(payload.title, 220);
  if (!title && !payload.id) return { ok: false, status: 400, error: 'Document title is required.' };
  return withLock('vault_documents', async () => {
    const list = await readJson('vault_documents', buildInitialVaultDocuments);
    const now = new Date().toISOString();
    const idx = payload.id ? list.findIndex((d) => d.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    if (idx >= 0) {
      list[idx] = { ...base, ...cleanVaultFields(payload, base) };
      await writeJson('vault_documents', list);
      return { ok: true, status: 200, document: list[idx] };
    }
    const record = {
      id: `doc-${randomUUID().slice(0, 8)}`,
      ...cleanVaultFields(payload, base),
      createdAt: now,
    };
    list.unshift(record);
    await writeJson('vault_documents', list);
    return { ok: true, status: 201, document: record };
  });
}

export async function deleteVaultDocument(id) {
  return withLock('vault_documents', async () => {
    const list = await readJson('vault_documents', buildInitialVaultDocuments);
    const remaining = list.filter((d) => d.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Vault document not found.' };
    await writeJson('vault_documents', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// Podcasts
// ---------------------------------------------------------------------------

export async function listPodcasts({ mediaType = 'all', q = '', publishedOnly = false } = {}) {
  const items = await readJson('podcasts', buildInitialPodcasts);
  const m = String(mediaType || 'all').trim().toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((p) => {
      if (publishedOnly && p.status !== 'Published') return false;
      if (m && m !== 'all' && String(p.mediaType || '').toLowerCase() !== m) return false;
      if (query) {
        const hay = `${p.title} ${p.host} ${p.guest} ${p.description}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.publishedDate || '').localeCompare(String(a.publishedDate || '')));
}

function cleanPodcastFields(payload, base = {}) {
  return {
    title: cleanString(payload.title ?? base.title, 220),
    mediaType: PODCAST_MEDIA_TYPES.includes(payload.mediaType) ? payload.mediaType : (base.mediaType || 'Video'),
    host: cleanString(payload.host ?? base.host, 140),
    guest: cleanString(payload.guest ?? base.guest, 180),
    duration: cleanString(payload.duration ?? base.duration, 20),
    publishedDate: cleanString(payload.publishedDate ?? base.publishedDate, 20),
    episodeNumber: Number(payload.episodeNumber ?? base.episodeNumber ?? 0) || 0,
    embedUrl: cleanString(payload.embedUrl ?? base.embedUrl, 600),
    audioUrl: cleanString(payload.audioUrl ?? base.audioUrl, 600),
    thumbnailUrl: cleanString(payload.thumbnailUrl ?? base.thumbnailUrl, 600),
    description: cleanString(payload.description ?? base.description, 2000),
    status: ['Published', 'Draft'].includes(payload.status) ? payload.status : (base.status || 'Draft'),
  };
}

export async function upsertPodcast(payload = {}) {
  const title = cleanString(payload.title, 220);
  if (!title && !payload.id) return { ok: false, status: 400, error: 'Episode title is required.' };
  return withLock('podcasts', async () => {
    const list = await readJson('podcasts', buildInitialPodcasts);
    const idx = payload.id ? list.findIndex((p) => p.id === payload.id) : -1;
    const base = idx >= 0 ? list[idx] : {};
    if (idx >= 0) {
      list[idx] = { ...base, ...cleanPodcastFields(payload, base) };
      await writeJson('podcasts', list);
      return { ok: true, status: 200, podcast: list[idx] };
    }
    const record = { id: `pod-${randomUUID().slice(0, 8)}`, ...cleanPodcastFields(payload, base) };
    list.unshift(record);
    await writeJson('podcasts', list);
    return { ok: true, status: 201, podcast: record };
  });
}

export async function deletePodcast(id) {
  return withLock('podcasts', async () => {
    const list = await readJson('podcasts', buildInitialPodcasts);
    const remaining = list.filter((p) => p.id !== id);
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Podcast episode not found.' };
    await writeJson('podcasts', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}

// ---------------------------------------------------------------------------
// HR Policy (single structured document)
// ---------------------------------------------------------------------------

function cleanHrPolicy(payload, base) {
  const cleanSections = (sections, fallback) => {
    if (!Array.isArray(sections)) return fallback;
    return sections
      .map((s, i) => ({
        id: cleanString(s?.id, 60) || `section-${i + 1}`,
        heading: cleanString(s?.heading || s?.title, 160),
        paragraphs: cleanStringList(s?.paragraphs, 10, 1500),
        points: cleanStringList(s?.points, 20, 500),
      }))
      .filter((s) => s.heading)
      .slice(0, 30);
  };
  return {
    ...base,
    title: cleanString(payload.title ?? base.title, 160),
    effectiveDate: cleanString(payload.effectiveDate ?? base.effectiveDate, 20),
    version: cleanString(payload.version ?? base.version, 20),
    sections: cleanSections(payload.sections, base.sections),
    updatedAt: new Date().toISOString(),
  };
}

export async function getHrPolicy() {
  const stored = await readJson('hr_policy', buildInitialHrPolicy);
  if (stored && !Array.isArray(stored) && Array.isArray(stored.sections)) return stored;
  return buildInitialHrPolicy();
}

export async function updateHrPolicy(payload = {}) {
  return withLock('hr_policy', async () => {
    const current = await getHrPolicy();
    const next = cleanHrPolicy(payload, current);
    if (!next.sections.length) return { ok: false, status: 400, error: 'HR policy must keep at least one section.' };
    await writeJson('hr_policy', next);
    return { ok: true, status: 200, hrPolicy: next };
  });
}
