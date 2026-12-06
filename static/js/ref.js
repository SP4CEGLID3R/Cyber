// Słowniczek i objaśnienia komend (dane z /api/reference: cyberquest/reference/glossary.md i flags.md).
// • cmdBox(komendy) — komenda z „Kopiuj” i tabelką „flaga → znaczenie”;
// • glossaryUses / decorateGlossary — skrót podkreślony z definicją przy pierwszym użyciu w lekcji;
// • openGlossary() — okno z wyszukiwarką (klawisz g) i zakładką „Ściąga tygodnia”.
import { GET, state } from './api.js';
import { codeBlock, renderInline } from './md.js';
import { modal } from './modals.js';
import { h } from './util.js';

let REF = null;
let loading = null;
export function loadRef() {
  if (REF) return Promise.resolve(REF);
  if (!loading) loading = GET('/api/reference').then((r) => { REF = r; return r; }).catch(() => { loading = null; return { glossary: [], flags: {} }; });
  return loading;
}
export const refNow = () => REF;

// ------------------------------------------------------------ komendy ----
const PROMPT = /^\s*(?:\$|#|PS(?: [^>]*)?>|C:\\[^>]*>)\s+/;
const OPS = new Set(['|', '&&', '||', ';', '>', '>>', '2>', '2>/dev/null', '2>&1']);

/** Dzieli komendę na słowa jak powłoka (z grubsza): cudzysłowy i $(...) zostają w jednym słowie. */
export function tokenize(cmd) {
  const s = String(cmd || '').replace(PROMPT, '').trim();
  const out = [];
  let cur = '';
  let i = 0;
  const push = () => { if (cur) out.push(cur); cur = ''; };
  while (i < s.length) {
    const c = s[i];
    if (c === "'" || c === '"') {
      const j = s.indexOf(c, i + 1);
      const end = j < 0 ? s.length : j + 1;
      cur += s.slice(i, end); i = end; continue;
    }
    if (c === '$' && s[i + 1] === '(') {
      let depth = 0; let j = i;
      for (; j < s.length; j += 1) { if (s[j] === '(') depth += 1; else if (s[j] === ')') { depth -= 1; if (!depth) break; } }
      cur += s.slice(i, j + 1); i = j + 1; continue;
    }
    if (/\s/.test(c)) { push(); i += 1; continue; }
    if (c === '|' || c === '&' || c === ';') {
      push();
      const two = s.slice(i, i + 2);
      if (two === '||' || two === '&&') { out.push(two); i += 2; } else { out.push(c); i += 1; }
      continue;
    }
    cur += c; i += 1;
  }
  push();
  // „2>” + „/dev/null” jako jeden operator
  return out.reduce((a, t) => { if (t === '/dev/null' && a[a.length - 1] === '2>') a[a.length - 1] = '2>/dev/null'; else a.push(t); return a; }, []);
}

function toolAt(toks, i, flags) {
  const two = `${toks[i]} ${toks[i + 1] || ''}`;
  if (flags[two]) return [two, 2];
  const name = String(toks[i] || '').split('/').pop().toLowerCase();
  const key = Object.keys(flags).find((k) => k !== '*' && k.toLowerCase() === name);
  return key ? [key, 1] : [null, 1];
}

/**
 * Objaśnia komendę: [{tool, desc, rows: [[fragment, znaczenie]]}] — po jednej pozycji na każdą komendę w potoku.
 * Zwykłe argumenty (nazwy plików) pomijamy; objaśniamy flagi z flags.md i operatory powłoki.
 */
export function explain(cmd, flags = (REF && REF.flags) || {}) {
  const toks = tokenize(cmd);
  const ops = (flags['*'] && flags['*'].flags) || [];
  const op = (t) => ops.find((o) => o.flag === t);
  const parts = [];
  let cur = null;
  let i = 0;
  let expectTool = true;
  while (i < toks.length) {
    const t = toks[i];
    if (OPS.has(t) || (op(t) && ['|', '&&', '>', '>>', '2>/dev/null'].includes(t))) {
      const o = op(t);
      if (o) (cur || (parts[0] = parts[0] || { tool: '', desc: '', rows: [] })).rows.push([t, o.desc]);
      if (['|', '&&', '||', ';'].includes(t)) expectTool = true;
      if (['>', '>>'].includes(t)) i += 1; // nazwa pliku po przekierowaniu
      i += 1; continue;
    }
    if (expectTool) {
      if (t === 'sudo') { const sd = flags.sudo; parts.push(cur = { tool: 'sudo', desc: sd ? sd.desc : 'uruchom jako administrator', rows: [] }); i += 1; continue; }
      const [tool, n] = toolAt(toks, i, flags);
      parts.push(cur = tool ? { tool, desc: flags[tool].desc, rows: [] } : { tool: toks[i], desc: '', rows: [], unknown: true });
      expectTool = false; i += n; continue;
    }
    if (t.startsWith('$(')) {
      const o = op('$(...)');
      if (o) cur.rows.push([t.length > 24 ? '$(...)' : t, o.desc]);
      i += 1; continue;
    }
    const fl = cur && !cur.unknown ? flags[cur.tool].flags : [];
    const next = toks[i + 1];
    const lit = fl.find((f) => f.flag === t && f.literal && f.literal === next);
    const exact = lit || fl.find((f) => f.flag === t && !f.literal);
    if (exact) {
      if (exact.arg && next !== undefined) {
        // „właścicielem jest użytkownik U” → „… użytkownik `bandit7`”
        const d = exact.desc.replace(new RegExp(`(^|\\s)${escRe(exact.arg)}(?=$|[\\s,.)])`), `$1\`${next}\``);
        cur.rows.push([`${t} ${next}`, d]); i += 2; continue;
      }
      if (lit) { cur.rows.push([`${t} ${next}`, exact.desc]); i += 2; continue; }
      cur.rows.push([t, exact.desc]); i += 1; continue;
    }
    // sklejone krótkie flagi: -la = -l + -a
    if (/^-[A-Za-z]{2,}$/.test(t) && fl.length) {
      const each = [...t.slice(1)].map((ch) => fl.find((f) => f.flag === `-${ch}` && !f.literal && !f.arg));
      if (each.every(Boolean)) { cur.rows.push([t, each.map((f) => `${f.flag}: ${f.desc}`).join('; ')]); i += 1; continue; }
    }
    const o = op(t);
    if (o && t === '~') cur.rows.push([t, o.desc]);
    else if (t === './*') cur.rows.push([t, 'wszystkie pliki w bieżącym katalogu (`./` = tutaj, `*` = dowolna nazwa; listę rozwija powłoka)']);
    else if (/^[^'"]*\*/.test(t) && op('*')) cur.rows.push([t, op('*').desc]);
    else if (t.startsWith('./') && t.length > 2 && op('./')) cur.rows.push([t, op('./').desc]);
    i += 1;
  }
  return parts.filter((p) => p.tool || p.rows.length);
}

/** Komendy z `kodu` w tekście, które da się objaśnić (znane narzędzie i co najmniej jedna objaśniona flaga). */
export function commandsIn(texts, flags = (REF && REF.flags) || {}) {
  const out = [];
  for (const t of texts) {
    for (const m of String(t || '').matchAll(/`([^`\n]+)`/g)) {
      const c = m[1].trim();
      if (!/\s/.test(c) || out.includes(c)) continue;
      const ex = explain(c, flags);
      if (ex.some((p) => !p.unknown && p.tool) && ex.some((p) => p.rows.length)) out.push(c);
    }
  }
  return out;
}

/** Ramka komend: każda z „Kopiuj”, pod spodem jedna tabelka flag (bez powtórzeń). */
export function cmdBox(cmds, { title = 'Komendy w tym punkcie' } = {}) {
  if (!cmds.length || !REF) return null;
  const box = h('div', { class: 'cmdbox' }, h('div', { class: 'cmdbox-h' }, title));
  const seen = new Set();
  const rows = [];
  for (const c of cmds) {
    box.append(codeBlock(c, { kind: 'cmd' }));
    for (const p of explain(c)) {
      if (p.tool && !p.unknown && !seen.has(`tool:${p.tool}`)) { seen.add(`tool:${p.tool}`); rows.push(['tool', p.tool, p.desc]); }
      for (const [frag, d] of p.rows) {
        const shell = !frag.startsWith('-') && !(REF.flags[p.tool] || { flags: [] }).flags.some((f) => frag.startsWith(f.flag));
        const k = shell ? `*:${frag}` : `${p.tool}:${frag}`; // operatory powłoki objaśniamy raz na ramkę
        if (!seen.has(k)) { seen.add(k); rows.push(['flag', frag, d]); }
      }
    }
  }
  if (rows.length) {
    box.append(h('table', { class: 'flagtab' }, h('caption', { class: 'sr-only' }, 'Co znaczą części komendy'),
      h('tbody', {}, rows.map(([kind, a, d]) => h('tr', { class: kind === 'tool' ? 'ft-tool' : '' },
        h('th', { scope: 'row' }, h('code', {}, a)), h('td', {}, renderInline(d)))))));
  }
  return box;
}

/** Zwięzła lista do ściągi: komenda + „Kopiuj” + jednolinijkowe objaśnienie. */
export function cmdList(cmds) {
  return h('ul', { class: 'cmdlist' }, cmds.map((c) => {
    const ex = explain(c).filter((p) => p.tool && !p.unknown);
    const parts = ex.map((p) => [h('b', {}, p.tool), ` ${p.desc}`, ...p.rows.map(([f, d]) => [' · ', h('code', {}, f), ' ', renderInline(d)])]);
    return h('li', {}, h('div', { class: 'cl-row' }, codeBlock(c, { kind: 'cmd' })),
      parts.length ? h('div', { class: 'cl-ex' }, parts.map((x, i) => (i ? ['; ', x] : x))) : null);
  }));
}

// ------------------------------------------------------------ słowniczek ----
const isAbbr = (f) => /^[A-Z0-9][A-Z0-9+\-/.]*$/.test(f) && /[A-Z]/.test(f);
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let MATCHERS = null;
function matchers() {
  if (MATCHERS || !REF) return MATCHERS || [];
  MATCHERS = REF.glossary.map((g, idx) => ({ idx, g,
    res: [g.term, ...g.aliases].filter((f) => f.length >= 2).map((f) => new RegExp(`(?<![\\p{L}\\p{N}_-])${escRe(f)}(?![\\p{L}\\p{N}_])`, isAbbr(f) ? 'u' : 'iu')) }));
  return MATCHERS;
}
const plain = (t) => String(t || '').replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']');

/** Dla listy tekstów lekcji (w kolejności): indeks tekstu → hasła, które pojawiają się w nim pierwszy raz. */
export function glossaryUses(texts) {
  const first = new Map();
  for (const m of matchers()) {
    const i = texts.findIndex((t) => m.res.some((re) => re.test(plain(t))));
    if (i >= 0) { if (!first.has(i)) first.set(i, []); first.get(i).push(m); }
  }
  return first;
}

let tipN = 0;
function glossTip(text, g) {
  tipN += 1;
  const id = `gl-tip-${tipN}`;
  return h('span', { class: 'gl', tabindex: '0', 'aria-describedby': id },
    text, h('span', { class: 'gl-tip', role: 'tooltip', id },
      h('b', {}, g.term), g.full ? h('span', { class: 'gl-full' }, ` (${g.full})`) : null, ' — ', renderInline(g.def)));
}

/** Podkreśla w wyrenderowanym tekście pierwsze wystąpienie podanych haseł (poza kodem i linkami). */
export function decorateGlossary(el, ms) {
  if (!ms || !ms.length) return el;
  for (const m of ms) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest('code, a, kbd, pre, .gl') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let node; let done = false;
    while (!done && (node = walker.nextNode())) {
      for (const re of m.res) {
        const r = re.exec(node.data);
        if (!r) continue;
        const after = node.splitText(r.index);
        after.data = after.data.slice(r[0].length);
        after.before(glossTip(r[0], m.g));
        done = true; break;
      }
    }
  }
  return el;
}

// ------------------------------------------------------------ okno słowniczka (g) ----
let weekForSheet = null;
/** Lekcja ustawia swój tydzień — ściąga w oknie pokazuje wtedy ten tydzień, a nie bieżący. */
export function setGlossaryWeek(id) { weekForSheet = id || null; }

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

export async function openGlossary(query = '') {
  if (document.querySelector('.modal-back')) return;
  const ref = await loadRef();
  const input = h('input', { type: 'search', class: 'gl-search', placeholder: 'Szukaj: skrót, pojęcie, komenda…', 'aria-label': 'Szukaj w słowniczku', value: query });
  const list = h('dl', { class: 'gl-list' });
  const count = h('p', { class: 'tiny muted', 'aria-live': 'polite' });
  const tabGl = h('button', { class: 'on', role: 'tab', 'aria-selected': 'true' }, 'Słowniczek');
  const tabSheet = h('button', { role: 'tab', 'aria-selected': 'false' }, 'Ściąga tygodnia');
  const paneGl = h('div', { role: 'tabpanel' }, input, count, list);
  const paneSheet = h('div', { role: 'tabpanel', hidden: true }, h('p', { class: 'muted' }, 'Wczytuję…'));
  const flagsHit = (q) => Object.entries(ref.flags).filter(([k, v]) => k !== '*' && (fold(k).includes(q) || fold(v.desc).includes(q)));

  const draw = () => {
    const q = fold(input.value.trim());
    const hits = ref.glossary.filter((g) => !q || [g.term, ...g.aliases, g.full, g.def].some((x) => fold(x).includes(q)));
    list.replaceChildren(...hits.flatMap((g) => [
      h('dt', {}, h('b', {}, g.term), g.aliases.length ? h('span', { class: 'muted' }, ` · ${g.aliases.join(' · ')}`) : null,
        g.full ? h('div', { class: 'gl-full' }, g.full) : null),
      h('dd', {}, renderInline(g.def))]));
    const tools = q ? flagsHit(q) : [];
    for (const [k, v] of tools.slice(0, 6)) {
      list.append(h('dt', {}, h('code', {}, k), h('span', { class: 'chip' }, 'narzędzie')),
        h('dd', {}, renderInline(v.desc), v.flags.length ? h('ul', { class: 'gl-flags' }, v.flags.slice(0, 8).map((f) => h('li', {},
          h('code', {}, [f.flag, f.arg || f.literal].filter(Boolean).join(' ')), ' — ', renderInline(f.desc)))) : null));
    }
    count.textContent = q ? `Wyniki: ${hits.length + tools.length}` : `${ref.glossary.length} haseł`;
  };
  input.addEventListener('input', draw);
  draw();

  let sheetLoaded = false;
  async function loadSheet() {
    if (sheetLoaded) return;
    sheetLoaded = true;
    try {
      let wid = weekForSheet;
      if (!wid && state.summary && state.summary.today_id) wid = (await GET(`/api/day/${encodeURIComponent(state.summary.today_id)}`)).week.id;
      if (!wid) { paneSheet.replaceChildren(h('p', { class: 'muted' }, 'Brak bieżącego tygodnia.')); return; }
      const s = await GET(`/api/cheatsheet/${encodeURIComponent(wid)}`);
      paneSheet.replaceChildren(h('h3', { class: 'gl-week' }, `Tydzień ${s.week.num}: ${s.week.title}`));
      if (!s.commands.length) paneSheet.append(h('p', { class: 'muted' }, 'Ten tydzień nie ma jeszcze komend do ściągi.'));
      const byDay = new Map();
      s.commands.forEach((c) => { if (!byDay.has(c.day)) byDay.set(c.day, []); byDay.get(c.day).push(c.cmd); });
      for (const [day, cmds] of byDay) paneSheet.append(h('h4', { class: 'cl-day' }, day || 'Komendy'), cmdList(cmds));
      if (s.concepts.length) {
        paneSheet.append(h('h4', { class: 'cl-day' }, 'Pojęcia tygodnia'),
          h('dl', { class: 'gl-list flat' }, s.concepts.flatMap((c) => {
            const m = String(c).match(/^(.+?)\s+[—–]\s+(.+)$/);
            return m ? [h('dt', {}, renderInline(m[1])), h('dd', {}, renderInline(m[2]))] : [h('dt', {}, renderInline(c))];
          })));
      }
    } catch (e) { paneSheet.replaceChildren(h('p', { class: 'q-err' }, `⚠ ${e.message}`)); }
  }
  const pick = (sheet) => {
    tabGl.classList.toggle('on', !sheet); tabSheet.classList.toggle('on', sheet);
    tabGl.setAttribute('aria-selected', String(!sheet)); tabSheet.setAttribute('aria-selected', String(sheet));
    paneGl.hidden = sheet; paneSheet.hidden = !sheet;
    if (sheet) loadSheet(); else input.focus();
  };
  tabGl.addEventListener('click', () => pick(false));
  tabSheet.addEventListener('click', () => pick(true));
  modal('Słowniczek', h('div', { class: 'gl-modal' }, h('div', { class: 'fx-switch gl-tabs', role: 'tablist' }, tabGl, tabSheet), paneGl, paneSheet), { wide: true });
}
