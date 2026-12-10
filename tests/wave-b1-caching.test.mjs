// Wave B1 caching tests: TTL read cache, write invalidation, isolated keys,
// transaction bypass, gallery listing cache, ISR exports, public Cache-Control.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');

async function main() {
  // --- json-store TTL cache ---
  const { createJsonStore } = await import('../app/lib/json-store.js');
  const dirA = await mkdtemp(path.join(tmpdir(), 'waveb1-a-'));
  const dirB = await mkdtemp(path.join(tmpdir(), 'waveb1-b-'));
  try {
    await writeFile(path.join(dirA, 'coll.json'), JSON.stringify([{ id: 1 }]));
    await writeFile(path.join(dirB, 'coll.json'), JSON.stringify([{ id: 99 }]));
    const storeA = createJsonStore({ prefix: 'testb1', getBucket: () => null, getDirectory: () => dirA });
    const storeB = createJsonStore({ prefix: 'testb1', getBucket: () => null, getDirectory: () => dirB });

    const first = await storeA.read('coll');
    assert.deepEqual(first, [{ id: 1 }], 'first read loads from disk');

    // Clone isolation: mutating a returned value must not pollute the cache.
    first.push({ id: 'mutant' });
    assert.deepEqual(await storeA.read('coll'), [{ id: 1 }], 'cached value is cloned on read');

    // Local filesystem cache validates file mtime/size so external disk writes are immediately visible.
    await writeFile(path.join(dirA, 'coll.json'), JSON.stringify([{ id: 2, updated: true }]));
    assert.deepEqual(await storeA.read('coll'), [{ id: 2, updated: true }], 'local stat check detects external disk change');

    // Isolated dataDir keys never collide.
    assert.deepEqual(await storeB.read('coll'), [{ id: 99 }], 'isolated dataDir does not collide');

    // Mock GCS bucket: pure TTL hit avoids network download, transaction bypasses cache, write invalidates.
    let gcsDownloads = 0;
    let gcsPayload = JSON.stringify([{ id: 10 }]);
    let gcsGen = '1';
    const mockBucket = {
      name: 'waveb1-mock-bucket',
      file() {
        return {
          async getMetadata() { return [{ generation: gcsGen }]; },
          async download() { gcsDownloads++; return [Buffer.from(gcsPayload)]; },
          async save(payload) { gcsPayload = payload; gcsGen = String(Number(gcsGen) + 1); },
        };
      },
    };
    const gcsStore = createJsonStore({ prefix: 'testb1', getBucket: () => mockBucket, getDirectory: () => dirA });
    assert.deepEqual(await gcsStore.read('coll'), [{ id: 10 }]);
    assert.equal(gcsDownloads, 1, 'initial GCS read downloads once');
    gcsPayload = JSON.stringify([{ id: 20 }]);
    gcsGen = '2';
    assert.deepEqual(await gcsStore.read('coll'), [{ id: 10 }], 'GCS TTL cache hit avoids network round-trip');
    assert.equal(gcsDownloads, 1, 'GCS download count unchanged on TTL hit');
    let seenInTx;
    await gcsStore.run('coll', async () => {
      seenInTx = await gcsStore.read('coll');
      assert.deepEqual(seenInTx, [{ id: 20 }], 'transaction bypasses GCS cache');
      await gcsStore.write('coll', [{ id: 30 }]);
    });
    assert.deepEqual(seenInTx, [{ id: 20 }]);
    assert.deepEqual(await gcsStore.read('coll'), [{ id: 30 }], 'write invalidates GCS cache immediately');
    console.log('json-store cache: ok');
  } finally {
    await rm(dirA, { recursive: true, force: true });
    await rm(dirB, { recursive: true, force: true });
  }

  // --- gallery-store listing cache + invalidation ---
  const galleryDir = await mkdtemp(path.join(tmpdir(), 'waveb1-gallery-'));
  try {
    process.env.GALLERY_DATA_DIR = galleryDir;
    delete process.env.GALLERY_BUCKET;
    const manifest = { version: 1, uploaded: [], hiddenOriginals: [], customizedOriginals: [] };
    await writeFile(path.join(galleryDir, 'manifest.json'), JSON.stringify(manifest));
    const gallery = await import('../app/lib/gallery-store.js');
    const list1 = await gallery.listGalleryPhotos();
    assert.ok(Array.isArray(list1) && list1.length > 0, 'seed originals listed');
    const firstId = list1[0].id;

    // External manifest hide is masked by TTL cache on the next read.
    await writeFile(path.join(galleryDir, 'manifest.json'), JSON.stringify({ ...manifest, hiddenOriginals: [firstId] }));
    const list2 = await gallery.listGalleryPhotos();
    assert.ok(list2.some((p) => p.id === firstId), 'gallery TTL hit serves cached listing');

    // Mutation invalidates: after add, fresh listing reflects the hide + upload.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    const added = await gallery.addGalleryPhoto({ buffer: png, contentType: 'image/png', extension: 'png', date: '2026-01-15', alt: 'Wave B1 cache test photo' });
    const list3 = await gallery.listGalleryPhotos();
    assert.ok(list3.some((p) => p.id === added.id), 'upload invalidates gallery cache and is listed');
    assert.ok(!list3.some((p) => p.id === firstId), 'fresh listing honors externally hidden original after invalidation');

    await gallery.removeGalleryPhoto(added.id);
    const list4 = await gallery.listGalleryPhotos();
    assert.ok(!list4.some((p) => p.id === added.id), 'delete invalidates gallery cache');
    console.log('gallery-store cache: ok');
  } finally {
    delete process.env.GALLERY_DATA_DIR;
    await rm(galleryDir, { recursive: true, force: true });
  }

  // --- api-client cache defaults (behavioral, stubbed fetch) ---
  const { apiFetch } = await import('../app/lib/api-client.js');
  const originalFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, opts) => { seen.push({ url, opts }); return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  try {
    await apiFetch('/api/member/me/');
    await apiFetch('/api/news/', { publicRead: true });
    await apiFetch('/api/admin/x/', { cache: 'default' });
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(seen[0].opts.cache, 'no-store', 'apiFetch defaults to no-store');
  assert.equal(seen[1].opts.cache, 'default', 'publicRead opts into HTTP cache');
  assert.equal(seen[2].opts.cache, 'default', 'explicit cache option wins');
  console.log('api-client: ok');

  // --- ISR exports on public listing pages ---
  const isrPages = ['gallery', 'news', 'events', 'projects', 'campaigns', 'internships', 'achievements', 'press-release', 'activity-post', 'management-body'];
  for (const page of isrPages) {
    const src = await read(`app/${page}/page.jsx`);
    assert.match(src, /export const revalidate = 60;/, `${page} uses ISR revalidate=60`);
    assert.doesNotMatch(src, /force-dynamic/, `${page} no longer force-dynamic`);
  }
  console.log(`ISR pages (${isrPages.length}): ok`);

  // --- Public GET Cache-Control (source contract; handlers need Next runtime) ---
  const publicRoutes = [
    'app/api/gallery/route.js', 'app/api/news/route.js', 'app/api/posts/route.js',
    'app/api/public/projects/route.js', 'app/api/public/jobs/route.js', 'app/api/public/events/route.js',
    'app/api/public/campaigns/route.js', 'app/api/public/internships/route.js', 'app/api/public/members/route.js',
    'app/api/public/beneficiaries/route.js', 'app/api/public/donations/route.js',
  ];
  for (const rel of publicRoutes) {
    const src = await read(rel);
    assert.match(src, /public, max-age=15, s-maxage=60, stale-while-revalidate=300/, `${rel} sets public s-maxage header`);
  }
  // Private/personal lookups and error-prone routes must never get s-maxage.
  for (const rel of ['app/api/public/complaints/route.js', 'app/api/public/autopay/route.js', 'app/api/public/forgot-password/route.js']) {
    const src = await read(rel);
    assert.doesNotMatch(src, /s-maxage/, `${rel} must not be publicly cached`);
  }
  // Verify-by-code branches keep no-store (jsonResponse default), only the
  // public listing branch uses publicJson in internships/members.
  const internshipsSrc = await read('app/api/public/internships/route.js');
  assert.match(internshipsSrc, /verifyCert[\s\S]*?jsonResponse/, 'internship cert verify stays uncached');
  console.log(`public Cache-Control sources (${publicRoutes.length}): ok`);

  // --- Admin writes bust ISR via shared revalidatePublicPaths helper ---
  // next.config.mjs sets trailingSlash: true, so prerendered ISR pages are
  // tagged with a trailing slash; the helper must bust both spellings.
  const nextConfigSrc = await read('next.config.mjs');
  assert.match(nextConfigSrc, /trailingSlash:\s*true/, 'next.config enables trailingSlash');
  const helperSrc = await read('app/lib/revalidate-public.js');
  assert.match(helperSrc, /revalidatePath\(clean, 'page'\)/, 'helper revalidates clean path as page');
  assert.match(helperSrc, /revalidatePath\(withSlash\)/, 'helper revalidates trailing-slash path');
  const adminRoutes = [
    'app/api/admin/gallery/route.js', 'app/api/admin/posts/route.js', 'app/api/admin/posts/[id]/route.js',
    'app/api/admin/posts/bulk-delete/route.js', 'app/api/admin/news/route.js', 'app/api/admin/campaigns/route.js',
    'app/api/admin/operations/events/route.js', 'app/api/admin/operations/projects/route.js',
    'app/api/admin/operations/internships/route.js', 'app/api/admin/operations/jobs/route.js',
    'app/api/admin/membership-suite/management-body/route.js',
  ];
  for (const rel of adminRoutes) {
    const src = await read(rel);
    assert.match(src, /import \{ revalidatePublicPaths \} from '[^']*lib\/revalidate-public'/, `${rel} imports revalidatePublicPaths`);
    assert.match(src, /revalidatePublicPaths\(/, `${rel} calls revalidatePublicPaths`);
    assert.doesNotMatch(src, /bustPublicPaths/, `${rel} has no local bustPublicPaths helper`);
    assert.doesNotMatch(src, /from 'next\/cache'/, `${rel} does not call revalidatePath directly`);
  }
  console.log(`admin revalidatePublicPaths (${adminRoutes.length} files): ok`);

  // --- Gallery payload trim ---
  const galleryPage = await read('app/gallery/page.jsx');
  assert.doesNotMatch(galleryPage, /date: photo\.date/, 'SSR per-photo date trimmed (dateKey carries it)');
  const photoGallery = await read('app/components/PhotoGallery.jsx');
  assert.doesNotMatch(photoGallery, /photoIndex,/, 'unused photoIndex removed from client flatten');
  console.log('gallery payload trim: ok');

  console.log('wave-b1-caching: PASS');
}

main().catch((error) => { console.error('wave-b1-caching: FAIL', error); process.exit(1); });
