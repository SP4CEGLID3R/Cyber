// Zapis stanu aplikacji na koncie (Firestore) — wersja web.
//   pliki JSON (plan, postępy, czas, ustawienia) → store.js (dzielone na części)
//   notatki     → users/{uid}/notes/{ścieżka zakodowana}  { path, content, mtime }
//   foldery     → users/{uid}/dirs/{ścieżka zakodowana}   { path }
// Zmiany trafiają najpierw do pamięci karty, po chwili (debounce) do lokalnej kopii Firestore,
// a ta wysyła je na serwer, gdy jest połączenie — więc aplikacja działa też offline.
// Zmiany z innej karty, urządzenia albo sprzed utraty sieci są scalane same (merge.js), bez pytania użytkownika.

import { merge3, same } from './merge.js';

export const FILES = ['plan.json', 'progress.json', 'time_log.json', 'settings.json'];
export const NOTE_MAX_CHARS = 300_000; // ≤ 3 bajty/znak → mieści się w limicie 1 MiB dokumentu
const DELAY = { file: 500, note: 800, dir: 100 };

const docId = (path) => encodeURIComponent(path); // '/' nie może być w id dokumentu

export function createSync(fs, db, uid, store, { onStatus = () => {}, onRemote = () => {} } = {}) {
  const notesCol = fs.collection(db, 'users', uid, 'notes');
  const dirsCol = fs.collection(db, 'users', uid, 'dirs');
  const pending = new Map(); // klucz → { timer, run }
  let unconfirmed = 0; // zapisy czekające na potwierdzenie serwera
  let lastError = null;
  let app = null; // { text(name), replace(name, dane), notes } — podpinane po starcie aplikacji
  const shared = new Map(); // plik → ostatnie wersje, które na pewno są na koncie: [{ id, text }]
  const mineIds = new Map(); // plik → id wersji zapisanych przez tę kartę
  const pulling = new Map(); // plik → trwające scalanie

  const remember = (name, id, text) => {
    if (!id) return;
    const list = (shared.get(name) || []).filter((x) => x.id !== id);
    shared.set(name, [...list, { id, text }].slice(-3));
  };

  function status() {
    if (lastError) onStatus({ state: 'error', message: lastError });
    else if (pending.size) onStatus({ state: 'saving' });
    else if (unconfirmed) onStatus({ state: navigator.onLine === false ? 'offline' : 'syncing' });
    else onStatus({ state: 'saved' });
  }

  function track(promise) {
    unconfirmed++;
    Promise.resolve(promise).then(() => { lastError = null; }, (e) => {
      lastError = (e && (e.code || e.message)) || 'błąd zapisu';
      console.error('Zapis na koncie nie powiódł się', e);
    }).finally(() => { unconfirmed--; status(); });
  }

  function schedule(key, delay, run) {
    const old = pending.get(key);
    if (old) clearTimeout(old.timer);
    const job = { run, timer: setTimeout(() => fire(key), delay) };
    pending.set(key, job);
    status();
  }

  function fire(key) {
    const job = pending.get(key);
    if (!job) return;
    pending.delete(key);
    clearTimeout(job.timer);
    try { track(job.run()); } catch (e) { track(Promise.reject(e)); }
    status();
  }

  /** Wysyła od razu wszystko, co czeka (zamykanie karty, wylogowanie). */
  function flush() { for (const key of [...pending.keys()]) fire(key); }

  /** Czeka, aż serwer potwierdzi wszystkie zapisy (np. przed wylogowaniem). */
  async function settle(timeoutMs = 8000) {
    flush();
    const t0 = Date.now();
    while (unconfirmed && Date.now() - t0 < timeoutMs) await new Promise((r) => setTimeout(r, 100));
    return unconfirmed === 0;
  }

  async function load() {
    const [texts, notesSnap, dirsSnap] = await Promise.all([
      Promise.all(FILES.map((n) => store.readText(n))),
      fs.getDocs(notesCol),
      fs.getDocs(dirsCol),
    ]);
    const files = {};
    FILES.forEach((n, i) => {
      if (texts[i] === null) return;
      files[n] = JSON.parse(texts[i]);
      remember(n, store.known(n).id, texts[i]);
    });
    const notes = notesSnap.docs.map((d) => d.data()).filter((d) => typeof d.path === 'string' && typeof d.content === 'string');
    const dirs = dirsSnap.docs.map((d) => d.data().path).filter((p) => typeof p === 'string');
    return { files, notes, dirs };
  }

  // Backend → zapis pliku JSON (tekst z chwili zmiany).
  const persistFile = (name, text) => schedule(`file:${name}`, DELAY.file, () => writeFile(name, text));

  async function writeFile(name, text) {
    const { ver, done } = store.writeTextLocal(name, text);
    if (ver) mineIds.set(name, (mineIds.get(name) || new Set()).add(ver.id));
    try {
      await done;
      if (ver) remember(name, ver.id, text);
    } catch (e) {
      // Odrzucony, bo na koncie jest już nowsza wersja → scal i zapisz jeszcze raz. Inny błąd zostaje błędem.
      if (!e || e.code !== 'permission-denied' || !(await pull(name))) throw e;
    }
  }

  /** Pobiera wersję z konta i scala ją ze stanem tej karty. Zwraca true, gdy była to cudza, nowsza wersja. */
  function pull(name) {
    const run = async () => {
      const r = await store.peek(name);
      if (!r || !app) return false;
      if (r.ver.id === (store.known(name) || {}).id) return false;
      // nasza własna wersja (potwierdzona wcześniejsza albo czekająca) — nic nowego
      if ((mineIds.get(name) || new Set()).has(r.ver.id)) return false;
      const anc = [...(shared.get(name) || [])].reverse().find((x) => r.ver.chain.includes(x.id) || x.id === r.ver.id);
      if (anc && anc.id === r.ver.id) { store.adopt(name, r.ver); return false; }
      const theirs = JSON.parse(r.text);
      const merged = merge3(anc && JSON.parse(anc.text), JSON.parse(app.text(name)), theirs);
      store.adopt(name, r.ver);
      remember(name, r.ver.id, r.text);
      const waiting = pending.get(`file:${name}`); // zapis starej wersji już niepotrzebny: jest w scalonej
      if (waiting) { clearTimeout(waiting.timer); pending.delete(`file:${name}`); }
      app.replace(name, merged);
      if (!same(merged, theirs)) persistFile(name, app.text(name));
      onRemote(name);
      return true;
    };
    const p = (pulling.get(name) || Promise.resolve()).then(run, run);
    pulling.set(name, p.catch(() => {}));
    return p;
  }

  // NotesFS → notatki i foldery. Ten sam klucz dla zapisu i usunięcia: wygrywa ostatnia operacja.
  const notesSink = {
    write: (path, content, mtime) => schedule(`note:${path}`, DELAY.note,
      () => fs.setDoc(fs.doc(notesCol, docId(path)), { path, content, mtime })),
    remove: (path) => schedule(`note:${path}`, 0, () => fs.deleteDoc(fs.doc(notesCol, docId(path)))),
    dir: (path, exists) => schedule(`dir:${path}`, DELAY.dir,
      () => (exists ? fs.setDoc(fs.doc(dirsCol, docId(path)), { path }) : fs.deleteDoc(fs.doc(dirsCol, docId(path))))),
  };

  // Zmiany z innych kart i urządzeń: pliki scalamy, notatki podmieniamy (chyba że tu czeka własna zmiana).
  function watch(hooks) {
    app = hooks;
    const opts = { includeMetadataChanges: true }; // potwierdzenie zapisu z innej karty to tylko zmiana metadanych
    const offFiles = fs.onSnapshot(fs.collection(db, 'users', uid, 'files'), opts, (snap) => {
      for (const ch of snap.docChanges(opts)) {
        const name = ch.doc.id;
        if (ch.type === 'removed' || ch.doc.metadata.hasPendingWrites || !FILES.includes(name)) continue;
        if ((ch.doc.data().id || '') === (store.known(name) || {}).id) continue;
        pull(name).then(status, (e) => console.warn(`Nie udało się pobrać zmian: ${name}`, e));
      }
    }, () => {});
    const offNotes = fs.onSnapshot(notesCol, opts, (snap) => {
      let changed = false;
      for (const ch of snap.docChanges(opts)) {
        const d = ch.doc.data();
        if (ch.doc.metadata.hasPendingWrites || typeof d.path !== 'string' || pending.has(`note:${d.path}`)) continue;
        if (app.notes.applyRemote(d.path, ch.type === 'removed' ? null : d.content, d.mtime)) changed = true;
      }
      if (changed) onRemote('notes');
    }, () => {});
    return () => { offFiles(); offNotes(); };
  }

  return { load, persistFile, notesSink, flush, settle, watch, status, get busy() { return pending.size + unconfirmed; } };
}
