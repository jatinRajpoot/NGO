import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';

// Wave D: accessible route loading states, zero-dep source linter,
// env docs, package scripts, and quality-CI wiring. Source-level checks.
const require = createRequire(import.meta.url);
const { parseSync } = require('next/dist/compiled/babel/core');
const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const LOADING_FILES = [
  'app/gallery/loading.jsx',
  'app/donate/loading.jsx',
  'app/donor/dashboard/loading.jsx',
  'app/member/dashboard/loading.jsx',
];

test('loading.jsx: all four route states exist, parse, and are accessible', async () => {
  for (const file of LOADING_FILES) {
    const src = await read(file);
    assert.ok(!src.includes("'use client'") && !src.includes('"use client"'),
      `${file} loading state must stay a Server Component`);
    parseSync(src, {
      filename: file, sourceType: 'unambiguous', babelrc: false, configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
    assert.ok(src.includes('role="status"'), `${file} must expose role="status"`);
    assert.ok(src.includes('aria-busy="true"'), `${file} must set aria-busy="true"`);
    assert.ok(/export\s+default\s+function\s+Loading/.test(src), `${file} must default-export Loading`);
  }
});

test('.env.example: documents every required security variable', async () => {
  const env = await read('.env.example');
  for (const name of [
    'DATABASE_URL',
    'PORTAL_SESSION_SECRET', 'TEAM_SESSION_SECRET', 'ADMIN_SESSION_SECRET',
    'ENABLE_SANDBOX_PAYMENTS', 'ENABLE_DEMO_SEED_DATA', 'GALLERY_BUCKET',
    'RESEND_API_KEY', 'NOTIFICATION_WEBHOOK_URL', 'ADMIN_USERNAME',
    'ADMIN_PASSWORD_HASH', 'NOTIFICATION_FROM_EMAIL',
  ]) {
    assert.ok(new RegExp(`^${name}=`, 'm').test(env), `.env.example must define ${name}=`);
  }
  assert.ok(/32/.test(env), '.env.example must note the 32-character production minimum');
  assert.ok(/production/i.test(env), '.env.example must call out production requirements');
});

test('package.json: lint + test:waves scripts wired, prior scripts intact', async () => {
  const pkg = JSON.parse(await read('package.json'));
  assert.equal(pkg.scripts.lint, 'node scripts/lint-source.mjs');
  assert.ok(pkg.scripts['test:waves']?.includes('tests/wave-d-polish.test.mjs'),
    'test:waves must include the Wave D suite');
  for (const name of ['dev', 'build', 'start', 'check', 'test:ui', 'test:admin',
    'test:storage', 'test:profile', 'test:public', 'test:member', 'test:donor',
    'test:team', 'test:review', 'test:features', 'test:smoke']) {
    assert.ok(pkg.scripts[name], `pre-existing script "${name}" must remain`);
  }
  assert.deepEqual(Object.keys(pkg.dependencies).sort(),
    ['@google-cloud/storage', 'lucide-react', 'next', 'pg', 'react', 'react-dom'],
    'production deps must stay lean (Next/React, GCS media, Neon pg, lucide)');
});

test('lint-source.mjs: exists and passes on the current codebase', async () => {
  const src = await read('scripts/lint-source.mjs');
  assert.ok(src.includes('next/dist/compiled/babel/core'),
    'linter must reuse the Next-bundled Babel parser (zero new deps)');
  execFileSync(process.execPath, [path.join(root, 'scripts/lint-source.mjs')], {
    cwd: root, encoding: 'utf8',
  });
});

test('quality.yml: lint, waves, and smoke run in CI with pinned SHAs intact', async () => {
  const yml = await read('.github/workflows/quality.yml');
  assert.ok(yml.includes('npm run lint'), 'quality job must run the linter');
  assert.ok(yml.includes('npm run test:waves'), 'quality job must run wave suites');
  assert.ok(yml.includes('npm run test:smoke'), 'quality job must run smoke tests');
  for (const sha of [
    'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
    'actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1',
    'aquasecurity/trivy-action@ed142fd0673e97e23eac54620cfb913e5ce36c25',
  ]) {
    assert.ok(yml.includes(sha), `pinned action ${sha} must be preserved`);
  }
});
