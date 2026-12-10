import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

// Zero-dependency source linter (Babel ships with the pinned Next version,
// same parser as scripts/check-source.mjs — no new npm packages).
//
// Invariants enforced across app/:
//   A. target="_blank" links must carry rel containing "noopener".
//   B. dangerouslySetInnerHTML only via sanitizeRichHtml(...) (direct call or
//      a same-file binding initialized from it), or JSON-LD <script> blocks
//      whose payload is produced by JSON.stringify.
//   C. No empty catch {} blocks in app/lib/ + app/api/, except:
//        - commented catches (an inline comment documents the intent),
//        - app/lib/revalidate-public.js (revalidation is best-effort by
//          design inside Next's cache runtime),
//        - the explicit BASELINE below: legacy directory-probe /
//          file-cleanup / stream-cleanup sites that fall through to a
//          fallback. New uncommented empty catches fail this lint; shrink
//          the baseline as those sites gain comments or logging.
//   D. No hardcoded demo PAN/secret literals outside gated seed/mock
//      helpers. The foundation's own public PAN (app/data/site-data.js) and
//      "e.g. ..." example hints / placeholder attributes are not leaks.

const require = createRequire(import.meta.url);
const { parseSync } = require('next/dist/compiled/babel/core');
const root = path.resolve(import.meta.dirname, '..');

const BASELINE_EMPTY_CATCHES = new Set([
  // Directory probes: try candidate data dirs, fall through to fallback.
  'app/lib/admin-auth.js:169', // ADMIN_DATA_DIR mkdir probe, .data fallback below
  'app/lib/admin-system-store.js:64',
  'app/lib/membership-suite-store.js:52',
  'app/lib/operations-store.js:51',
  'app/lib/support-store.js:41',
  // Stored-file cleanup: GCS/local delete is best-effort after mutation.
  'app/lib/admin-system-store.js:218',
  'app/lib/admin-system-store.js:224',
  'app/lib/posts-store.js:163',
  'app/lib/posts-store.js:169',
  // cookies() outside a request scope: token stays empty, caller fails closed.
  'app/lib/admin-system-store.js:669',
  // Body-stream cleanup on oversize/read-finally paths.
  'app/api/admin/gallery/route.js:92',
  'app/api/admin/gallery/route.js:102',
]);

const EMPTY_CATCH_FILE_ALLOWLIST = new Set(['app/lib/revalidate-public.js']);

// Gated demo seed / mock-data helpers: demo PANs and demo passwords here are
// only reachable behind ENABLE_DEMO_SEED_DATA / GSDD_DEMO_DATA (json-store
// blanks production seeds) or are static mock fixtures never persisted.
const SEED_OR_MOCK_FILES = new Set([
  'app/lib/finance-store.js', // buildInitial* gated by isDemoSeedDataEnabled()
  'app/lib/portal-store.js', // buildInitial* demo accounts (isDemoAccount)
  'app/lib/admin-system-store.js', // initial software-settings defaults
  'app/donor/donor-data.js', // donor portal mock store
  'app/admin/sections/data/mock-admin-data.js', // admin mock fixtures
]);

// The foundation's own PAN is a public legal identifier (source of truth:
// app/data/site-data.js `organization.pan`) printed on the public site.
const ORG_PUBLIC_PANS = new Set(['AANCG1860E']);

const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const SECRET_KEY_PATTERN = /password|secret/i;
const MIN_SECRET_LENGTH = 8;

async function sources(directory) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    // Normalize to forward slashes so allowlists match on every OS.
    const relative = path.join(directory, entry.name).split(path.sep).join('/');
    return entry.isDirectory() ? sources(relative) : /\.(?:js|jsx)$/.test(entry.name) ? [relative] : [];
  }));
  return nested.flat();
}

function walk(node, parent, cb) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((child) => walk(child, parent, cb)); return; }
  if (node.type) cb(node, parent);
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    walk(node[key], node.type ? node : parent, cb);
  }
}

function subtreeHasJsonStringify(node) {
  let found = false;
  walk(node, null, (child) => {
    if (child.type === 'CallExpression'
      && child.callee?.type === 'MemberExpression'
      && child.callee.object?.name === 'JSON'
      && child.callee.property?.name === 'stringify') found = true;
  });
  return found;
}

function calleeName(node) {
  if (node?.type !== 'CallExpression') return null;
  if (node.callee?.type === 'Identifier') return node.callee.name;
  return null;
}

// Static string value of a JSX attribute: "text", {'text'}, or {`text`}.
function staticAttrString(value) {
  if (!value) return null;
  if (value.type === 'StringLiteral') return value.value;
  if (value.type === 'JSXExpressionContainer') {
    const expr = value.expression;
    if (expr?.type === 'StringLiteral') return expr.value;
    if (expr?.type === 'TemplateLiteral' && expr.expressions.length === 0) {
      return expr.quasis.map((q) => q.value.cooked ?? '').join('');
    }
  }
  return null;
}

function checkFile(rel, source, ast, violations) {
  const lineOf = (node) => node.loc?.start?.line ?? '?';
  const report = (node, rule, message) => violations.push(`${rel}:${lineOf(node)} [${rule}] ${message}`);

  // Same-file bindings initialized from sanitizeRichHtml(...).
  const sanitizedIdents = new Set();
  walk(ast, null, (node) => {
    if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier'
      && calleeName(node.init) === 'sanitizeRichHtml') {
      sanitizedIdents.add(node.id.name);
    }
  });

  const inServerScope = rel.startsWith('app/lib/') || rel.startsWith('app/api/');
  const isSeedFile = SEED_OR_MOCK_FILES.has(rel);

  walk(ast, null, (node, parent) => {
    // A. target="_blank" without noopener.
    if (node.type === 'JSXOpeningElement') {
      const attrs = new Map(node.attributes
        .filter((a) => a.type === 'JSXAttribute')
        .map((a) => [a.name.name, a.value]));
      if (staticAttrString(attrs.get('target')) === '_blank') {
        const relValue = staticAttrString(attrs.get('rel'));
        if (!relValue || !relValue.split(/\s+/).includes('noopener')) {
          report(node, 'blank-target', 'target="_blank" requires rel containing "noopener"');
        }
        // B (JSON-LD handled below via the attribute itself).
      }
    }

    // B. dangerouslySetInnerHTML outside sanitizeRichHtml / JSON-LD.
    if (node.type === 'JSXAttribute' && node.name.name === 'dangerouslySetInnerHTML'
      && node.value?.type === 'JSXExpressionContainer') {
      const expr = node.value.expression;
      const htmlProp = expr?.type === 'ObjectExpression'
        ? expr.properties.find((p) => p.key?.name === '__html' || p.key?.value === '__html')
        : null;
      const htmlValue = htmlProp?.value;
      const opening = parent?.type === 'JSXOpeningElement' ? parent : null;
      const openingAttrs = opening
        ? new Map(opening.attributes.filter((a) => a.type === 'JSXAttribute').map((a) => [a.name.name, a.value]))
        : new Map();
      const isJsonLd = opening?.name.name === 'script'
        && staticAttrString(openingAttrs.get('type')) === 'application/ld+json';
      const viaSanitizer = calleeName(htmlValue) === 'sanitizeRichHtml'
        || (htmlValue?.type === 'Identifier' && sanitizedIdents.has(htmlValue.name));
      const allowed = (isJsonLd && subtreeHasJsonStringify(htmlValue)) || viaSanitizer;
      if (!htmlValue || !allowed) {
        report(node, 'raw-html', 'dangerouslySetInnerHTML requires sanitizeRichHtml(...) or JSON.stringify JSON-LD');
      }
    }

    // C. Empty catch {} in app/lib + app/api.
    if (node.type === 'CatchClause' && inServerScope
      && node.body?.body && node.body.body.length === 0) {
      const line = lineOf(node);
      const slice = source.slice(node.body.start, node.body.end);
      const commented = slice.includes('//') || slice.includes('/*');
      if (!commented
        && !EMPTY_CATCH_FILE_ALLOWLIST.has(rel)
        && !BASELINE_EMPTY_CATCHES.has(`${rel}:${line}`)) {
        report(node, 'empty-catch', 'empty catch {} in app/lib or app/api — add a comment, logging, or a BASELINE entry with rationale');
      }
    }

    // D1. Hardcoded PAN-like literals.
    if (!isSeedFile && (node.type === 'StringLiteral' || node.type === 'TemplateLiteral')) {
      const values = node.type === 'StringLiteral'
        ? [node.value]
        : node.quasis.map((q) => q.value.cooked ?? '');
      const isPlaceholder = parent?.type === 'JSXAttribute' && parent.name.name === 'placeholder';
      for (const value of values) {
        if (typeof value !== 'string') continue;
        const matches = [...value.matchAll(PAN_PATTERN)].map((m) => m[0]);
        if (matches.length === 0) continue;
        if (isPlaceholder) continue;
        if (/e\.g\./i.test(value)) continue; // documented example hint, e.g. "e.g. ABCDE1234F"
        if (matches.every((pan) => ORG_PUBLIC_PANS.has(pan))) continue; // org's public PAN
        report(node, 'demo-pan', `hardcoded PAN-like literal (${matches.join(', ')}) outside gated seed helpers`);
      }
    }

    // D2. Hardcoded secret literals bound to password/secret names.
    // Filename/path constants (e.g. SECRET_FILENAME = 'portal-session-secret.key')
    // are not secret values and are skipped.
    if (!isSeedFile) {
      const keyNameOf = (key) => (key?.type === 'Identifier' ? key.name : key?.value);
      const isFilenameLike = (name, value) => /filename|filepath|_path$|_file$/i.test(name)
        || /\.(?:json|key|txt|pem|env)$/i.test(value);
      if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier'
        && SECRET_KEY_PATTERN.test(node.id.name)
        && node.init?.type === 'StringLiteral' && node.init.value.length >= MIN_SECRET_LENGTH
        && !isFilenameLike(node.id.name, node.init.value)) {
        report(node, 'demo-secret', `hardcoded secret assigned to "${node.id.name}" outside gated seed helpers`);
      }
      if (node.type === 'ObjectProperty') {
        const keyName = keyNameOf(node.key);
        if (typeof keyName === 'string' && SECRET_KEY_PATTERN.test(keyName)
          && node.value?.type === 'StringLiteral' && node.value.value.length >= MIN_SECRET_LENGTH
          && !isFilenameLike(keyName, node.value.value)) {
          report(node, 'demo-secret', `hardcoded secret in property "${keyName}" outside gated seed helpers`);
        }
      }
    }
  });
}

const files = await sources('app');
const violations = [];
for (const filename of files) {
  const source = await readFile(path.join(root, filename), 'utf8');
  let ast;
  try {
    ast = parseSync(source, {
      filename, sourceType: 'unambiguous', babelrc: false, configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
  } catch (error) {
    violations.push(`${filename}:? [parse] ${error.message}`);
    continue;
  }
  checkFile(filename, source, ast, violations);
}

if (violations.length > 0) {
  console.error(`Lint: ${violations.length} violation(s) in ${files.length} files:`);
  for (const violation of violations) console.error(`  ${violation}`);
  process.exitCode = 1;
} else {
  console.log(`Lint: ${files.length} files checked, 0 violations.`);
}
