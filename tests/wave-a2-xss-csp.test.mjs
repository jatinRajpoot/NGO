import './helpers/register-source.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { sanitizeRichHtml } from '../app/lib/html-sanitizer.js';

// Isolated data dir for the posts-store re-export check (never touches .data/).
const tempRoot = await mkdtemp(path.join(tmpdir(), 'gsdd-wave-a2-'));
process.env.GALLERY_BUCKET = '';
process.env.POSTS_DATA_DIR = path.join(tempRoot, 'posts');
process.env.PORTAL_DATA_DIR = tempRoot;
process.env.ADMIN_DATA_DIR = tempRoot;
after(async () => { await rm(tempRoot, { recursive: true, force: true }); });

const FORBIDDEN = [
  /<script/i, /<svg/i, /<math/i, /<object/i, /<embed/i, /<form/i,
  /onerror/i, /onload/i, /onclick/i, /onmouseover/i,
  /javascript:/i, /vbscript:/i, /data:text\/html/i, /srcdoc/i,
];

function assertClean(input) {
  const out = sanitizeRichHtml(input);
  for (const pattern of FORBIDDEN) {
    assert.ok(!pattern.test(out), `forbidden ${pattern} in output for: ${input}\noutput: ${out}`);
  }
  assert.ok(!out.includes('alert('), `payload leaked for: ${input}\noutput: ${out}`);
  return out;
}

test('strips event handlers: quoted, single-quoted, unquoted, newline-split', () => {
  assert.equal(assertClean('<img src=x onerror=alert(1)>'), '');
  assert.equal(assertClean('<p onclick="alert(1)">hi</p>'), '<p>hi</p>');
  assert.equal(assertClean("<p onclick='alert(1)'>hi</p>"), '<p>hi</p>');
  assert.equal(assertClean('<p onclick=alert(1)>hi</p>'), '<p>hi</p>');
  assert.equal(assertClean('<p onclick = alert(1)>hi</p>'), '<p>hi</p>');
  const out = assertClean('<img src="https://example.org/x.png"\nonerror="alert(1)">after');
  assert.equal(out, '<img src="https://example.org/x.png" alt="Post image" loading="lazy" />after');
});

test('strips dangerous containers and their content', () => {
  assert.equal(assertClean('<script>alert(1)</script><p>ok</p>'), '<p>ok</p>');
  assert.equal(assertClean('<svg onload=alert(1)><circle/></svg><p>ok</p>'), '<p>ok</p>');
  assert.equal(assertClean('<math><mtext><script>alert(1)</script></mtext></math><p>ok</p>'), '<p>ok</p>');
  assert.equal(assertClean('<style>p{}</style><p>ok</p><form action="javascript:alert(1)"><input></form>'), '<p>ok</p>');
  assertClean('<object data="https://example.org/x"></object><p>ok</p>');
  assertClean('<embed src="https://example.org/x.svg"><p>ok</p>');
  assertClean('<iframe src="https://evil.example/embed/x"></iframe><p>ok</p>');
  assertClean('<iframe src="https://www.youtube.com/watch?v=abc"></iframe><p>ok</p>');
  assertClean('<!-- <script>alert(1)</script> --><p>ok</p>');
});

test('defeats nested-tag and malformed-markup tricks', () => {
  assertClean('<scr<script>ipt>alert(1)</scr</script>ipt><p>ok</p>');
  assertClean('<script<script>alert(1)<</script>/script><p>ok</p>');
  assertClean('<img src="x" onerror="alert(1)"><p>ok</p>');
  assertClean('<a href="https://example.org" onclick="alert(1)">x</a>');
});

test('rejects obfuscated dangerous URLs in href/src', () => {
  const badHrefs = [
    'JaVaScRiPt:alert(1)',
    '&#106;avascript:alert(1)',
    '&#x6a;avascript:alert(1)',
    'java&#115;cript:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    '  javascript:alert(1)',
    '\u0001javascript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    '//evil.example/steal',
    '/\\evil.example/steal',
    '\\\\evil.example\\steal',
  ];
  for (const href of badHrefs) {
    const out = assertClean(`<a href="${href}">x</a>`);
    assert.equal(out, '<a>x</a>', `href must be dropped: ${href}`);
  }
  // All data: URLs rejected in img src too (no SVG data-URI exception).
  assert.equal(assertClean('<img src="data:image/svg+xml;base64,AAAA" alt="x">'), '');
  assert.equal(assertClean('<img src="data:image/png;base64,AAAA">'), '');
});

test('duplicate attributes: first href wins (browser semantics)', () => {
  const good = assertClean('<a href="https://good.example/" href="javascript:alert(1)">x</a>');
  assert.ok(good.includes('href="https://good.example/"'));
  const bad = assertClean('<a href="javascript:alert(1)" href="https://good.example/">x</a>');
  assert.equal(bad, '<a>x</a>');
});

test('strips style/srcdoc attributes; rebuilds safe iframes only', () => {
  const styled = assertClean('<p style="color:red" onmouseover="alert(1)">hi</p>');
  assert.equal(styled, '<p>hi</p>');
  assert.ok(!/style=/i.test(styled));
  const framed = sanitizeRichHtml(
    '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" srcdoc="<script>alert(1)</script>" onload="alert(1)"></iframe>'
  );
  assert.ok(framed.includes('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"'));
  assert.ok(!/srcdoc|onload|<script/i.test(framed), framed);
  const vimeo = sanitizeRichHtml('<iframe src="https://player.vimeo.com/video/12345"></iframe>');
  assert.ok(vimeo.includes('https://player.vimeo.com/video/12345'), vimeo);
});

test('escapes stray < and > outside tags', () => {
  const out = sanitizeRichHtml('<p>1 < 2 and 3 > 2</p>');
  assert.ok(out.includes('&lt;'), out);
  assert.ok(out.includes('&gt;'), out);
  assert.ok(!out.includes('< 2'), out);
});

test('preserves safe markup and links', () => {
  const out = sanitizeRichHtml(
    '<h2>Title</h2><p>Safe <strong>text</strong> <em>em</em></p>' +
      '<ul><li>one</li></ul><blockquote>q</blockquote>' +
      '<a href="https://example.org/good?a=1&amp;b=2">good</a>' +
      '<img src="/images/a.jpg" alt="A &quot;pic&quot;">'
  );
  assert.ok(out.includes('<h2>Title</h2>'));
  assert.ok(out.includes('<strong>text</strong>'));
  assert.ok(out.includes('<li>one</li>'));
  assert.ok(out.includes('href="https://example.org/good?a=1&amp;b=2"'), out);
  assert.ok(out.includes('target="_blank" rel="noopener noreferrer"'), out);
  assert.ok(out.includes('<img src="/images/a.jpg" alt="A &quot;pic&quot;" loading="lazy" />'), out);
  assert.equal(sanitizeRichHtml('<p title="a > b">text</p>'), '<p>text</p>');
  assert.equal(sanitizeRichHtml(''), '');
  assert.equal(sanitizeRichHtml(null), '');
});

test('posts-store re-exports the shared sanitizer (contract preserved)', async () => {
  const posts = await import('../app/lib/posts-store.js');
  assert.equal(posts.sanitizeRichHtml, sanitizeRichHtml);
  assert.equal(typeof posts.stripHtmlToText, 'function');
  assert.ok(!posts.sanitizeRichHtml('<script>alert(1)</script><p>ok</p>').includes('alert'));
});

test('PublicPostsFeed sanitizes at render time', async () => {
  const source = await readFile('app/components/PublicPostsFeed.jsx', 'utf8');
  assert.ok(source.includes("from '../lib/html-sanitizer'"), 'must import shared sanitizer');
  assert.ok(source.includes('sanitizeRichHtml(post.descriptionHtml'), 'must sanitize descriptionHtml');
  assert.ok(!source.includes('__html: String(post.descriptionHtml'), 'raw stored HTML must not be injected');
});

test('every target="_blank" in app JSX has noopener noreferrer', async () => {
  async function jsxFiles(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(entries.map(async (e) => {
      const p = path.join(dir, e.name);
      return e.isDirectory() ? jsxFiles(p) : p.endsWith('.jsx') ? [p] : [];
    }));
    return nested.flat();
  }
  const violations = [];
  for (const file of await jsxFiles('app')) {
    const src = await readFile(file, 'utf8');
    let idx = 0;
    while ((idx = src.indexOf('target="_blank"', idx)) !== -1) {
      const tagStart = src.lastIndexOf('<', idx);
      const tagEnd = src.indexOf('>', idx);
      const tag = src.slice(tagStart, tagEnd === -1 ? idx + 200 : tagEnd);
      if (!tag.includes('rel="noopener noreferrer"') && !tag.includes("rel='noopener noreferrer'")) {
        violations.push(`${file}: ${tag.slice(0, 160).replace(/\s+/g, ' ')}`);
      }
      idx += 15;
    }
    if (/window\.open\([^)]*_blank(?![^)]*noopener)/.test(src)) {
      violations.push(`${file}: window.open _blank without noopener`);
    }
  }
  assert.deepEqual(violations, []);
});

test('CSP: tightened directives, no bare https:, Next hydration preserved', async () => {
  const { default: nextConfig } = await import('../next.config.mjs');
  assert.equal(nextConfig.output, 'standalone');
  const rules = await nextConfig.headers();
  const global = rules.find((r) => r.source === '/:path*');
  assert.ok(global, 'global header rule exists');
  const headers = Object.fromEntries(global.headers.map((h) => [h.key, h.value]));
  const csp = headers['Content-Security-Policy'];
  const directives = Object.fromEntries(
    csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const [name, ...rest] = d.split(/\s+/);
      return [name, rest];
    })
  );
  const has = (name, token) => (directives[name] || []).includes(token);
  assert.ok(has('default-src', "'self'"), csp);
  assert.ok(has('object-src', "'none'"), csp);
  assert.ok(has('base-uri', "'self'"), csp);
  assert.ok(has('form-action', "'self'"), csp);
  // 'none' is stricter than 'self' and matches X-Frame-Options: DENY.
  assert.ok(has('frame-ancestors', "'none'") || has('frame-ancestors', "'self'"), csp);
  assert.equal(headers['X-Frame-Options'], 'DENY');
  for (const name of ['img-src', 'connect-src', 'frame-src']) {
    assert.ok(directives[name], `${name} present`);
    assert.ok(!directives[name].includes('https:'), `${name} must not allow bare https:: ${csp}`);
    assert.ok(!directives[name].includes('*'), `${name} must not wildcard: ${csp}`);
  }
  assert.ok(has('img-src', 'https://storage.googleapis.com'), csp);
  assert.ok(has('connect-src', "'self'"), csp);
  assert.ok(has('connect-src', 'https://storage.googleapis.com'), csp);
  for (const origin of ['https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://www.google.com', 'https://maps.google.com']) {
    assert.ok(has('frame-src', origin), `frame-src missing ${origin}: ${csp}`);
  }
  assert.ok(directives['media-src'] && directives['worker-src'] && directives['manifest-src'], csp);
  // Documented + asserted retention: Next static/ISR/RSC inline bootstrap
  // needs it without nonce plumbing; removing it breaks hydration.
  assert.ok(has('script-src', "'unsafe-inline'"), `script-src unsafe-inline retained for Next hydration: ${csp}`);
  assert.ok(has('script-src', "'self'"), csp);
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
});
