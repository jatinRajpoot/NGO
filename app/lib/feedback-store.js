import { createJsonStore } from './json-store.js';
// Server-only durable store for public Feedback & testimonials.
// Distinct from support-store complaints/enquiries: this collection is
// the public "Feedback" module with a 1-5 star rating, category, and a
// New -> Reviewed -> Published moderation workflow before anything is
// shown publicly. Mirrors app/lib/support-store.js conventions.

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';

export const FEEDBACK_CATEGORIES = [
  'Website Experience',
  'Healthcare & Health Card',
  'Donation & Receipts',
  'Membership & ID Card',
  'Programs & Events',
  'Other',
];

export const FEEDBACK_STATUSES = ['New', 'Reviewed', 'Published'];

let cachedBucket = null;
const collectionStore = createJsonStore({ prefix: 'feedback', getBucket: getGcsBucket, getDirectory: getDataDir });

function getDataDir() {
  const candidates = [
    process.env.FEEDBACK_DATA_DIR,
    process.env.SUPPORT_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'feedback'),
    path.join(tmpdir(), 'gsdd-feedback-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('feedback') ? dir : path.join(dir, 'feedback');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      return target;
    } catch { /* fall through to next candidate directory */ }
  }
  const fallback = path.join(tmpdir(), 'gsdd-feedback-data');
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

function nextRefNo(list) {
  const existing = new Set(list.map((f) => String(f.refNo || '').toUpperCase()));
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = `GSDD-FB-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `GSDD-FB-${randomUUID().replaceAll('-', '').slice(0, 4).toUpperCase()}`;
}

function buildInitialFeedbacks() {
  return [
    {
      id: 'fb-seed-1', refNo: 'GSDD-FB-DEMO1', name: 'Sunita Devi',
      email: 'sunita.d@example.org', phone: '9835011101',
      category: 'Healthcare & Health Card', rating: 5,
      message: 'Our family health card helped us get discounted blood tests at the partner lab in Araria. The verification download worked on the first try with just my mobile number.',
      status: 'Published', adminReply: 'Thank you, Sunita ji! We are glad the card eased your diagnostics expense.',
      createdAt: '2026-03-10T10:15:00.000Z',
    },
    {
      id: 'fb-seed-2', refNo: 'GSDD-FB-DEMO2', name: 'Md. Imran Ansari',
      email: 'imran.a@example.org', phone: '9431205544',
      category: 'Programs & Events', rating: 5,
      message: 'The computer basics course at the Raniganj hub changed my confidence completely. Trainers explained everything in Hindi and helped me with online scholarship forms.',
      status: 'Published', adminReply: 'Proud of your progress, Imran. Keep joining the advanced batches!',
      createdAt: '2026-03-18T11:30:00.000Z',
    },
    {
      id: 'fb-seed-3', refNo: 'GSDD-FB-DEMO3', name: 'Rekha Kumari',
      email: 'rekha.k@example.org', phone: '9123409876',
      category: 'Donation & Receipts', rating: 4,
      message: 'Donating was quick and I received my receipt instantly. I would love a Hindi option on the donation page so my mother can also contribute confidently.',
      status: 'Reviewed', adminReply: '',
      createdAt: '2026-04-02T09:45:00.000Z',
    },
  ];
}

export async function listFeedbacks({ status = 'all', category = 'all', publishedOnly = false, q = '' } = {}) {
  const items = await readJson('feedbacks', buildInitialFeedbacks);
  const s = String(status || 'all').trim().toLowerCase();
  const c = String(category || 'all').trim().toLowerCase();
  const query = String(q || '').trim().toLowerCase();
  return items
    .filter((f) => {
      if (publishedOnly && f.status !== 'Published') return false;
      if (s && s !== 'all' && String(f.status || '').toLowerCase() !== s) return false;
      if (c && c !== 'all' && String(f.category || '').toLowerCase() !== c) return false;
      if (query) {
        const hay = `${f.refNo} ${f.name} ${f.category} ${f.message} ${f.email}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export async function submitFeedback(payload = {}) {
  const name = cleanString(payload.name, 140);
  const message = cleanString(payload.message, 3000);
  if (!name || !message) {
    return { ok: false, status: 400, error: 'Your name and feedback message are required.' };
  }
  const ratingRaw = Number(payload.rating);
  const rating = Number.isFinite(ratingRaw) && ratingRaw >= 1 && ratingRaw <= 5 ? Math.round(ratingRaw) : 0;
  return withLock('feedbacks', async () => {
    const list = await readJson('feedbacks', buildInitialFeedbacks);
    const record = {
      id: `fb-${randomUUID().slice(0, 8)}`,
      refNo: nextRefNo(list),
      name,
      email: cleanString(payload.email, 160).toLowerCase(),
      phone: cleanString(payload.phone || payload.mobile, 24),
      category: FEEDBACK_CATEGORIES.includes(payload.category) ? payload.category : 'Other',
      rating,
      message,
      status: 'New',
      adminReply: '',
      createdAt: new Date().toISOString(),
    };
    list.unshift(record);
    await writeJson('feedbacks', list);
    return { ok: true, status: 201, feedback: record };
  });
}

export async function updateFeedbackAdmin(id, patch = {}) {
  return withLock('feedbacks', async () => {
    const list = await readJson('feedbacks', buildInitialFeedbacks);
    const idx = list.findIndex((f) => f.id === id || String(f.refNo || '').toUpperCase() === String(id || '').toUpperCase());
    if (idx === -1) return { ok: false, status: 404, error: 'Feedback not found.' };
    const cur = list[idx];
    const next = { ...cur };
    if (FEEDBACK_STATUSES.includes(patch.status)) next.status = patch.status;
    if (typeof patch.adminReply === 'string') next.adminReply = patch.adminReply.trim().slice(0, 2000);
    if (FEEDBACK_CATEGORIES.includes(patch.category)) next.category = patch.category;
    const rating = Number(patch.rating);
    if (Number.isFinite(rating) && rating >= 1 && rating <= 5) next.rating = Math.round(rating);
    list[idx] = next;
    await writeJson('feedbacks', list);
    return { ok: true, status: 200, feedback: list[idx] };
  });
}

export async function deleteFeedbackAdmin(id) {
  return withLock('feedbacks', async () => {
    const list = await readJson('feedbacks', buildInitialFeedbacks);
    const remaining = list.filter((f) => f.id !== id && String(f.refNo || '').toUpperCase() !== String(id || '').toUpperCase());
    if (remaining.length === list.length) return { ok: false, status: 404, error: 'Feedback not found.' };
    await writeJson('feedbacks', remaining);
    return { ok: true, status: 200, deletedCount: 1 };
  });
}
