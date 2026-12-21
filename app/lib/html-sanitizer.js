// Shared, zero-dependency, isomorphic HTML sanitizer (client + server safe).
//
// Pure string processing only: no Node-only imports, no DOM, so client
// components (e.g. PublicPostsFeed) and the server store can both import it.
//
// Hardening vs. a regex tag-stripper:
// - Real tokenizer that respects quoted attribute values, so a `>` or `<`
//   inside quotes cannot truncate/spoof a tag, and a stray `<` inside a tag
//   aborts that tag (the `<` is escaped as text and scanning resumes).
// - Allowed tags are rebuilt from scratch with a fixed attribute set, so every
//   `on*` handler (quoted, single-quoted, unquoted, or split across
//   whitespace/newlines), `style`, `srcdoc`, `class`, etc. is dropped by
//   construction rather than by pattern-matching.
// - Dangerous containers (script/style/svg/math/object/form/...) have their
//   *content* dropped to the matching close tag, defeating mutation-XSS and
//   nested-tag tricks such as `<scr<script>ipt>`.
// - URLs are entity-decoded (repeatedly), stripped of tab/LF/CR and leading
//   controls exactly as browsers do, then only root-relative paths and
//   absolute http(s) URLs survive. Obfuscated `javascript:`/`vbscript:`/
//   `data:` (any `data:` in href/src), protocol-relative `//`, and backslash
//   forms are rejected.
// - `<iframe>` survives only as a rebuilt YouTube/Vimeo embed with no
//   srcdoc/style/handlers; all other iframes are dropped with their content.
// - Stray `<`/`>` outside allowlisted tags are escaped in text.

const ALLOWED_HTML_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
  'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'ol', 'ul', 'li',
  'a', 'img', 'iframe', 'div', 'span',
]);

// Tags whose *content* is dangerous or raw-text: drop to the matching close.
const DROP_CONTENT_TAGS = new Set([
  'script', 'style', 'svg', 'math', 'object', 'form', 'textarea', 'select',
  'option', 'button', 'title', 'noscript', 'template', 'xmp', 'noembed',
  'noframes', 'plaintext', 'applet', 'iframe',
]);

// Void dangerous tags: drop just the tag.
const DROP_VOID_TAGS = new Set([
  'embed', 'input', 'meta', 'link', 'base', 'frame', 'frameset',
]);

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', tab: '\t',
  newline: '\n', sol: '/', bsol: '\\', semi: ';', equals: '=', quest: '?',
  num: '#', percnt: '%', at: '@',
};

function decodeEntitiesOnce(input) {
  return String(input)
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&([a-z][a-z0-9]+);/gi, (full, name) => {
      const hit = NAMED_ENTITIES[String(name).toLowerCase()];
      return hit === undefined ? full : hit;
    });
}

function decodeHtmlEntities(input) {
  let out = String(input ?? '');
  for (let i = 0; i < 5; i++) {
    const next = decodeEntitiesOnce(out);
    if (next === out) break;
    out = next;
  }
  return out;
}

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val) {
  // `&` is left alone so existing entities (&amp;, &nbsp;) render as before;
  // `<`/`>` in text can never start a tag.
  return String(val).replace(/>/g, '&gt;');
}

// Returns the decoded URL when it is a root-relative path or an absolute
// http(s) URL, else null. Browsers strip tab/LF/CR anywhere in a URL and
// trim leading C0 controls/space, so the check does the same before judging
// the scheme (defeats `java\tscript:`, `&#106;avascript:`, control-prefixed
// schemes, etc.). All `data:`/`blob:`/`vbscript:`/`javascript:` rejected.
function normalizeSafeUrl(url) {
  const decoded = decodeHtmlEntities(url).replace(/\u0000/g, '');
  let clean = decoded.replace(/[\t\n\r]/g, '');
  clean = clean.replace(/^[\u0000-\u0020]+/, '').replace(/[\u0000-\u0020]+$/, '');
  if (!clean) return null;
  if (/[\u0000-\u001f\u007f]/.test(clean)) return null;
  if (clean.includes('\\')) return null;
  if (clean.startsWith('//')) return null;
  if (clean.startsWith('/')) return clean;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return clean;
  } catch {
    return null;
  }
}

function normalizeSafeEmbedUrl(url) {
  const decoded = decodeHtmlEntities(url).replace(/\u0000/g, '');
  let clean = decoded.replace(/[\t\n\r]/g, '');
  clean = clean.replace(/^[\u0000-\u0020]+/, '').replace(/[\u0000-\u0020]+$/, '');
  if (!clean || clean.includes('\\') || /[\u0000-\u001f\u007f]/.test(clean)) return null;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'www.youtube-nocookie.com') {
      return parsed.pathname.startsWith('/embed/') ? clean : null;
    }
    if (host === 'player.vimeo.com') {
      return parsed.pathname.startsWith('/video/') ? clean : null;
    }
    return null;
  } catch {
    return null;
  }
}

const TAG_NAME_CHAR = /[a-zA-Z0-9-]/;
const WS = /[ \t\n\r\f]/;

// Parse the tag starting at html[start] === '<'. Returns null when this is not
// a well-formed tag (stray '<', unterminated quote/tag, '<' inside the tag):
// the caller escapes the '<' and rescans, so payloads hidden behind malformed
// markup are re-examined as fresh tags/text.
function parseTagAt(html, start) {
  const len = html.length;
  let i = start + 1;
  if (html.startsWith('!--', i)) {
    const endIdx = html.indexOf('-->', i + 3);
    return { bogus: true, end: endIdx === -1 ? len : endIdx + 3 };
  }
  if (html[i] === '!' || html[i] === '?') {
    if (html.startsWith('![CDATA[', i)) {
      const cdEnd = html.indexOf(']]>', i + 9);
      if (cdEnd !== -1) return { bogus: true, end: cdEnd + 3 };
    }
    const gt = html.indexOf('>', i);
    return { bogus: true, end: gt === -1 ? len : gt + 1 };
  }
  let closing = false;
  if (html[i] === '/') { closing = true; i++; }
  if (i >= len || !/[a-zA-Z]/.test(html[i])) return null;
  const nameStart = i;
  while (i < len && TAG_NAME_CHAR.test(html[i])) i++;
  const tag = html.slice(nameStart, i).toLowerCase();
  const attrs = new Map();
  let selfClosing = false;
  let ended = false;
  while (i < len) {
    while (i < len && WS.test(html[i])) i++;
    if (i >= len) break;
    const ch = html[i];
    if (ch === '>') { i++; ended = true; break; }
    if (ch === '<') return null;
    if (ch === '/') {
      if (html[i + 1] === '>') { selfClosing = true; i += 2; ended = true; break; }
      i++;
      continue;
    }
    const aStart = i;
    while (i < len && !WS.test(html[i]) && html[i] !== '=' && html[i] !== '/' && html[i] !== '>' && html[i] !== '<') i++;
    if (i === aStart) { i++; continue; }
    const attrName = html.slice(aStart, i).toLowerCase();
    while (i < len && WS.test(html[i])) i++;
    let attrValue = '';
    if (html[i] === '=') {
      i++;
      while (i < len && WS.test(html[i])) i++;
      const q = html[i];
      if (q === '"' || q === "'") {
        const close = html.indexOf(q, i + 1);
        if (close === -1) return null;
        attrValue = html.slice(i + 1, close);
        i = close + 1;
      } else {
        const vStart = i;
        while (i < len && !WS.test(html[i]) && html[i] !== '>' && html[i] !== '<') i++;
        attrValue = html.slice(vStart, i);
      }
    }
    if (!attrs.has(attrName)) attrs.set(attrName, attrValue);
  }
  if (!ended) return null;
  return { tag, closing, selfClosing, attrs, end: i };
}

// Skip from just after a DROP_CONTENT opening tag to just after its matching
// close tag (nesting-aware for the same tag). Raw-text elements are skipped
// by searching for their close tag, matching browser behaviour.
function skipElementContent(html, lowerHtml, pos, tag) {
  if (tag === 'plaintext') return html.length;
  let depth = 1;
  let cursor = pos;
  while (cursor < html.length) {
    const lt = html.indexOf('<', cursor);
    if (lt === -1) return html.length;
    if (tag === 'script' || tag === 'style' || tag === 'xmp' || tag === 'iframe' || tag === 'title' || tag === 'textarea') {
      const closeIdx = lowerHtml.indexOf(`</${tag}`, lt);
      if (closeIdx === -1) return html.length;
      const gt = html.indexOf('>', closeIdx);
      return gt === -1 ? html.length : gt + 1;
    }
    const parsed = parseTagAt(html, lt);
    if (!parsed) { cursor = lt + 1; continue; }
    cursor = parsed.end;
    if (parsed.bogus || parsed.tag !== tag) continue;
    if (parsed.closing) {
      depth--;
      if (depth === 0) return cursor;
    } else if (!parsed.selfClosing) {
      depth++;
    }
  }
  return html.length;
}

const MAX_SANITIZER_INPUT_CHARS = 100 * 1024;

export function sanitizeRichHtml(rawHtml) {
  const rawInput = String(rawHtml ?? '');
  const capped = rawInput.length > MAX_SANITIZER_INPUT_CHARS ? rawInput.slice(0, MAX_SANITIZER_INPUT_CHARS) : rawInput;
  const input = capped.replace(/\u0000/g, '');
  const html = input.trim();
  if (!html) return '';
  const lowerHtml = html.toLowerCase();
  const out = [];
  let pos = 0;
  while (pos < html.length) {
    const lt = html.indexOf('<', pos);
    if (lt === -1) {
      out.push(escapeText(html.slice(pos)));
      break;
    }
    if (lt > pos) out.push(escapeText(html.slice(pos, lt)));
    const parsed = parseTagAt(html, lt);
    if (!parsed) {
      out.push('&lt;');
      pos = lt + 1;
      continue;
    }
    pos = parsed.end;
    if (parsed.bogus) continue;
    const { tag, closing, selfClosing, attrs } = parsed;

    if (tag === 'iframe') {
      if (closing) continue;
      const rawSrc = attrs.get('src') ?? '';
      const safeSrc = normalizeSafeEmbedUrl(rawSrc);
      if (!safeSrc) {
        if (!selfClosing) pos = skipElementContent(html, lowerHtml, pos, 'iframe');
        continue;
      }
      out.push(
        `<iframe src="${escapeAttr(safeSrc)}" title="Embedded video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" sandbox="allow-scripts allow-same-origin allow-presentation" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      );
      if (!selfClosing) pos = skipElementContent(html, lowerHtml, pos, 'iframe');
      continue;
    }

    if (DROP_CONTENT_TAGS.has(tag)) {
      if (closing) continue;
      pos = skipElementContent(html, lowerHtml, pos, tag);
      continue;
    }
    if (DROP_VOID_TAGS.has(tag)) continue;
    if (!ALLOWED_HTML_TAGS.has(tag)) continue; // unwrap: drop tag, keep inner content

    if (closing) {
      if (tag !== 'br' && tag !== 'img') out.push(`</${tag}>`);
      continue;
    }
    if (tag === 'br') {
      out.push('<br />');
      continue;
    }
    if (tag === 'a') {
      const safeHref = normalizeSafeUrl(attrs.get('href') ?? '');
      out.push(
        safeHref
          ? `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">`
          : '<a>'
      );
      continue;
    }
    if (tag === 'img') {
      const safeSrc = normalizeSafeUrl(attrs.get('src') ?? '');
      if (!safeSrc) continue;
      const alt = attrs.has('alt') ? decodeHtmlEntities(attrs.get('alt')) : 'Post image';
      out.push(`<img src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}" loading="lazy" />`);
      continue;
    }
    out.push(`<${tag}>`);
  }
  const joined = out.join('');
  if (joined.length <= 25000) return joined;
  let truncated = joined.slice(0, 25000);
  // Never end mid-tag: cut back to the last complete '>' if a '<' follows it.
  const lastLt = truncated.lastIndexOf('<');
  const lastGt = truncated.lastIndexOf('>');
  if (lastLt > lastGt) {
    truncated = lastGt === -1 ? truncated.slice(0, lastLt) : truncated.slice(0, lastGt + 1);
  }
  return truncated;
}

export function stripHtmlToText(html) {
  return String(html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export { decodeHtmlEntities };
