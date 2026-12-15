// Testy reguł Firestore (emulator): npm run test:rules
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, getDocs, collection, deleteDoc } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cq',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'allow/alice'), { note: 'właściciel' });
    await setDoc(doc(db, 'users/alice/files/plan.json'), { parts: 1, size: 2 });
    await setDoc(doc(db, 'users/bob/files/plan.json'), { parts: 1, size: 2 });
  });
});

const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

test('bez logowania: brak dostępu do danych i listy', async () => {
  await assertFails(getDoc(doc(db(null), 'users/alice/files/plan.json')));
  await assertFails(setDoc(doc(db(null), 'users/alice/files/x'), { a: 1 }));
  await assertFails(getDoc(doc(db(null), 'allow/alice')));
});

test('dozwolone konto czyta i zapisuje własne dane (też zagnieżdżone)', async () => {
  const d = db('alice');
  await assertSucceeds(getDoc(doc(d, 'users/alice/files/plan.json')));
  await assertSucceeds(setDoc(doc(d, 'users/alice/files/plan.json/parts/0'), { d: '{}' }));
  await assertSucceeds(getDocs(collection(d, 'users/alice/files')));
  await assertSucceeds(deleteDoc(doc(d, 'users/alice/files/plan.json/parts/0')));
});

test('dozwolone konto nie widzi cudzych danych', async () => {
  await assertFails(getDoc(doc(db('alice'), 'users/bob/files/plan.json')));
  await assertFails(setDoc(doc(db('alice'), 'users/bob/files/x'), { a: 1 }));
  await assertFails(getDocs(collection(db('alice'), 'users/bob/files')));
});

test('zalogowane konto spoza listy nie ma dostępu nawet do swoich danych', async () => {
  await assertFails(getDoc(doc(db('bob'), 'users/bob/files/plan.json')));
  await assertFails(setDoc(doc(db('bob'), 'users/bob/files/x'), { a: 1 }));
});

test('lista dozwolonych: tylko odczyt własnego wpisu, bez zapisu i listowania', async () => {
  await assertSucceeds(getDoc(doc(db('alice'), 'allow/alice')));
  await assertSucceeds(getDoc(doc(db('bob'), 'allow/bob')));   // sprawdzenie „czy jestem na liście” (nie ma — pusty wynik)
  await assertFails(getDoc(doc(db('bob'), 'allow/alice')));
  await assertFails(setDoc(doc(db('bob'), 'allow/bob'), { me: 1 }));
  await assertFails(setDoc(doc(db('alice'), 'allow/alice'), { me: 2 }));
  await assertFails(getDocs(collection(db('alice'), 'allow')));
});

test('inne kolekcje są zamknięte', async () => {
  await assertFails(getDoc(doc(db('alice'), 'public/x')));
  await assertFails(setDoc(doc(db('alice'), 'users2/alice'), { a: 1 }));
});
