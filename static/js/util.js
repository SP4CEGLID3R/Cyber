// Narzędzia wspólne: tworzenie DOM, formatowanie, debounce, przeciąganie.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [prop, val] of Object.entries(v)) {
        if (val === null || val === undefined) continue;
        if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val;
      }
    }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function debounce(fn, ms = 500) {
  let t;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); };
  d.cancel = () => clearTimeout(t);
  return d;
}

export function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
  const p = (n) => String(n).padStart(2, '0');
  return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
}

export function fmtHours(h) {
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${(Math.round(h * 10) / 10).toString().replace('.', ',')} h`;
}

export function fmtDate(iso, withTime = false) {
  if (!iso) return '';
  const d = new Date(iso);
  const opts = { day: '2-digit', month: '2-digit', year: 'numeric' };
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleString('pl-PL', opts);
}

export function toLocalInput(iso) {
  const d = iso ? new Date(iso) : new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function localInputToIso(v) {
  const d = new Date(v);
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const p = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${v.length === 16 ? v + ':00' : v}${sign}${p(off / 60)}:${p(off % 60)}`;
}

export function todayIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function uid(prefix = 'x') {
  return prefix + Math.random().toString(16).slice(2, 12);
}

export function plural(n, one, few, many) {
  const n10 = n % 10, n100 = n % 100;
  if (n === 1) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

export function isTyping(e) {
  const t = e.target;
  return t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

/** Pierścień postępu SVG. */
export function ring(pct, { size = 96, stroke = 9, color = 'var(--accent)', label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const wrap = h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } });
  wrap.innerHTML = `<svg width="${size}" height="${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/>` +
    `<circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke="${color}" style="color:${color}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>`;
  const lab = h('div', { class: 'ring-label' });
  if (label !== '') lab.append(h('span', { class: 't' }, label));
  if (sub) lab.append(h('small', { class: 's' }, sub));
  wrap.append(lab);
  const fg = wrap.querySelector('.ring-fg');
  const set = (p) => { fg.style.strokeDashoffset = String(c * (1 - Math.max(0, Math.min(1, p)))); };
  requestAnimationFrame(() => requestAnimationFrame(() => set(pct)));
  wrap.setPct = set;
  wrap.setLabel = (t, s) => { const tt = lab.querySelector('.t'); if (tt) tt.textContent = t; const ss = lab.querySelector('.s'); if (ss && s !== undefined) ss.textContent = s; };
  return wrap;
}

/**
 * Sortowanie przeciąganiem (HTML5 DnD) w obrębie jednej listy.
 * `list` – element-rodzic, dzieci muszą mieć element `.handle`.
 * `arr` – tablica danych w tej samej kolejności co dzieci, `onChange` – po zmianie kolejności.
 */
export function sortable(list, arr, onChange) {
  let from = null;
  const kids = () => [...list.children].filter((c) => c.dataset.sortIdx !== undefined);
  [...list.children].forEach((child, i) => {
    child.dataset.sortIdx = i;
    const handle = child.querySelector(':scope .handle');
    if (!handle) return;
    handle.addEventListener('mousedown', () => { child.draggable = true; });
    handle.addEventListener('touchstart', () => { child.draggable = true; }, { passive: true });
    child.addEventListener('dragstart', (e) => {
      if (!child.draggable) return;
      e.stopPropagation();
      from = i; child.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', String(i)); } catch (_) { /* ignore */ }
    });
    child.addEventListener('dragend', (e) => {
      e.stopPropagation();
      child.draggable = false; child.classList.remove('dragging');
      kids().forEach((k) => k.classList.remove('drop-before', 'drop-after'));
      from = null;
    });
    child.addEventListener('dragover', (e) => {
      if (from === null) return;
      e.preventDefault(); e.stopPropagation();
      const r = child.getBoundingClientRect();
      const before = e.clientY < r.top + r.height / 2;
      kids().forEach((k) => k.classList.remove('drop-before', 'drop-after'));
      child.classList.add(before ? 'drop-before' : 'drop-after');
    });
    child.addEventListener('drop', (e) => {
      if (from === null) return;
      e.preventDefault(); e.stopPropagation();
      const r = child.getBoundingClientRect();
      let to = i + (e.clientY < r.top + r.height / 2 ? 0 : 1);
      if (from < to) to -= 1;
      if (to !== from) {
        const [item] = arr.splice(from, 1);
        arr.splice(to, 0, item);
        onChange();
      }
    });
  });
}

export function download(filename, text, type = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  document.body.append(a); a.click(); a.remove();
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, text);
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }
}

// ------------------------------------------------------- komponenty bazowe ----
const sentence = (s) => { const t = String(s || '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

/** Typ dnia: ikona + etykieta + kolor (nigdy sam kolor). `types` = meta.day_types. */
export function dayTypeBadge(type, types = {}) {
  const t = types[type] || { label: type || 'dzień', icon: '📌' };
  return h('span', { class: `daytype dt-${type}` }, h('span', { 'aria-hidden': 'true' }, t.icon), sentence(t.label));
}

const STATUS_TXT = { todo: 'nie rozpoczęta', doing: 'w trakcie', done: 'ukończona', review: 'do powtórki' };
/** Status lekcji: ikona + tekst. `done`/`total` dopisuje „(x/y)” do „w trakcie”. */
export function statusBadge(status, { done = null, total = null } = {}) {
  const txt = STATUS_TXT[status] || status;
  return h('span', { class: `status ${status}` }, status === 'doing' && total ? `${txt} (${done}/${total})` : txt);
}

/** Ramka treści: kind = def | remember | example | mistake | legal. */
export function callout(kind, title, ...body) {
  return h('div', { class: `callout ${kind}`, role: 'note' }, h('div', { class: 'callout-h' }, title), ...body);
}

/** Uczciwy pasek postępu (wartość 0–1) z etykietą dla czytników ekranu. */
export function progressBar(value, label = '') {
  const pct = Math.round(Math.max(0, Math.min(1, value || 0)) * 100);
  return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label || `${pct}%` },
    h('div', { style: { width: `${pct}%` } }));
}

// ------------------------------------------------------------ motyw
export const isLight = () => document.documentElement.dataset.theme === 'light';

function lum(hex) {
  const ch = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const toneCache = new Map();

/** Kolor etapu/typu dnia dopasowany do motywu. W ciemnym — bez zmian (neon). W jasnym — najjaśniejsze przyciemnienie,
 *  które jako tekst na jasnej karcie (także z 11–14% domieszką akcentu) i jako tło pod białym tekstem daje ≥ 4,5:1 (ten sam algorytm co tools/contrast.py). */
export function tone(c) {
  if (!isLight() || typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (toneCache.has(c)) return toneCache.get(c);
  const ch = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  let out = c;
  for (let k = 1; k > 0.2; k -= 0.01) {
    out = '#' + ch.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
    if (contrast(out, '#efede7') >= 5.5 && contrast('#ffffff', out) >= 5.5) break; // zapas na tła z domieszką akcentu
  }
  toneCache.set(c, out);
  return out;
}
