import { createJsonStore } from './json-store';
// Server-only durable store for Activity/Press Posts, News Articles, and Post Images.
// Persists JSON collections and uploaded images to GCS when GALLERY_BUCKET is configured,
// or atomically to POSTS_DATA_DIR / PORTAL_DATA_DIR / ADMIN_DATA_DIR / .data/posts locally.

import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { sanitizeRichHtml, stripHtmlToText } from './html-sanitizer.js';

export { sanitizeRichHtml, stripHtmlToText };

export const POST_MAX_IMAGES = 5;
export const POST_MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MiB per image
export const POST_TYPES = ['press', 'activity'];
export const NEWS_STATUSES = ['active', 'draft'];

const CONTENT_TYPE_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

const SAFE_IMAGE_FILENAME = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|gif|webp)$/i;

let cachedGcsClient = null;
const collectionStore = createJsonStore({ prefix: 'posts', getBucket: getGcsBucket, getDirectory: getDataDir });
const withLock = collectionStore.run;

function getDataDir() {
  const candidates = [
    process.env.POSTS_DATA_DIR,
    process.env.PORTAL_DATA_DIR,
    process.env.ADMIN_DATA_DIR,
    path.join(process.cwd(), '.data', 'posts'),
    path.join(tmpdir(), 'gsdd-posts-data'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      const target = dir.endsWith('posts') ? dir : path.join(dir, 'posts');
      if (!existsSync(target)) mkdirSync(target, { recursive: true });
      const imgDir = path.join(target, 'images');
      if (!existsSync(imgDir)) mkdirSync(imgDir, { recursive: true });
      return target;
    } catch {
      // Try next candidate directory
    }
  }
  const fallback = path.join(tmpdir(), 'gsdd-posts-data');
  if (!existsSync(fallback)) mkdirSync(fallback, { recursive: true });
  return fallback;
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

const readJson = collectionStore.read;
const writeJson = collectionStore.write;

export function detectPostImageType(buffer, filename = '', declaredMime = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { ok: false, error: 'Image file is empty or too small.' };
  }
  if (buffer.length > POST_MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Each image must be 2 MB or smaller.' };
  }

  const extMatch = String(filename || '').trim().match(/\.([a-z0-9]+)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  if (!CONTENT_TYPE_BY_EXT[ext]) {
    return { ok: false, error: 'Only JPG, PNG, GIF, and WebP images are supported.' };
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isGif =
    buffer.toString('ascii', 0, 6) === 'GIF87a' ||
    buffer.toString('ascii', 0, 6) === 'GIF89a';
  const isWebp =
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';

  let detectedExt = null;
  if (isJpeg) detectedExt = ext === 'jpeg' ? 'jpeg' : 'jpg';
  else if (isPng) detectedExt = 'png';
  else if (isGif) detectedExt = 'gif';
  else if (isWebp) detectedExt = 'webp';

  if (!detectedExt) {
    return { ok: false, error: 'File contents do not match a valid JPG, PNG, GIF, or WebP image.' };
  }

  const normExt = ext === 'jpeg' ? 'jpg' : ext;
  const normDetected = detectedExt === 'jpeg' ? 'jpg' : detectedExt;
  if (normExt !== normDetected) {
    return { ok: false, error: 'Image file extension does not match its actual image content.' };
  }

  const canonicalMime = CONTENT_TYPE_BY_EXT[detectedExt];
  const cleanDeclared = String(declaredMime || '').split(';')[0].trim().toLowerCase();
  if (cleanDeclared && cleanDeclared !== 'application/octet-stream') {
    const normalizedDeclared = cleanDeclared === 'image/jpg' ? 'image/jpeg' : cleanDeclared;
    if (normalizedDeclared !== canonicalMime) {
      return { ok: false, error: 'Declared MIME type does not match image contents.' };
    }
  }

  return { ok: true, ext: detectedExt, contentType: canonicalMime };
}

async function savePostImageBuffer({ buffer, ext, contentType, originalName }) {
  const id = `img-${randomUUID().slice(0, 12)}.${ext}`;
  const bucket = getGcsBucket();
  if (bucket) {
    await bucket.file(`posts/images/${id}`).save(buffer, {
      contentType,
      resumable: false,
    });
  } else {
    const imgPath = path.join(getDataDir(), 'images', id);
    const temp = `${imgPath}.tmp.${randomBytes(4).toString('hex')}`;
    writeFileSync(temp, buffer);
    renameSync(temp, imgPath);
  }

  return {
    id,
    filename: id,
    originalName: String(originalName || id).slice(0, 140),
    contentType,
    size: buffer.length,
    src: `/api/posts/images/${id}`,
  };
}

async function deleteStoredImageFile(filename) {
  if (!filename || !SAFE_IMAGE_FILENAME.test(filename)) return;
  const bucket = getGcsBucket();
  if (bucket) {
    try {
      await bucket.file(`posts/images/${filename}`).delete({ ignoreNotFound: true });
    } catch (err) {
      console.warn('[posts-store] failed to delete stored image (GCS)', filename, err?.message || err);
    }
    return;
  }
  const imgPath = path.join(getDataDir(), 'images', filename);
  try {
    if (existsSync(imgPath)) unlinkSync(imgPath);
  } catch (err) {
    console.warn('[posts-store] failed to delete stored image (local)', filename, err?.message || err);
  }
}

export async function readPostImage(filename) {
  const clean = String(filename || '').trim();
  if (!SAFE_IMAGE_FILENAME.test(clean)) return null;

  const ext = clean.split('.').pop().toLowerCase();
  const contentType = CONTENT_TYPE_BY_EXT[ext] || 'application/octet-stream';

  const bucket = getGcsBucket();
  if (bucket) {
    try {
      const [buffer] = await bucket.file(`posts/images/${clean}`).download();
      return { buffer, contentType };
    } catch {
      return null;
    }
  }

  const imgPath = path.join(getDataDir(), 'images', clean);
  if (!existsSync(imgPath)) return null;
  return { buffer: readFileSync(imgPath), contentType };
}

function buildInitialPosts() {
  return [
    {
      id: 'post-activity-2026-01',
      type: 'activity',
      title: 'Community Digital Literacy & Computer Orientation Workshop — Raniganj',
      descriptionHtml:
        '<p>Global Skills &amp; Digital Development Foundation hosted an introductory computer awareness and safe digital services workshop for youth and school students in Raniganj, Araria, Bihar.</p><ul><li>Hands-on basic typing, internet safety, and online citizen services navigation</li><li>Guidance on digital scholarships and government welfare portals</li></ul>',
      images: [
        {
          id: 'seed-computer-lab',
          filename: null,
          originalName: 'computer-lab.jpg',
          contentType: 'image/jpeg',
          size: 0,
          src: '/images/computer-lab.jpg',
        },
        {
          id: 'seed-community-learning',
          filename: null,
          originalName: 'community-learning.jpg',
          contentType: 'image/jpeg',
          size: 0,
          src: '/media/community-learning.jpg',
        },
      ],
      createdAt: '2026-03-04T10:30:00.000Z',
      updatedAt: '2026-03-04T10:30:00.000Z',
    },
    {
      id: 'post-press-2026-01',
      type: 'press',
      title: 'GSDD Foundation Announces Rural Women Skill & Health Outreach Initiative',
      descriptionHtml:
        '<h2>Strengthening Self-Reliance in Araria District</h2><p>GSDD Foundation (Section 8 Non-Profit, CIN: U88900BR2026NPL086114) outlined its community roadmap covering women’s tailoring skills, preventive health awareness, and youth education support across Raniganj and surrounding blocks.</p><blockquote>Empowering people, developing skills, and transforming communities through inclusive participation.</blockquote>',
      images: [
        {
          id: 'seed-women-workshop',
          filename: null,
          originalName: 'women-workshop.jpg',
          contentType: 'image/jpeg',
          size: 0,
          src: '/media/women-workshop.jpg',
        },
        {
          id: 'seed-health-check',
          filename: null,
          originalName: 'health-check.jpg',
          contentType: 'image/jpeg',
          size: 0,
          src: '/images/health-check.jpg',
        },
      ],
      createdAt: '2026-02-26T14:15:00.000Z',
      updatedAt: '2026-02-26T14:15:00.000Z',
    },
  ];
}

function buildInitialNews() {
  return [
    {
      id: 'news-2026-01',
      slug: 'free-digital-skills-youth-awareness-drive-raniganj',
      title: 'Free Digital Skills & Youth Awareness Drive Opens Registration in Raniganj',
      description:
        'Youth and community learners in Araria district can now enquire about upcoming computer basics, cyber hygiene, and career guidance workshops organized by GSDD Foundation.',
      image: {
        id: 'seed-news-1',
        filename: null,
        src: '/media/community-classroom.jpg',
      },
      status: 'active',
      createdAt: '2026-03-05T09:00:00.000Z',
      updatedAt: '2026-03-05T09:00:00.000Z',
    },
    {
      id: 'news-2026-02',
      slug: 'preventive-health-maternal-hygiene-awareness-camp',
      title: 'Preventive Health & Maternal Hygiene Awareness Camp Summary',
      description:
        'Community volunteers and medical advisors conducted awareness sessions emphasizing clean drinking water, nutrition, and early screening in rural panchayats.',
      image: {
        id: 'seed-news-2',
        filename: null,
        src: '/media/community-health.jpg',
      },
      status: 'active',
      createdAt: '2026-02-20T11:30:00.000Z',
      updatedAt: '2026-02-20T11:30:00.000Z',
    },
    {
      id: 'news-2026-04',
      slug: 'swasthya-suraksha-health-card-partner-hospital-network-launched',
      title: 'Swasthya Suraksha Health Card & Partner Hospital Network Launched',
      description:
        'GSDD Foundation has launched the Swasthya Suraksha Health Card with a growing network of partner hospitals, clinics, labs and medical stores across Araria district. Families can apply online, download or renew their card, and verify partner facilities before visiting — bringing affordable, cashless-support healthcare closer to every village.',
      image: {
        id: 'seed-news-4',
        filename: null,
        src: '/images/health-check.jpg',
      },
      status: 'active',
      createdAt: '2026-03-12T09:00:00.000Z',
      updatedAt: '2026-03-12T09:00:00.000Z',
    },
    {
      id: 'news-2026-05',
      slug: 'state-district-block-panchayat-coordinator-recruitment-open',
      title: 'State, District, Block & Panchayat Coordinator Recruitment Open',
      description:
        'GSDD Foundation is recruiting coordinators at state, district, block and panchayat levels to lead digital literacy camps, health awareness drives and women’s livelihood programmes in their own communities. Interested candidates can explore open roles and apply through the Jobs page today.',
      image: {
        id: 'seed-news-5',
        filename: null,
        src: '/media/community-gathering.jpg',
      },
      status: 'active',
      createdAt: '2026-03-10T09:00:00.000Z',
      updatedAt: '2026-03-10T09:00:00.000Z',
    },
    {
      id: 'news-2026-06',
      slug: 'digital-literacy-cyber-awareness-camps-expanded-araria',
      title: 'Digital Literacy & Cyber Awareness Camps Expanded Across Araria',
      description:
        'Building on the Raniganj workshop series, GSDD Foundation has expanded free digital literacy and cyber awareness camps to additional blocks in Araria district. Sessions cover computer basics, safe internet use, government service portals and protection from online fraud for students, youth and first-time smartphone users.',
      image: {
        id: 'seed-news-6',
        filename: null,
        src: '/images/computer-lab.jpg',
      },
      status: 'active',
      createdAt: '2026-03-08T09:00:00.000Z',
      updatedAt: '2026-03-08T09:00:00.000Z',
    },
    {
      id: 'news-2026-07',
      slug: '80g-12a-tax-exempt-donations-auto-pay-support-live',
      title: '80G & 12A Tax-Exempt Donations & Auto-Pay Support Now Live',
      description:
        'Donations to GSDD Foundation are now supported with Section 80G benefits for eligible donors, with verified receipts issued after settlement confirmation. Supporters can give via UPI, card or net banking, set up a monthly Auto Pay donation, download their Donor Card and track every receipt in Donation History.',
      image: {
        id: 'seed-news-7',
        filename: null,
        src: '/media/community-learning.jpg',
      },
      status: 'active',
      createdAt: '2026-03-06T12:00:00.000Z',
      updatedAt: '2026-03-06T12:00:00.000Z',
    },
    {
      id: 'news-2026-03-draft',
      slug: 'upcoming-women-self-help-group-tailoring-batch',
      title: 'Upcoming Women Self-Help Group Tailoring Batch (Draft)',
      description:
        'Draft circular for upcoming women livelihood training schedule and center equipment checklist.',
      image: null,
      status: 'draft',
      createdAt: '2026-03-06T08:00:00.000Z',
      updatedAt: '2026-03-06T08:00:00.000Z',
    },
  ];
}

// Mirror json-store.js processedSeed gating: demo news seeds are disabled
// unless explicitly opted in via GSDD_DEMO_DATA=1 or ENABLE_DEMO_SEED_DATA=true.
function demoSeedAllowed() {
  return (
    process.env.GSDD_DEMO_DATA === '1' ||
    process.env.ENABLE_DEMO_SEED_DATA === 'true'
  );
}

// ---------------------------------------------------------------------------
// Posts CRUD
// ---------------------------------------------------------------------------

export async function listPosts({ filter = 'all' } = {}) {
  const posts = await readJson('posts', buildInitialPosts);
  const cleanFilter = String(filter || 'all').trim().toLowerCase();
  const filtered =
    cleanFilter === 'press' || cleanFilter === 'activity'
      ? posts.filter((p) => p.type === cleanFilter)
      : posts;
  return filtered.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getPostById(id) {
  const posts = await readJson('posts', buildInitialPosts);
  return posts.find((p) => p.id === id) || null;
}

export async function createPost({ type, title, descriptionHtml, imageFiles = [] }) {
  const cleanType = String(type || '').trim().toLowerCase();
  if (!POST_TYPES.includes(cleanType)) {
    return { ok: false, status: 400, error: 'Post type must be Press/Media Post or Activity Post.' };
  }

  const cleanTitle = String(title || '').trim().slice(0, 200);
  if (!cleanTitle) {
    return { ok: false, status: 400, error: 'Post title is required.' };
  }

  const sanitizedHtml = sanitizeRichHtml(descriptionHtml);
  if (!stripHtmlToText(sanitizedHtml)) {
    return { ok: false, status: 400, error: 'Post description is required.' };
  }

  if (imageFiles.length > POST_MAX_IMAGES) {
    return { ok: false, status: 400, error: `Maximum ${POST_MAX_IMAGES} images are allowed per post.` };
  }

  const validated = [];
  for (const file of imageFiles) {
    const check = detectPostImageType(file.buffer, file.filename, file.contentType);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    validated.push({ ...file, ext: check.ext, contentType: check.contentType });
  }

  const savedImages = [];
  try {
    for (const item of validated) {
      savedImages.push(await savePostImageBuffer(item));
    }
  } catch (err) {
    for (const img of savedImages) await deleteStoredImageFile(img.filename);
    throw err;
  }

  return withLock('posts', async () => {
    const posts = await readJson('posts', buildInitialPosts);
    const now = new Date().toISOString();
    const record = {
      id: `post-${randomUUID().slice(0, 10)}`,
      type: cleanType,
      title: cleanTitle,
      descriptionHtml: sanitizedHtml,
      images: savedImages,
      createdAt: now,
      updatedAt: now,
    };
    posts.unshift(record);
    await writeJson('posts', posts);
    return { ok: true, status: 201, post: record };
  });
}

export async function updatePost(id, { type, title, descriptionHtml, deletedImageIds = [], newImageFiles = [] }) {
  const cleanType = String(type || '').trim().toLowerCase();
  if (!POST_TYPES.includes(cleanType)) {
    return { ok: false, status: 400, error: 'Post type must be Press/Media Post or Activity Post.' };
  }

  const cleanTitle = String(title || '').trim().slice(0, 200);
  if (!cleanTitle) {
    return { ok: false, status: 400, error: 'Post title is required.' };
  }

  const sanitizedHtml = sanitizeRichHtml(descriptionHtml);
  if (!stripHtmlToText(sanitizedHtml)) {
    return { ok: false, status: 400, error: 'Post description is required.' };
  }

  const validatedNew = [];
  for (const file of newImageFiles) {
    const check = detectPostImageType(file.buffer, file.filename, file.contentType);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    validatedNew.push({ ...file, ext: check.ext, contentType: check.contentType });
  }

  const uploadedNew = [];
  const result = await withLock('posts', async () => {
    const posts = await readJson('posts', buildInitialPosts);
    const idx = posts.findIndex((p) => p.id === id);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Post not found.' };
    }

    const current = posts[idx];
    const deleteSet = new Set(Array.isArray(deletedImageIds) ? deletedImageIds.map(String) : []);
    const remainingImages = (current.images || []).filter((img) => !deleteSet.has(img.id));

    if (remainingImages.length + validatedNew.length > POST_MAX_IMAGES) {
      return {
        ok: false,
        status: 400,
        error: `Maximum ${POST_MAX_IMAGES} images total allowed per post (existing + new).`,
      };
    }

    if (uploadedNew.length === 0) try {
      for (const item of validatedNew) {
        uploadedNew.push(await savePostImageBuffer(item));
      }
    } catch (err) {
      for (const img of uploadedNew) await deleteStoredImageFile(img.filename);
      throw err;
    }

    const removedImages = (current.images || []).filter((img) => deleteSet.has(img.id));
    posts[idx] = {
      ...current,
      type: cleanType,
      title: cleanTitle,
      descriptionHtml: sanitizedHtml,
      images: [...remainingImages, ...uploadedNew],
      updatedAt: new Date().toISOString(),
    };
    await writeJson('posts', posts);
    return { ok: true, status: 200, post: posts[idx], removedImages };
  });
  if (!result.ok) {
    for (const image of uploadedNew) await deleteStoredImageFile(image.filename);
    return result;
  }
  const { removedImages, ...response } = result;
  for (const image of removedImages) await deleteStoredImageFile(image.filename);
  return response;
}

export async function deletePost(id) {
  return withLock('posts', async () => {
    const posts = await readJson('posts', buildInitialPosts);
    const target = posts.find((p) => p.id === id);
    if (!target) {
      return { ok: false, status: 404, error: 'Post not found.' };
    }

    const next = posts.filter((p) => p.id !== id);
    await writeJson('posts', next);
    for (const img of target.images || []) {
      if (img.filename) await deleteStoredImageFile(img.filename);
    }
    return { ok: true, status: 200, deletedId: id };
  });
}

export async function bulkDeletePosts(ids = []) {
  const idSet = new Set((Array.isArray(ids) ? ids : []).map((v) => String(v || '').trim()).filter(Boolean));
  if (idSet.size === 0) {
    return { ok: false, status: 400, error: 'Select at least one post to delete.' };
  }

  return withLock('posts', async () => {
    const posts = await readJson('posts', buildInitialPosts);
    const removed = posts.filter((p) => idSet.has(p.id));
    if (removed.length === 0) {
      return { ok: false, status: 404, error: 'No matching posts found.' };
    }

    const remaining = posts.filter((p) => !idSet.has(p.id));
    await writeJson('posts', remaining);
    for (const post of removed) {
      for (const img of post.images || []) {
        if (img.filename) await deleteStoredImageFile(img.filename);
      }
    }
    return { ok: true, status: 200, deletedCount: removed.length, deletedIds: removed.map((p) => p.id) };
  });
}

// ---------------------------------------------------------------------------
// News Management CRUD
// ---------------------------------------------------------------------------

export async function listNews({ type = 'all' } = {}) {
  const stored = await readJson('news', buildInitialNews);
  // A persisted-but-empty collection (e.g. initialized while production
  // demo-gating blanked the seed, or emptied in a demo workspace) must never
  // leave the homepage news box or /news/ empty in dev/demo.
  const items =
    Array.isArray(stored) && stored.length === 0 && demoSeedAllowed()
      ? buildInitialNews()
      : stored;
  const cleanType = String(type || 'all').trim().toLowerCase();
  const filtered =
    cleanType === 'active' || cleanType === 'draft'
      ? items.filter((n) => n.status === cleanType)
      : items;
  return filtered.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function createNewsItem({ title, description, status = 'active', imageFile = null }) {
  const cleanTitle = String(title || '').trim().slice(0, 200);
  const cleanDesc = String(description || '').trim().slice(0, 5000);
  const cleanStatus = NEWS_STATUSES.includes(String(status).toLowerCase()) ? String(status).toLowerCase() : 'active';

  if (!cleanTitle || !cleanDesc) {
    return { ok: false, status: 400, error: 'News title and description are required.' };
  }

  let savedImage = null;
  if (imageFile) {
    const check = detectPostImageType(imageFile.buffer, imageFile.filename, imageFile.contentType);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    savedImage = await savePostImageBuffer({ ...imageFile, ext: check.ext, contentType: check.contentType });
  }

  return withLock('news', async () => {
    const items = await readJson('news', buildInitialNews);
    const now = new Date().toISOString();
    const record = {
      id: `news-${randomUUID().slice(0, 10)}`,
      title: cleanTitle,
      description: cleanDesc,
      image: savedImage,
      status: cleanStatus,
      createdAt: now,
      updatedAt: now,
    };
    items.unshift(record);
    await writeJson('news', items);
    return { ok: true, status: 201, news: record };
  });
}

export async function updateNewsItem(id, { title, description, status, removeImage = false, imageFile = null }) {
  return withLock('news', async () => {
    const items = await readJson('news', buildInitialNews);
    const idx = items.findIndex((n) => n.id === id);
    if (idx === -1) return { ok: false, status: 404, error: 'News article not found.' };

    const current = items[idx];
    const cleanTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : current.title;
    const cleanDesc = typeof description === 'string' && description.trim() ? description.trim().slice(0, 5000) : current.description;
    const cleanStatus =
      typeof status === 'string' && NEWS_STATUSES.includes(status.toLowerCase())
        ? status.toLowerCase()
        : current.status;

    let nextImage = current.image || null;
    let uploadedReplacement = null;
    let oldImageFilenameToDelete = null;
    if (imageFile) {
      const check = detectPostImageType(imageFile.buffer, imageFile.filename, imageFile.contentType);
      if (!check.ok) {
        return { ok: false, status: 400, error: check.error };
      }
      uploadedReplacement = await savePostImageBuffer({ ...imageFile, ext: check.ext, contentType: check.contentType });
      if (current.image?.filename && current.image.filename !== uploadedReplacement.filename) {
        oldImageFilenameToDelete = current.image.filename;
      }
      nextImage = uploadedReplacement;
    } else if (removeImage && current.image) {
      oldImageFilenameToDelete = current.image.filename || null;
      nextImage = null;
    }

    items[idx] = {
      ...current,
      title: cleanTitle,
      description: cleanDesc,
      status: cleanStatus,
      image: nextImage,
      updatedAt: new Date().toISOString(),
    };
    try {
      await writeJson('news', items);
    } catch (err) {
      if (uploadedReplacement?.filename) await deleteStoredImageFile(uploadedReplacement.filename);
      throw err;
    }
    // Delete the old image only AFTER the collection write succeeds.
    if (oldImageFilenameToDelete) await deleteStoredImageFile(oldImageFilenameToDelete);
    return { ok: true, status: 200, news: items[idx] };
  });
}

export async function deleteNewsItems(ids = []) {
  const idSet = new Set((Array.isArray(ids) ? ids : []).map((v) => String(v || '').trim()).filter(Boolean));
  if (idSet.size === 0) {
    return { ok: false, status: 400, error: 'Select at least one news item to delete.' };
  }

  return withLock('news', async () => {
    const items = await readJson('news', buildInitialNews);
    const removed = items.filter((n) => idSet.has(n.id));
    if (removed.length === 0) return { ok: false, status: 404, error: 'News item not found.' };

    const remaining = items.filter((n) => !idSet.has(n.id));
    await writeJson('news', remaining);
    for (const item of removed) {
      if (item.image?.filename) await deleteStoredImageFile(item.image.filename);
    }
    return { ok: true, status: 200, deletedCount: removed.length };
  });
}
