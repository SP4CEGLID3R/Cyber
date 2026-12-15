// Pliki JSON w Firestore, dzielone na części (limit dokumentu to 1 MiB):
//   users/{uid}/files/{name}            → { parts, size, rev, updated }
//   users/{uid}/files/{name}/parts/{i}  → { d: fragment tekstu, rev }
// Manifest i części zapisywane są jedną operacją (batch), więc plik zmienia się atomowo.
// Funkcje Firestore są wstrzykiwane (fs), żeby ten sam kod działał w przeglądarce i w testach Node.

export const PART_CHARS = 300_000; // ≤ 3 bajty/znak w UTF-8 → < 1 MiB na część

export function createStore(fs, db, uid) {
  const fileRef = (name) => fs.doc(db, 'users', uid, 'files', name);
  const partRef = (name, i) => fs.doc(db, 'users', uid, 'files', name, 'parts', String(i));
  const revs = new Map(); // ostatnio znana wersja pliku (rev) w tej karcie

  async function readText(name) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const man = await fs.getDoc(fileRef(name));
      if (!man.exists()) { revs.set(name, 0); return null; }
      const { parts, rev } = man.data();
      const snaps = await Promise.all(Array.from({ length: parts }, (_, i) => fs.getDoc(partRef(name, i))));
      // części z innej wersji = ktoś zapisał w międzyczasie → czytamy jeszcze raz
      if (snaps.every((s) => s.exists() && s.data().rev === rev)) {
        revs.set(name, rev);
        return snaps.map((s) => s.data().d).join('');
      }
    }
    throw new Error(`Nie udało się spójnie odczytać pliku ${name}`);
  }

  async function writeText(name, text) {
    let old = revs.get(name);
    let oldParts = 0;
    const man = await fs.getDoc(fileRef(name));
    if (man.exists()) { old = man.data().rev; oldParts = man.data().parts; } else old = 0;
    const rev = (old || 0) + 1;
    const chunks = [];
    for (let i = 0; i < text.length; i += PART_CHARS) chunks.push(text.slice(i, i + PART_CHARS));
    if (!chunks.length) chunks.push('');
    const batch = fs.writeBatch(db);
    chunks.forEach((d, i) => batch.set(partRef(name, i), { d, rev }));
    for (let i = chunks.length; i < oldParts; i++) batch.delete(partRef(name, i));
    batch.set(fileRef(name), { parts: chunks.length, size: text.length, rev, updated: Date.now() });
    await batch.commit();
    revs.set(name, rev);
    return rev;
  }

  return {
    readText,
    writeText,
    async read(name) { const t = await readText(name); return t === null ? null : JSON.parse(t); },
    async write(name, data) { return writeText(name, JSON.stringify(data)); },
    async remove(name) {
      const man = await fs.getDoc(fileRef(name));
      if (!man.exists()) return;
      const batch = fs.writeBatch(db);
      for (let i = 0; i < man.data().parts; i++) batch.delete(partRef(name, i));
      batch.delete(fileRef(name));
      await batch.commit();
      revs.delete(name);
    },
    async list() {
      const snap = await fs.getDocs(fs.collection(db, 'users', uid, 'files'));
      return snap.docs.map((d) => ({ name: d.id, ...d.data() }));
    },
  };
}
