// Renderowanie Markdown (marked + DOMPurify + highlight.js), z obsługą frontmatter, [[wikilinków]] i #tagów.

function esc(s) { return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

export function renderMarkdown(text) {
  let fm = '';
  let body = text || '';
  const m = body.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (m) { fm = m[1]; body = body.slice(m[0].length); }
  // [[wikilink]] / [[cel|etykieta]]
  body = body.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, target, label) =>
    `<a class="wikilink" href="#" data-wikilink="${esc(target.trim())}">${esc((label || target).trim())}</a>`);
  let html;
  if (window.marked) {
    html = window.marked.parse(body, { gfm: true, breaks: false });
  } else {
    html = `<pre>${esc(body)}</pre>`;
  }
  if (window.DOMPurify) html = window.DOMPurify.sanitize(html, { ADD_ATTR: ['target', 'data-wikilink'] });
  const wrap = document.createElement('div');
  wrap.innerHTML = (fm ? `<div class="frontmatter">${esc(fm)}</div>` : '') + html;
  // #tagi (poza kodem)
  const walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest('code, pre, a, .frontmatter') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  const tagRe = /(^|\s)#([\p{L}\p{N}_][\p{L}\p{N}_\-/]*)/gu;
  for (const t of texts) {
    if (!tagRe.test(t.nodeValue)) continue;
    tagRe.lastIndex = 0;
    const span = document.createElement('span');
    span.innerHTML = esc(t.nodeValue).replace(tagRe, (_, pre, tag) => `${pre}<span class="tag" data-tag="${tag}">#${tag}</span>`);
    t.replaceWith(...span.childNodes);
  }
  wrap.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  if (window.hljs) wrap.querySelectorAll('pre code').forEach((el) => { try { window.hljs.highlightElement(el); } catch (_) { /* ignore */ } });
  enhanceCode(wrap);
  return wrap;
}

// ---------------------------------------------------------------- bloki kodu ----
// „#” celowo pominięty: w skryptach to komentarz, nie prompt roota
const PROMPT = /^\s*(?:\$|PS(?: [^>]*)?>|>>>|C:\\[^>]*>)\s+/;

/** Tekst do schowka: gdy blok ma linie z promptem ($, PS>, C:\>), kopiujemy tylko komendy bez promptu (bez wyniku). */
export function copyableText(text) {
  const lines = (text || '').replace(/\n$/, '').split('\n');
  const cmds = lines.filter((l) => PROMPT.test(l));
  return cmds.length ? cmds.map((l) => l.replace(PROMPT, '')).join('\n') : lines.join('\n');
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* brak uprawnień */ }
  const ta = Object.assign(document.createElement('textarea'), { value: text });
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.append(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
  ta.remove();
  return ok;
}

function copyButton(getText) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'code-copy'; b.textContent = 'Kopiuj';
  b.setAttribute('aria-label', 'Kopiuj komendę');
  b.addEventListener('click', async () => {
    const ok = await copyToClipboard(getText());
    b.textContent = ok ? 'Skopiowano ✓' : 'Nie udało się';
    b.classList.toggle('done', ok);
    setTimeout(() => { b.textContent = 'Kopiuj'; b.classList.remove('done'); }, 1400);
  });
  return b;
}

/** Owija każdy <pre> w ramkę .code z przyciskiem „Kopiuj”. */
export function enhanceCode(root) {
  root.querySelectorAll('pre').forEach((pre) => {
    if (pre.parentElement && pre.parentElement.classList.contains('code')) return;
    const box = document.createElement('div');
    box.className = 'code has-copy';
    pre.replaceWith(box);
    box.append(pre, copyButton(() => copyableText(pre.innerText)));
  });
  return root;
}

/** Blok kodu z kodu JS: `kind` = 'cmd' (komenda, z „Kopiuj”) albo 'out' (wynik, bez kopiowania). */
export function codeBlock(text, { kind = 'cmd', label = '', lang = '' } = {}) {
  const box = document.createElement('div');
  box.className = `code ${kind === 'out' ? 'output' : 'has-copy'}`;
  if (label || kind === 'out') {
    const l = document.createElement('span');
    l.className = 'code-label'; l.textContent = label || 'wynik';
    box.append(l);
  }
  const pre = document.createElement('pre');
  const code = document.createElement('code');
  code.textContent = text;
  if (lang && window.hljs) { code.className = `language-${lang}`; try { window.hljs.highlightElement(code); } catch (_) { /* ignore */ } }
  pre.append(code); box.append(pre);
  if (kind !== 'out') box.append(copyButton(() => copyableText(text)));
  return box;
}

/** Markdown w jednej linii (pogrubienia, `kod`, linki) — do punktów lekcji. */
export function renderInline(text) {
  const span = document.createElement('span');
  let html = window.marked ? window.marked.parseInline(text || '') : (text || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  if (window.DOMPurify) html = window.DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  span.innerHTML = html;
  span.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  return span;
}
