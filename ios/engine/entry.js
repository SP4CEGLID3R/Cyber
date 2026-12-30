// Wejście silnika aplikacji iPhone. Swift wywołuje CQ.boot / CQ.request / CQ.fetchDone, a silnik oddaje wyniki przez
// funkcje hosta (__cq_reply, __cq_persist, __cq_fetch, __cq_event). Adresy „/api/…” to ta sama logika co w wersji web,
// adresy „/x/…” to dodatki dla ekranów telefonu (podział lekcji, objaśnienia komend, kopie, synchronizacja).
import { AREA_CACHE } from '../../web-src/static/web/backend/course.js';
import { Backend } from '../../web-src/static/web/backend/app.js';
import { D, setData } from '../../web-src/static/web/backend/data.js';
import { DT, HTTPError, norm } from '../../web-src/static/web/backend/py.js';
import { checkCmd, checkTask } from '../../web-src/static/web/backend/questions.js';
import { NotesFS } from '../../web-src/static/web/backend/vault.js';
import { collectBackup, collectFiles, exportAccountZip, exportNotesZip } from '../../web-src/static/web/notes-io.js';
import { firebaseConfig } from '../../web-src/static/web/firebase-config.js';
import { merge3, same } from '../../web-src/static/web/merge.js';
import { NOTE_MAX_CHARS } from './limits.js';
import { copyableText } from '../../static/js/md.js';
import { commandsIn, explain, glossaryUses, loadRef } from '../../static/js/ref.js';
import { link } from './stubs/api.js';
import { captured } from './stubs/zip.js';
import { createSync } from './sync.js';

const G = globalThis;
let backend = null;
let notes = null;
let sync = null;
let ref = { glossary: [], flags: {} };

// ------------------------------------------------------------ zapis na dysk ----
// Zmiany zbierają się w kolejce i trafiają na dysk jedną paczką, ZANIM ekran dostanie odpowiedź.
let outbox = [];
const put = (op) => { outbox.push(op); };
function flush() {
  if (!outbox.length) return '';
  // ostatni zapis tego samego pliku wygrywa; kolejność między plikami zostaje
  const last = new Map();
  outbox.forEach((o, i) => last.set(`${o.k}:${o.name}`, i));
  const ops = outbox.filter((o, i) => last.get(`${o.k}:${o.name}`) === i);
  const err = G.__cq_persist(JSON.stringify(ops));
  if (err) { outbox = ops; return String(err); } // nic nie ginie: spróbujemy przy następnym zapisie
  outbox = [];
  return '';
}
const persistFile = (name, text) => put({ k: 'file', name, text });
const notesSink = {
  write: (path, content, mtime) => put({ k: 'note', name: path, content, mtime }),
  remove: (path) => put({ k: 'note', name: path, content: null }),
  dir: (path, on) => put({ k: 'dir', name: path, on }),
};
const persistKV = (name, text) => put({ k: 'kv', name, text });

const clock = () => { const ms = Date.now(); return new DT(ms, typeof G.__cq_tz === 'function' ? G.__cq_tz(ms) : DT.localOffsetAt(ms)); };

function start({ files, noteList, dirs, kv }) {
  notes = new NotesFS(notesSink);
  notes.maxChars = NOTE_MAX_CHARS;
  notes.load(noteList || [], dirs || []);
  backend = new Backend({ files, notes, persist: persistFile, clock, platform: 'web' });
  link.handle = (m, u, b) => backend.handle(m, u, b);
  sync = createSync({ backend, notes, kv: kv || {}, persistKV, persistNote: notesSink, flush, projectId: firebaseConfig.projectId,
    onChange: (what) => G.__cq_event('changed', JSON.stringify(what)) });
}

// ------------------------------------------------------------ dodatki dla ekranów ----
/** Komenda z objaśnieniem części (te same wiersze co ramka komend w wersji web). */
function cmdRows(cmds) {
  const seen = new Set();
  const rows = [];
  for (const c of cmds) {
    for (const p of explain(c, ref.flags)) {
      if (p.tool && !p.unknown && !seen.has(`tool:${p.tool}`)) { seen.add(`tool:${p.tool}`); rows.push({ tool: true, part: p.tool, text: p.desc }); }
      for (const [frag, d] of p.rows) {
        const shell = !frag.startsWith('-') && !(ref.flags[p.tool] || { flags: [] }).flags.some((f) => frag.startsWith(f.flag));
        const k = shell ? `*:${frag}` : `${p.tool}:${frag}`;
        if (!seen.has(k)) { seen.add(k); rows.push({ tool: false, part: frag, text: d }); }
      }
    }
  }
  return rows;
}
const cmdBox = (cmds) => (cmds.length ? { cmds: cmds.map((c) => ({ text: c, copy: copyableText(c) })), rows: cmdRows(cmds) } : null);

const blank = (m) => ' '.repeat(m.length);
const visible = (t) => String(t || '').replace(/`[^`]*`/g, blank).replace(/\]\([^)]*\)/g, blank);
function glossOf(text, ms) {
  const t = visible(text);
  return (ms || []).map((m) => {
    for (const re of m.res) { const r = re.exec(t); if (r) return { word: r[0], term: m.g.term, full: m.g.full || '', def: m.g.def }; }
    return { word: '', term: m.g.term, full: m.g.full || '', def: m.g.def };
  });
}

/** Lekcja podzielona na ekrany telefonu: punkty kroków, a po ostatnim punkcie kroku jego pytania sprawdzające. */
async function lesson(id) {
  const data = await backend.handle('GET', `/api/day/${encodeURIComponent(id)}`);
  const qs = (data.questions || []).filter((q) => q.step_id && q.kind !== 'note');
  const segs = [];
  data.day.steps.forEach((st, si) => {
    const items = (st.lesson || []).length ? st.lesson : [null];
    items.forEach((text, ii) => segs.push({ si, ii, n: items.length, last: ii === items.length - 1, text: text || '', q: null }));
    qs.filter((q) => q.step_id === st.id).forEach((q) => segs.push({ si, ii: items.length - 1, n: items.length, last: false, text: '', q }));
  });
  const uses = glossaryUses(segs.map((s) => s.text));
  segs.forEach((s, i) => { s.gloss = glossOf(s.text, uses.get(i)); s.cmd = s.text ? cmdBox(commandsIn([s.text], ref.flags)) : null; });
  return { ...data, segs };
}

function glossary(q0) {
  const q = norm(q0 || '');
  const hit = (...xs) => xs.some((x) => norm(x || '').includes(q));
  const items = ref.glossary.filter((g) => !q || hit(g.term, ...g.aliases, g.full, g.def))
    .map((g) => ({ term: g.term, aliases: g.aliases, full: g.full || '', def: g.def }));
  const tools = q ? Object.entries(ref.flags).filter(([k, v]) => k !== '*' && hit(k, v.desc)).slice(0, 6)
    .map(([k, v]) => ({ name: k, desc: v.desc, flags: v.flags.slice(0, 8).map((f) => ({ flag: [f.flag, f.arg || f.literal].filter(Boolean).join(' '), desc: f.desc })) })) : [];
  return { items, tools };
}

async function cheatsheet(week) {
  const s = await backend.handle('GET', `/api/cheatsheet/${encodeURIComponent(week)}`);
  const days = [];
  for (const c of s.commands) {
    if (!days.length || days[days.length - 1].day !== c.day) days.push({ day: c.day, cmds: [] });
    days[days.length - 1].cmds.push({ text: c.cmd, copy: copyableText(c.cmd), rows: cmdRows([c.cmd]) });
  }
  const concepts = s.concepts.map((c) => { const m = /^(.+?)\s+[—–]\s+(.+)$/.exec(String(c)); return m ? { term: m[1], def: m[2] } : { term: c, def: '' }; });
  return { week: s.week, days, concepts };
}

/** Zapis notatki z edytora: gdy w międzyczasie przyszła inna wersja z konta, ta wersja zostaje obok jako kopia. */
async function saveNote(b) {
  const path = String(b.path || '');
  const cur = notes.files.get(path);
  let copy = null;
  if (cur && typeof b.base === 'string' && cur.content !== b.base && cur.content !== b.content) copy = sync.conflictCopy(path, cur.content);
  const r = await backend.handle('PUT', '/api/notes/file', { path, content: b.content });
  return { ...r, copy };
}

/** Notatka lekcji ze szkicu: `base` to treść, od której szkic wyszedł. To, co doszło w międzyczasie, zostaje. */
async function saveLessonNote(b) {
  const url = `/api/lesson-note/${encodeURIComponent(String(b.day || ''))}`;
  const trim = (s) => String(s ?? '').trimEnd();
  const cur = await backend.handle('GET', url);
  let body = String(b.body ?? ''), copy = null;
  if (cur.path && trim(cur.body) !== trim(b.base) && trim(cur.body) !== trim(body)) {
    if (trim(cur.body).startsWith(trim(b.base))) body = trim(body) + trim(cur.body).slice(trim(b.base).length); // dopisane na końcu
    else copy = sync.conflictCopy(cur.path, notes.files.get(cur.path).content);
  }
  const r = await backend.handle('PUT', url, { body, path: cur.path || b.path || null });
  return { ...r, body, copy };
}

/** Plan z edytora: zmiany względem `base` nakładają się na bieżący plan (z konta albo wczytanej kopii), a go nie zastępują. */
async function savePlan(b) {
  const cur = JSON.parse(backend.text('plan.json'));
  const moved = b.base && !same(b.base, cur);
  const plan = moved ? merge3(b.base, b.plan, cur) : b.plan;
  const r = await backend.handle('PUT', '/api/plan', { plan });
  return { ...r, plan: moved ? JSON.parse(backend.text('plan.json')) : null };
}

async function exported(fn) {
  captured.entries = null;
  await fn();
  if (!captured.entries) throw new HTTPError(500, 'Nie udało się przygotować kopii');
  return { entries: captured.entries.map((e) => ({ name: e.name, text: e.data ?? null, mtime: e.mtime || 0 })) };
}

/** Pliki od Swifta: {name, text} albo {name, entries:[{name, dir, data}]} (rozpakowany ZIP) → jak obiekty File w przeglądarce. */
const asFiles = (list) => (list || []).map((f) => ({ name: f.name, webkitRelativePath: f.relative || '',
  text: async () => String(f.text ?? '').replace(/^\uFEFF/, ''), arrayBuffer: async () => f.entries || [] }));

const X = {
  'GET /x/lesson': (q) => lesson(q.get('day') || ''),
  'GET /x/glossary': (q) => glossary(q.get('q')),
  'GET /x/cheatsheet': (q) => cheatsheet(q.get('week') || ''),
  'POST /x/explain': (_, b) => ({ box: cmdBox((b.cmds || []).map(String)) }),
  'POST /x/copyable': (_, b) => ({ text: copyableText(String(b.text ?? '')) }),
  'POST /x/check': (_, b) => ({ ok: b.kind === 'cmd' ? checkCmd(b, String(b.given ?? '')) : checkTask(b, String(b.given ?? '')) }),
  'POST /x/note-save': (_, b) => saveNote(b),
  'POST /x/lesson-note-save': (_, b) => saveLessonNote(b),
  'POST /x/plan-save': (_, b) => savePlan(b),
  'GET /x/export/account': () => exported(exportAccountZip),
  'GET /x/export/notes': () => exported(exportNotesZip),
  'POST /x/collect-notes': (_, b) => collectFiles(asFiles(b.files)),
  'POST /x/collect-backup': (_, b) => collectBackup(asFiles(b.files)),
  'GET /x/config': () => ({ apiKey: firebaseConfig.apiKey, projectId: firebaseConfig.projectId }),
  'GET /x/sync': () => sync.info(),
  'POST /x/sync': (_, b) => sync.run(b),
  'POST /x/sync/forget': () => sync.forget(),
};

async function dispatch(method, url, body) {
  if (!url.startsWith('/x/')) return backend.handle(method, url, body);
  const u = new URL(url, 'http://cq.local');
  const fn = X[`${method} ${u.pathname}`];
  if (!fn) throw new HTTPError(404, 'Not Found');
  return fn(u.searchParams, body || {});
}

// ------------------------------------------------------------ połączenie ze Swiftem ----
const waiting = new Map();
let fetchId = 0;
/** Zapytanie sieciowe przez Swift (URLSession + token konta). Rzuca tylko przy braku sieci. */
G.__cq_net = (req) => new Promise((resolve, reject) => {
  const id = ++fetchId;
  waiting.set(id, { resolve, reject });
  G.__cq_fetch(id, JSON.stringify(req));
});

G.CQ = {
  /** Zwraca '' albo opis błędu. Teksty JSON danych wbudowanych i stan z dysku. */
  boot(constants, lessons, reference, planDefault, areas, saved) {
    try {
      setData({ constants: JSON.parse(constants), lessons: JSON.parse(lessons), reference: JSON.parse(reference), planDefault: JSON.parse(planDefault) });
      if (areas) for (const [k, v] of JSON.parse(areas)) AREA_CACHE.set(k, v);
      outbox = [];
      const s = JSON.parse(saved);
      const files = {};
      for (const [n, t] of Object.entries(s.files || {})) files[n] = JSON.parse(t);
      start({ files, noteList: s.notes, dirs: s.dirs, kv: s.kv });
      ref = D.reference;
      backend.summary(); // zły plan albo postęp ma wyjść na jaw teraz, a nie na ekranie
      loadRef(); // słowniczek i flagi dla modułu ref.js (ten sam obiekt)
      return flush();
    } catch (e) { return `${e.message || e}`; }
  },
  request(id, method, url, body) {
    const done = (status, out) => {
      const err = flush();
      if (err) G.__cq_reply(id, 507, JSON.stringify({ detail: `Nie zapisano na telefonie: ${err}` }));
      else G.__cq_reply(id, status, JSON.stringify(out === undefined ? null : out));
    };
    let p;
    try { p = dispatch(method, url, body ? JSON.parse(body) : undefined); } catch (e) { p = Promise.reject(e); }
    p.then((out) => done(200, out), (e) => done(e && e.status ? e.status : 500, { detail: (e && (e.detail || e.message)) || String(e), code: (e && e.code) || '' }));
  },
  fetchDone(id, status, text) {
    const w = waiting.get(id);
    if (!w) return;
    waiting.delete(id);
    if (status > 0) w.resolve({ status, text }); else w.reject(Object.assign(new Error(text || 'Brak połączenia'), { offline: true }));
  },
};
