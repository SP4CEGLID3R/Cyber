// Synchronizacja z kontem przez Firestore REST — te same dokumenty co wersja web (store.js, sync.js, firestore.rules):
//   users/{uid}/files/{plik}            { parts, size, rev, id, base, chain, updated }  + parts/{i} { d, rev, id }
//   users/{uid}/notes/{ścieżka zakod.}  { path, content, mtime }      users/{uid}/dirs/{ścieżka zakod.} { path }
// Zasady: telefon ma zawsze pełne dane u siebie. Dla każdego pliku pamięta ostatnią wspólną wersję („baza”), więc
// zmiany zrobione offline po prostu różnią się od bazy i zostaną wysłane przy następnej okazji (także po restarcie).
// Gdy na koncie jest nowsza wersja, scala je merge3 (merge.js) i dopiero wynik zapisuje; zapis ze starą bazą odrzucają reguły.
import { merge3, same } from '../../web-src/static/web/merge.js';
import { D } from '../../web-src/static/web/backend/data.js';
import { migratePlan } from '../../web-src/static/web/backend/importer.js';
import { defaultSettings, emptyProgress, emptyTimelog } from '../../web-src/static/web/backend/logic.js';
import { deepcopy, hexId, sha1hex } from '../../web-src/static/web/backend/py.js';
import { setFrontmatterKey } from '../../web-src/static/web/backend/vault.js';
import { CHAIN, FILES, PART_CHARS } from './limits.js';

export class SyncError extends Error {
  constructor(code, message, status = 409) { super(message); this.code = code; this.status = status; }
}

// ------------------------------------------------------------ Firestore REST ----
const enc = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'object') return { mapValue: { fields: encFields(v) } };
  return { stringValue: String(v) };
};
const encFields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const dec = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  if ('mapValue' in v) return decFields(v.mapValue.fields);
  return 'timestampValue' in v ? v.timestampValue : null;
};
const decFields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)]));

function rest(projectId, root) {
  const base = `projects/${projectId}/databases/(default)/documents`;
  const url = (p) => `${root}/v1/${p}`;
  async function call(method, path, body) {
    const r = await globalThis.__cq_net({ method, url: url(path), body: body === undefined ? null : JSON.stringify(body) });
    let data = null;
    try { data = r.text ? JSON.parse(r.text) : null; } catch (_) { /* odpowiedź inna niż JSON */ }
    if (r.status >= 200 && r.status < 300) return data;
    const err = (Array.isArray(data) ? data[0] : data || {}).error || {};
    throw Object.assign(new Error(err.message || `HTTP ${r.status}`), { http: r.status, reason: err.status || '' });
  }
  // Identyfikator dokumentu zawiera już „%2F”, więc w adresie koduje się go jeszcze raz.
  const seg = (parts) => parts.map(encodeURIComponent).join('/');
  const name = (parts) => `${base}/${parts.join('/')}`;
  return {
    async get(...parts) {
      try { const d = await call('GET', `${base}/${seg(parts)}`); return { data: decFields(d.fields), ut: d.updateTime }; } catch (e) { if (e.http === 404) return null; throw e; }
    },
    async list(...parts) {
      const out = [];
      let token = '';
      do {
        const r = await call('GET', `${base}/${seg(parts)}?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`);
        for (const d of (r && r.documents) || []) out.push({ id: d.name.split('/').pop(), data: decFields(d.fields), ut: d.updateTime });
        token = (r && r.nextPageToken) || '';
      } while (token);
      return out;
    },
    /** writes: [{set: ścieżka, data, ut?, fresh?} | {del: ścieżka, ut?}] — wszystko albo nic. Zwraca czasy zapisu. */
    async commit(writes) {
      const r = await call('POST', `${base}:commit`, { writes: writes.map((w) => {
        const pre = w.ut ? { currentDocument: { updateTime: w.ut } } : w.fresh ? { currentDocument: { exists: false } } : {};
        return w.set ? { update: { name: name(w.set), fields: encFields(w.data) }, ...pre } : { delete: name(w.del), ...pre };
      }) });
      return ((r && r.writeResults) || []).map((x) => x.updateTime || (r && r.commitTime) || '');
    },
  };
}
const stale = (e) => e.http === 403 || e.http === 409 || e.http === 412 || (e.http === 400 && e.reason === 'FAILED_PRECONDITION') || e.http === 404;

/** Dzieli tekst na części, nie przecinając pary zastępczej (emoji) na granicy. */
export function chunks(text, size = PART_CHARS) {
  const out = [];
  for (let i = 0; i < text.length;) {
    let j = Math.min(text.length, i + size);
    const c = text.charCodeAt(j - 1);
    if (j < text.length && c >= 0xd800 && c < 0xdc00) j--;
    out.push(text.slice(i, j));
    i = j;
  }
  return out.length ? out : [''];
}

const docId = (path) => encodeURIComponent(path);
const parentOf = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };

// ------------------------------------------------------------ synchronizacja ----
export function createSync({ backend, notes, kv, persistKV, persistNote, flush, projectId, onChange }) {
  const read = (k, d) => { try { return kv[k] ? JSON.parse(kv[k]) : d; } catch (_) { return d; } };
  let meta = read('sync-meta', { uid: '', files: {}, last: '' });
  let noteState = read('sync-notes', { notes: {}, dirs: [] }); // ścieżka → { h: skrót treści, ut: czas zapisu na koncie }
  const bases = new Map(FILES.map((n) => [n, kv[`sync-base-${n}`] ?? null]));
  let running = null;

  const saveMeta = () => persistKV('sync-meta', JSON.stringify(meta));
  const saveNotes = () => persistKV('sync-notes', JSON.stringify(noteState));
  const setBase = (name, ver, text) => { bases.set(name, text); persistKV(`sync-base-${name}`, text); meta.files[name] = ver; saveMeta(); };
  const commitLocal = () => { const e = flush(); if (e) throw new SyncError('disk', `Nie zapisano na telefonie: ${e}`, 507); };

  function clear(uid = '') {
    meta = { uid, files: {}, last: '' };
    noteState = { notes: {}, dirs: [] };
    for (const n of FILES) { bases.set(n, null); persistKV(`sync-base-${n}`, ''); }
    saveMeta(); saveNotes();
  }

  /** Zmiana konta: telefon wraca do stanu świeżej instalacji jednym zapisem, więc nic z poprzedniego konta nie trafi na nowe. */
  function startFresh(uid) {
    for (const n of FILES) { backend.replace(n, deepcopy(pristine[n]())); persistFileNow(n); }
    for (const p of [...notes.files.keys()]) setLocal(p, null);
    for (const d of [...notes.dirs]) { notes.dirs.delete(d); persistNote.dir(d, false); }
    clear(uid);
    commitLocal();
    onChange({ what: 'account' });
  }

  // Bez wspólnej wersji (pierwsze logowanie) punktem odniesienia są dane świeżej instalacji: dzięki temu nieruszony
  // domyślny plan nie przywraca rzeczy usuniętych na koncie, a wszystko, co zrobiono po obu stronach, zostaje.
  const pristine = { 'plan.json': () => D.planDefault, 'progress.json': emptyProgress, 'time_log.json': emptyTimelog, 'settings.json': defaultSettings };
  const isDirty = (name) => {
    const b = bases.get(name);
    return !b || !same(JSON.parse(backend.text(name)), JSON.parse(b));
  };

  // ---------------------------------------------------------- pliki danych
  async function peek(db, uid, name) {
    for (let i = 0; i < 4; i++) {
      const man = await db.get('users', uid, 'files', name);
      if (!man) return null;
      const ver = { rev: man.data.rev || 0, parts: man.data.parts || 0, id: man.data.id || '', chain: man.data.chain || [] };
      const mine = meta.files[name];
      if (mine && ver.id && mine.id === ver.id) return { ver, ut: man.ut, text: null };
      const parts = await Promise.all(Array.from({ length: ver.parts }, (_, k) => db.get('users', uid, 'files', name, 'parts', String(k))));
      if (parts.every((p) => p && p.data.rev === ver.rev && (p.data.id || '') === ver.id)) return { ver, ut: man.ut, text: parts.map((p) => p.data.d).join('') };
    }
    throw new SyncError('busy', `Konto właśnie się zmienia (${name}). Spróbuję za chwilę.`);
  }

  async function push(db, uid, name, remote) {
    const text = backend.text(name);
    const old = remote ? remote.ver : { rev: 0, parts: 0, id: '', chain: [] };
    const list = chunks(text);
    const id = hexId(18);
    const ver = { rev: old.rev + 1, parts: list.length, id, chain: [...old.chain, id].slice(-CHAIN) };
    const file = ['users', uid, 'files', name];
    await db.commit([
      ...list.map((d, i) => ({ set: [...file, 'parts', String(i)], data: { d, rev: ver.rev, id } })),
      ...Array.from({ length: Math.max(0, old.parts - list.length) }, (_, i) => ({ del: [...file, 'parts', String(list.length + i)] })),
      { set: file, data: { ...ver, base: old.id, size: text.length, updated: Date.now() }, ...(remote ? { ut: remote.ut } : { fresh: true }) },
    ]);
    setBase(name, ver, text);
    commitLocal();
  }

  async function syncFile(db, uid, name) {
    let last = null;
    for (let i = 0; i < 6; i++) {
      const remote = await peek(db, uid, name);
      if (remote && remote.text !== null) {
        const theirs = JSON.parse(remote.text);
        // telefon wyszedł od zapamiętanej wersji, więc to ona jest bazą, choćby na koncie minęło już sto następnych
        const base = bases.get(name) ? JSON.parse(bases.get(name)) : pristine[name]();
        const mine = JSON.parse(backend.text(name));
        const merged = deepcopy(merge3(base, mine, theirs));
        if (name === 'plan.json') migratePlan(merged); // na koncie może leżeć plan ze starszej wersji aplikacji
        setBase(name, remote.ver, remote.text);
        if (!same(merged, mine)) {
          backend.replace(name, merged);
          persistFileNow(name);
          onChange({ what: name });
        }
        commitLocal();
      }
      if (remote && !isDirty(name)) return;
      try { await push(db, uid, name, remote); } catch (e) {
        if (!stale(e)) throw e;
        last = e; // ktoś zapisał w międzyczasie → pobierz, scal, spróbuj jeszcze raz
        continue;
      }
      if (!isDirty(name)) return;
    }
    if (last && last.http === 403) throw new SyncError('denied', 'Konto odrzuciło zapis. Sprawdź, czy ma dostęp.', 403);
    throw new SyncError('busy', `Nie udało się teraz zapisać (${name}). Spróbuję później.`);
  }
  const persistFileNow = (name) => backend.persistFn(name, backend.text(name));

  // ---------------------------------------------------------- notatki
  const localNote = (p) => (notes.files.has(p) ? notes.files.get(p) : null);
  function setLocal(path, content, mtime) {
    if (content === null) { notes.files.delete(path); persistNote.remove(path); return; }
    const dir = parentOf(path);
    if (dir) notes.mkdirs(dir);
    notes.files.set(path, { content, mtime: mtime || 0 });
    persistNote.write(path, content, mtime || 0);
  }
  /** Odkłada treść obok jako „nazwa (konflikt).md” — bez powiązania z dniem, żeby lekcja miała dalej jedną notatkę. */
  function conflictCopy(path, content) {
    const base = path.replace(/\.md$/i, '');
    let p = `${base} (konflikt).md`;
    for (let i = 2; notes.exists(p); i++) p = `${base} (konflikt ${i}).md`;
    setLocal(p, setFrontmatterKey(content, 'plan_day', ''), Date.now() / 1000);
    return p;
  }

  async function syncNotes(db, uid, full) {
    const st = noteState.notes;
    const h = (c) => sha1hex(c);
    let remote = null;
    if (full) remote = new Map((await db.list('users', uid, 'notes')).filter((d) => typeof d.data.path === 'string' && typeof d.data.content === 'string').map((d) => [d.data.path, d]));
    const paths = new Set([...notes.files.keys(), ...Object.keys(st), ...(remote ? remote.keys() : [])]);
    let changed = false;
    let conflicts = 0;
    let before = JSON.stringify(st);
    for (const path of paths) {
      for (let i = 0; i < 4; i++) {
        const s = st[path];
        const pre = localNote(path);
        const localDirty = s ? !pre || h(pre.content) !== s.h : !!pre;
        if (!remote && !localDirty) break;
        let r;
        if (remote && i === 0) r = remote.get(path) || null; else r = await db.get('users', uid, 'notes', docId(path));
        const l = localNote(path); // stan z tej chwili: w czasie czekania na sieć użytkownik mógł pisać dalej
        const lh = l ? h(l.content) : null;
        const dirty = s ? lh !== s.h : !!l;
        const remoteChanged = s ? !r || (r.ut !== s.ut && h(r.data.content) !== s.h) : !!r;
        if (l && r && l.content === r.data.content) { st[path] = { h: lh, ut: r.ut }; break; }
        if (!l && !r) { delete st[path]; break; }
        if (!dirty && remoteChanged) {
          setLocal(path, r ? r.data.content : null, r ? r.data.mtime : 0);
          if (r) st[path] = { h: h(r.data.content), ut: r.ut }; else delete st[path];
          changed = true;
          break;
        }
        if (!dirty) { if (r) st[path] = { h: s.h, ut: r.ut }; break; }
        if (remoteChanged && r && !l) { // usunięta tutaj, ale zmieniona gdzie indziej → zostaje
          setLocal(path, r.data.content, r.data.mtime); st[path] = { h: h(r.data.content), ut: r.ut }; changed = true; break;
        }
        if (remoteChanged && r && l) { // obie strony zmieniły: nowsza zostaje, starsza obok jako kopia
          const mineNewer = (l.mtime || 0) >= (r.data.mtime || 0);
          paths.add(conflictCopy(path, mineNewer ? r.data.content : l.content));
          st[path] = { h: h(r.data.content), ut: r.ut }; // konflikt rozliczony, nawet gdy zaraz zabraknie sieci
          conflicts++;
          changed = true;
          if (!mineNewer) { setLocal(path, r.data.content, r.data.mtime); break; }
          saveNotes(); commitLocal();
        }
        try {
          if (l) {
            const [ut] = await db.commit([{ set: ['users', uid, 'notes', docId(path)], data: { path, content: l.content, mtime: l.mtime || 0 }, ...(r ? { ut: r.ut } : { fresh: true }) }]);
            st[path] = { h: lh, ut };
          } else { await db.commit([{ del: ['users', uid, 'notes', docId(path)], ut: r.ut }]); delete st[path]; }
          break;
        } catch (e) {
          if (!stale(e) || i === 3) throw e.http === 403 ? new SyncError('denied', 'Konto odrzuciło zapis notatki.', 403) : e;
        }
      }
      const now = JSON.stringify(st);
      if (now !== before) { before = now; saveNotes(); }
      commitLocal();
    }
    // foldery
    const known = new Set(noteState.dirs);
    const localDirs = new Set(notes.dirs);
    const add = [...localDirs].filter((d) => !known.has(d));
    const del = [...known].filter((d) => !localDirs.has(d));
    if (full) {
      const remoteDirs = new Set((await db.list('users', uid, 'dirs')).map((d) => d.data.path).filter((p) => typeof p === 'string'));
      for (const d of remoteDirs) if (!known.has(d) && !notes.dirs.has(d)) { notes.dirs.add(d); persistNote.dir(d, true); changed = true; }
      for (const d of known) if (!remoteDirs.has(d) && notes.dirs.has(d) && ![...notes.files.keys()].some((k) => k.startsWith(`${d}/`))) { notes.dirs.delete(d); persistNote.dir(d, false); changed = true; }
    }
    const writes = [...add.map((d) => ({ set: ['users', uid, 'dirs', docId(d)], data: { path: d } })), ...del.map((d) => ({ del: ['users', uid, 'dirs', docId(d)] }))];
    for (let i = 0; i < writes.length; i += 200) await db.commit(writes.slice(i, i + 200));
    noteState.dirs = [...notes.dirs];
    saveNotes(); commitLocal();
    if (changed) onChange({ what: 'notes', conflicts });
    return conflicts;
  }

  // ---------------------------------------------------------- całość
  const pendingCount = () => FILES.filter((n) => meta.files[n] && isDirty(n)).length
    + [...notes.files].filter(([p, f]) => { const s = noteState.notes[p]; return !s || s.h !== sha1hex(f.content); }).length
    + Object.keys(noteState.notes).filter((p) => !notes.files.has(p)).length;

  async function doRun({ uid, full = true, root = 'https://firestore.googleapis.com', project = projectId, takeover = false }) {
    if (!uid) throw new SyncError('no-user', 'Brak zalogowanego konta', 400);
    const other = !!meta.uid && meta.uid !== uid;
    if (other && !takeover) throw new SyncError('other-account', 'Dane na telefonie były połączone z innym kontem.');
    const db = rest(project, root);
    if (!await db.get('allow', uid)) throw new SyncError('not-allowed', 'To konto nie jest na liście dozwolonych.', 403);
    if (other) startFresh(uid);
    if (!meta.uid) { meta.uid = uid; saveMeta(); }
    for (const n of FILES) await syncFile(db, uid, n);
    const conflicts = await syncNotes(db, uid, full || !meta.last);
    meta.last = new Date().toISOString();
    saveMeta(); commitLocal();
    return { ok: true, last: meta.last, conflicts, pending: pendingCount() };
  }

  return {
    conflictCopy,
    info: () => ({ uid: meta.uid, last: meta.last, pending: meta.uid ? pendingCount() : 0, running: !!running }),
    /** Jedna synchronizacja naraz; kolejne wywołanie dostaje wynik trwającej, a zmiany zrobione w trakcie dobierze następna. */
    run(opts) {
      if (!running) running = doRun(opts).catch((e) => {
        if (e instanceof SyncError) throw e;
        if (e.offline) throw new SyncError('offline', 'Brak połączenia. Zmiany wyślą się później.', 503);
        if (e.http === 401) throw new SyncError('auth', 'Sesja wygasła. Zaloguj się ponownie.', 401);
        if (e.http === 403) throw new SyncError('not-allowed', 'To konto nie ma dostępu do danych.', 403);
        if (e.http === 429 || e.http >= 500) throw new SyncError('later', 'Serwer jest zajęty. Spróbuję później.', 503);
        throw new SyncError('error', `Synchronizacja nie wyszła: ${e.message}`, 500);
      }).finally(() => { running = null; });
      return running;
    },
    /** Zapomina powiązanie z kontem (dane na telefonie zostają). */
    forget() { clear(); return { ok: true }; },
  };
}
