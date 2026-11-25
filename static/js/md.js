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
  return wrap;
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
