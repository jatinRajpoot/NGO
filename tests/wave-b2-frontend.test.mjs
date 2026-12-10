import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';

// Wave B2: portal-only CSS route-split, isolated visibility-aware clock,
// and lazy dashboard chunks. Source-level checks only (no server needed).
const require = createRequire(import.meta.url);
const { parseSync } = require('next/dist/compiled/babel/core');
const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const movedSelectors = [
  '.table-responsive',
  '.donor-table-container',
  '.adm-table-wrap',
  '.team-portal-header',
  '.team-portal-workspace',
  '.team-portal-sidebar',
  '.team-portal-card-head',
  '.coordinator-grid-layout',
];

test('root layout: public CSS stays, portal-responsive.css is not imported there', async () => {
  const layout = await read('app/layout.jsx');
  for (const css of ['globals.css', 'mobile-layout.css', 'public-pages.css', 'classic-portal.css', 'redesign.css']) {
    assert.ok(layout.includes(`'./${css}'`), `root layout must still import ${css} (styles public header/home)`);
  }
  assert.ok(!layout.includes('portal-responsive.css'), 'root layout must not import portal-only CSS');
});

test('mobile-layout.css: portal-only rules moved out, public rules retained', async () => {
  const mobile = await read('app/mobile-layout.css');
  const portal = await read('app/portal-responsive.css');
  for (const sel of movedSelectors) {
    assert.ok(portal.includes(sel), `portal-responsive.css must contain ${sel}`);
    assert.ok(!mobile.includes(sel), `mobile-layout.css must no longer contain ${sel}`);
  }
  for (const kept of ['.mobile-nav-line', '[role="dialog"]', '.mobile-nav > summary']) {
    assert.ok(mobile.includes(kept), `mobile-layout.css must keep public rule ${kept}`);
  }
});

test('portal layouts import the split CSS; public JSX never uses the moved selectors', async () => {
  const expected = {
    'app/admin/layout.jsx': "../portal-responsive.css",
    'app/donor/layout.jsx': "../portal-responsive.css",
    'app/coordinator/layout.jsx': "../portal-responsive.css",
    'app/team/portal/layout.jsx': "../../portal-responsive.css",
  };
  for (const [file, spec] of Object.entries(expected)) {
    const src = await read(file);
    assert.ok(src.includes(`'${spec}'`), `${file} must import ${spec}`);
  }
  const portalPrefixes = ['app/admin/', 'app/member/', 'app/donor/', 'app/coordinator/', 'app/team/portal/', 'app/team/login/'];
  async function jsxFiles(dir) {
    const entries = await readdir(path.join(root, dir), { withFileTypes: true });
    const nested = await Promise.all(entries.map((e) => {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) return jsxFiles(rel);
      return /\.(jsx|js)$/.test(e.name) ? [rel] : [];
    }));
    return nested.flat();
  }
  const publicFiles = (await jsxFiles('app')).filter((f) => !portalPrefixes.some((p) => f.startsWith(p)));
  for (const file of publicFiles) {
    const src = await read(file);
    for (const sel of movedSelectors) {
      assert.ok(!src.includes(sel.slice(1)), `${file} (public) must not use moved selector ${sel}`);
    }
  }
});

test('PortalControls: isolated LiveClock leaf, both intervals visibility-aware', async () => {
  const src = await read('app/components/PortalControls.jsx');
  assert.ok(src.includes('export function LiveClock()'), 'LiveClock leaf must be exported');
  const clockBlock = src.slice(src.indexOf('export function LiveClock()'), src.indexOf('export function PortalClock()'));
  assert.ok(clockBlock.includes('useState'), 'LiveClock owns its second tick state');
  assert.ok(clockBlock.includes('setInterval(update, 1000)'), 'LiveClock keeps the 1s interval inside the leaf');
  assert.ok(clockBlock.includes('document.hidden'), 'LiveClock pauses when the tab is hidden');
  assert.ok(clockBlock.includes("addEventListener('visibilitychange'"), 'LiveClock listens for visibilitychange');
  assert.ok(clockBlock.includes("removeEventListener('visibilitychange'"), 'LiveClock cleans up its listener');
  assert.ok(src.includes('export function PortalClock()'), 'PortalClock export preserved');
  assert.ok(src.slice(src.indexOf('export function PortalClock()')).includes('<LiveClock />'), 'PortalClock delegates to LiveClock');
  const annBlock = src.slice(src.indexOf('export function PortalAnnouncements()'));
  assert.ok(annBlock.includes('tabHidden'), 'announcements ticker tracks tab visibility');
  assert.ok(annBlock.includes("addEventListener('visibilitychange'"), 'announcements ticker is visibility-aware');
  assert.ok(annBlock.includes('manualPaused || tabHidden'), 'ticker interval skips while hidden or manually paused');
});

test('dashboards: heavy conditional views are lazy chunks with identical copy', async () => {
  const donorPage = await read('app/donor/dashboard/page.jsx');
  assert.ok(donorPage.includes("import dynamic from 'next/dynamic'"), 'donor page must use next/dynamic');
  assert.ok(donorPage.includes("import('./DashboardModals')"), 'donor modals must be a lazy chunk');
  assert.ok(!donorPage.includes('function numberToWords'), 'numberToWords must move into the lazy chunk');
  const donorModals = await read('app/donor/dashboard/DashboardModals.jsx');
  for (const copy of ['Official Section 80G Donation Receipt', 'Cancel Recurring Pledge', 'function numberToWords']) {
    assert.ok(donorModals.includes(copy), `DashboardModals must keep copy: ${copy}`);
  }
  const memberPage = await read('app/member/dashboard/page.jsx');
  assert.ok(memberPage.includes("import('./CertificatesTab')"), 'member certificates must be a lazy chunk');
  const certs = await read('app/member/dashboard/CertificatesTab.jsx');
  for (const copy of ['Certificates & Letters', 'Certificate of Membership', 'Letter of Appointment', 'onCertSubtabChange']) {
    assert.ok(certs.includes(copy), `CertificatesTab must keep copy/behavior: ${copy}`);
  }
});

test('fonts: only the never-referenced Plus Jakarta 500 weight is trimmed', async () => {
  const layout = await read('app/layout.jsx');
  assert.ok(layout.includes("weight: ['600', '700', '800']"), 'Plus Jakarta 500 (no display-context 500 anywhere) removed');
  assert.ok(layout.includes("weight: ['400', '500', '600', '700']"), 'Inter weights unchanged (500 is used via body stack)');
  assert.ok(layout.includes("weight: ['400', '600', '700']"), 'Noto Devanagari weights unchanged (Hindi text at 400/600/700)');
});

test('all touched JSX files parse', async () => {
  const touched = [
    'app/layout.jsx',
    'app/mobile-layout.css',
    'app/portal-responsive.css',
    'app/admin/layout.jsx',
    'app/donor/layout.jsx',
    'app/coordinator/layout.jsx',
    'app/team/portal/layout.jsx',
    'app/components/PortalControls.jsx',
    'app/donor/dashboard/page.jsx',
    'app/donor/dashboard/DashboardModals.jsx',
    'app/member/dashboard/page.jsx',
    'app/member/dashboard/CertificatesTab.jsx',
  ];
  for (const rel of touched) {
    if (rel.endsWith('.css')) continue;
    parseSync(await read(rel), {
      filename: rel, sourceType: 'unambiguous', babelrc: false, configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
  }
});
