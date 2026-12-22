// Pliki JSON w Firestore, dzielone na części (limit dokumentu to 1 MiB):
//   users/{uid}/files/{name}            → { parts, size, rev, id, base, chain, updated }
//   users/{uid}/files/{name}/parts/{i}  → { d: fragment tekstu, rev, id }
// Manifest i części zapisywane są jedną operacją (batch), więc plik zmienia się atomowo.
// `id` to losowy identyfikator wersji, `base` — wersja, na której zapis się opiera. Reguły Firestore odrzucają
// zapis z nieaktualną bazą, więc stara karta ani praca offline nie nadpisze nowszych danych (scala je sync.js).
// Funkcje Firestore są wstrzykiwane (fs), żeby ten sam kod działał w przeglądarce i w testach Node.

export const PART_CHARS = 300_000; // ≤ 3 bajty/znak w UTF-8 → < 1 MiB na część
const CHAIN = 40; // tyle ostatnich wersji pamięta manifest (szukanie wspólnej wersji przy scalaniu)

const newId = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');
const EMPTY = { rev: 0, parts: 0, id: '', chain: [] };

export function createStore(fs, db, uid) {
  const fileRef = (name) => fs.doc(db, 'users', uid, 'files', name);
  const partRef = (name, i) => fs.doc(db, 'users', uid, 'files', name, 'parts', String(i));
  const known = new Map(); // ostatnio znana wersja pliku w tej karcie: { rev, parts, id, chain }

  const fromManifest = (m) => ({ rev: m.rev || 0, parts: m.parts || 0, id: m.id || '', chain: m.chain || [] });

  /** Spójny odczyt pliku bez zmiany stanu karty: { text, ver } albo null, gdy pliku nie ma. */
  async function peek(name) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const man = await fs.getDoc(fileRef(name));
      if (!man.exists()) return null;
      const ver = fromManifest(man.data());
      const snaps = await Promise.all(Array.from({ length: ver.parts }, (_, i) => fs.getDoc(partRef(name, i))));
      // części z innej wersji = ktoś zapisał w międzyczasie → czytamy jeszcze raz
      if (snaps.every((s) => s.exists() && s.data().rev === ver.rev && (s.data().id || '') === ver.id)) {
        return { text: snaps.map((s) => s.data().d).join(''), ver };
      }
    }
    throw new Error(`Nie udało się spójnie odczytać pliku ${name}`);
  }

  /** Od teraz zapisy tej karty opierają się na wersji `ver`. */
  const adopt = (name, ver) => known.set(name, ver);

  async function readText(name) {
    const r = await peek(name);
    adopt(name, r ? r.ver : { ...EMPTY });
    return r ? r.text : null;
  }

  function prepare(name, text, old) {
    const chunks = [];
    for (let i = 0; i < text.length; i += PART_CHARS) chunks.push(text.slice(i, i + PART_CHARS));
    if (!chunks.length) chunks.push('');
    const id = newId();
    const ver = { rev: old.rev + 1, parts: chunks.length, id, chain: [...old.chain, id].slice(-CHAIN) };
    const batch = fs.writeBatch(db);
    chunks.forEach((d, i) => batch.set(partRef(name, i), { d, rev: ver.rev, id }));
    for (let i = chunks.length; i < old.parts; i++) batch.delete(partRef(name, i));
    batch.set(fileRef(name), { ...ver, base: old.id, size: text.length, updated: Date.now() });
    adopt(name, ver);
    return { ver, batch };
  }

  async function writeText(name, text) {
    const man = await fs.getDoc(fileRef(name));
    const { ver, batch } = prepare(name, text, man.exists() ? fromManifest(man.data()) : EMPTY);
    await batch.commit();
    return ver.rev;
  }

  // Zapis bez czekania na serwer (działa też offline), oparty na wersji znanej tej karcie.
  // Zmiana trafia od razu do lokalnej kopii Firestore; `done` to potwierdzenie (albo odrzucenie) przez serwer.
  function writeTextLocal(name, text) {
    if (!known.has(name)) return { ver: null, done: writeText(name, text) };
    const { ver, batch } = prepare(name, text, known.get(name));
    return { ver, done: batch.commit() };
  }

  return {
    peek,
    adopt,
    readText,
    writeText,
    writeTextLocal,
    known: (name) => known.get(name),
    async read(name) { const t = await readText(name); return t === null ? null : JSON.parse(t); },
    async write(name, data) { return writeText(name, JSON.stringify(data)); },
    async remove(name) {
      const man = await fs.getDoc(fileRef(name));
      if (!man.exists()) return;
      const batch = fs.writeBatch(db);
      for (let i = 0; i < man.data().parts; i++) batch.delete(partRef(name, i));
      batch.delete(fileRef(name));
      await batch.commit();
      known.delete(name);
    },
    async list() {
      const snap = await fs.getDocs(fs.collection(db, 'users', uid, 'files'));
      return snap.docs.map((d) => ({ name: d.id, ...d.data() }));
    },
  };
}
