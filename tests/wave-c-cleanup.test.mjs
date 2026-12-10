import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { formatINR, formatINROr, printPortalPage } from '../app/lib/portal-dashboard-utils.js';

// Wave C: tracked junk removal, dead classic-portal.css pruning,
// orphaned component removal, and shared dashboard helper extraction.
const require = createRequire(import.meta.url);
const { parseSync } = require('next/dist/compiled/babel/core');
const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

test('tracked junk files stay removed', () => {
  for (const rel of [
    'extracted_content.txt',
    'WEBSITE CONTENT.docx',
    'WhatsApp Image 2026-10-22 at 13.50.11.jpeg',
    'app/# GLOBAL SKILLS & DIGITAL DEVELOPMENT FO.txt',
  ]) {
    assert.equal(existsSync(path.join(root, rel)), false, `${rel} must be absent`);
  }
});

test('orphaned components removed; no app source references them', () => {
  for (const rel of ['app/components/SampleUpdates.jsx', 'app/components/TrustStrip.jsx']) {
    assert.equal(existsSync(path.join(root, rel)), false, `${rel} must be absent`);
  }
  const offenders = [];
  (function walk(dir) {
    for (const e of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.(jsx|js)$/.test(e.name)) {
        const src = read(rel);
        if (src.includes('SampleUpdates') || src.includes('TrustStrip')) offenders.push(rel);
      }
    }
  })('app');
  assert.deepEqual(offenders, []);
});

test('portal-dashboard-utils: formatINR mirrors inline toLocaleString(en-IN) semantics', () => {
  assert.equal(formatINR(1234567), '12,34,567');
  assert.equal(formatINR(1000), '1,000');
  assert.equal(formatINR(0), '0');
  assert.equal(formatINR(2500.5), '2,500.5');
  // String receiver passed through unchanged, exactly as the old inline call did.
  assert.equal(formatINR('2500'), '2500');
  // Missing receiver still throws, exactly as the old inline call did.
  assert.throws(() => formatINR(undefined), TypeError);
  assert.throws(() => formatINR(null), TypeError);
});

test('portal-dashboard-utils: formatINROr mirrors optional-chain || fallback semantics', () => {
  assert.equal(formatINROr(undefined, 1200), 1200);
  assert.equal(formatINROr(null, 1200), 1200);
  assert.equal(formatINROr('', 1200), 1200);
  // "0" is truthy, so a zero fee formats instead of falling back.
  assert.equal(formatINROr(0, 1200), '0');
  assert.equal(formatINROr(2500, 1200), '2,500');
});

test('portal-dashboard-utils: printPortalPage delegates to window.print', () => {
  let calls = 0;
  globalThis.window = { print: () => { calls++; } };
  try {
    printPortalPage();
    printPortalPage('ignored-event-arg');
  } finally {
    delete globalThis.window;
  }
  assert.equal(calls, 2);
});

test('dashboards import the shared helpers and drop inline duplicates', () => {
  const donor = read('app/donor/dashboard/page.jsx');
  assert.ok(donor.includes("from '../../lib/portal-dashboard-utils'"));
  assert.equal(donor.split('formatINR(').length - 1, 14);
  assert.equal(donor.split('printPortalPage').length - 1, 4); // 1 import + 3 onClick
  assert.ok(!donor.includes(".toLocaleString('en-IN')"), 'donor inline INR formatting must be gone');
  assert.ok(!donor.includes('window.print()'), 'donor inline print must be gone');

  const member = read('app/member/dashboard/page.jsx');
  assert.ok(member.includes("from '../../lib/portal-dashboard-utils'"));
  assert.equal(member.split('formatINR(').length - 1, 6);
  assert.equal(member.split('formatINROr(').length - 1, 3);
  assert.equal(member.split('printPortalPage').length - 1, 4); // 1 import + 3 onClick
  assert.ok(!member.includes('window.print()'), 'member inline print must be gone');
  // The referral-points line is deliberately not currency formatting; it stays inline.
  assert.equal(member.split(".toLocaleString('en-IN')").length - 1, 1);
});

test('classic-portal.css: dead portal-home/gov/sample blocks pruned, live rules kept', () => {
  const css = read('app/classic-portal.css');
  for (const dead of ['.portal-home {', '.gov-box {', '.gov-box-header', '.gov-btn', '.portal-welcome', '.sample-updates', '.portal-columns']) {
    assert.ok(!css.includes(dead), `dead selector must be gone: ${dead}`);
  }
  for (const kept of ['.site-header', '.portal-announcements', '.portal-search', 'body.high-contrast .site-header', '.footer-main']) {
    assert.ok(css.includes(kept), `live selector must remain: ${kept}`);
  }
  assert.ok(!/@media[^{]+\{\s*\}/.test(css), 'no empty @media blocks remain');
  let depth = 0;
  for (const ch of css) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    assert.ok(depth >= 0, 'unbalanced braces in classic-portal.css');
  }
  assert.equal(depth, 0, 'balanced braces in classic-portal.css');
});

test('modified JS/JSX files parse cleanly', () => {
  for (const rel of [
    'app/lib/portal-dashboard-utils.js',
    'app/donor/dashboard/page.jsx',
    'app/member/dashboard/page.jsx',
  ]) {
    parseSync(read(rel), {
      filename: rel, sourceType: 'unambiguous', babelrc: false, configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
  }
});
