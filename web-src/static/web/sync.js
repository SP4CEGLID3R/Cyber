// Zapis stanu aplikacji na koncie (Firestore) — wersja web.
//   pliki JSON (plan, postępy, czas, ustawienia) → store.js (dzielone na części)
//   notatki     → users/{uid}/notes/{ścieżka zakodowana}  { path, content, mtime }
//   foldery     → users/{uid}/dirs/{ścieżka zakodowana}   { path }
// Zmiany trafiają najpierw do pamięci karty, po chwili (debounce) do lokalnej kopii Firestore,
// a ta wysyła je na serwer, gdy jest połączenie — więc aplikacja działa też offline.

export const FILES = ['plan.json', 'progress.json', 'time_log.json', 'settings.json'];
export const NOTE_MAX_CHARS = 300_000; // ≤ 3 bajty/znak → mieści się w limicie 1 MiB dokumentu
const DELAY = { file: 500, note: 800, dir: 100 };

const docId = (path) => encodeURIComponent(path); // '/' nie może być w id dokumentu

export function createSync(fs, db, uid, store, { onStatus = () => {}, onExternalChange = () => {} } = {}) {
  const notesCol = fs.collection(db, 'users', uid, 'notes');
  const dirsCol = fs.collection(db, 'users', uid, 'dirs');
  const pending = new Map(); // klucz → { timer, run }
  let unconfirmed = 0; // zapisy czekające na potwierdzenie serwera
  let lastError = null;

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
    FILES.forEach((n, i) => { if (texts[i] !== null) files[n] = JSON.parse(texts[i]); });
    const notes = notesSnap.docs.map((d) => d.data()).filter((d) => typeof d.path === 'string' && typeof d.content === 'string');
    const dirs = dirsSnap.docs.map((d) => d.data().path).filter((p) => typeof p === 'string');
    return { files, notes, dirs };
  }

  // Backend → zapis pliku JSON (tekst z chwili zmiany).
  const persistFile = (name, text) => schedule(`file:${name}`, DELAY.file, () => store.writeTextLocal(name, text));

  // NotesFS → notatki i foldery. Ten sam klucz dla zapisu i usunięcia: wygrywa ostatnia operacja.
  const notesSink = {
    write: (path, content, mtime) => schedule(`note:${path}`, DELAY.note,
      () => fs.setDoc(fs.doc(notesCol, docId(path)), { path, content, mtime })),
    remove: (path) => schedule(`note:${path}`, 0, () => fs.deleteDoc(fs.doc(notesCol, docId(path)))),
    dir: (path, exists) => schedule(`dir:${path}`, DELAY.dir,
      () => (exists ? fs.setDoc(fs.doc(dirsCol, docId(path)), { path }) : fs.deleteDoc(fs.doc(dirsCol, docId(path))))),
  };

  // Inna karta lub urządzenie zapisało nowszą wersję pliku → ta karta ma nieaktualny stan.
  function watch() {
    return fs.onSnapshot(fs.collection(db, 'users', uid, 'files'), (snap) => {
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) continue;
        const known = store.knownRev(ch.doc.id);
        const rev = ch.doc.data().rev;
        if (known !== undefined && rev > known) onExternalChange(ch.doc.id);
      }
    }, () => {});
  }

  return { load, persistFile, notesSink, flush, settle, watch, status, get busy() { return pending.size + unconfirmed; } };
}
