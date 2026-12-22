// Testy zapisu plików w częściach (store.js) na emulatorze Firestore, z prawdziwymi regułami.
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import { PART_CHARS, createStore } from '../web-src/static/web/store.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cq-store',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
  await env.withSecurityRulesDisabled((ctx) => fs.setDoc(fs.doc(ctx.firestore(), 'allow/alice'), { kto: 'test' }));
});
after(() => env.cleanup());

const store = () => createStore(fs, env.authenticatedContext('alice').firestore(), 'alice');

test('mały plik: zapis i odczyt', async () => {
  const s = store();
  assert.equal(await s.read('brak.json'), null);
  await s.write('settings.json', { a: 1, txt: 'zażółć gęślą jaźń' });
  assert.deepEqual(await s.read('settings.json'), { a: 1, txt: 'zażółć gęślą jaźń' });
});

test('duży plik (plan ~900 KB, polskie znaki) dzieli się na części i wraca bez zmian', async () => {
  const s = store();
  const plan = JSON.parse(readFileSync(new URL('../web/data/plan-default.json', import.meta.url), 'utf8'));
  plan.extra = 'ąęłńóśźż'.repeat(60_000);
  await s.write('plan.json', plan);
  const files = await s.list();
  const man = files.find((f) => f.name === 'plan.json');
  assert.ok(man.parts >= 3, `części: ${man.parts}`);
  assert.equal(man.parts, Math.ceil(JSON.stringify(plan).length / PART_CHARS));
  assert.deepEqual(await s.read('plan.json'), plan);
  // nowy, mniejszy zapis usuwa zbędne części
  await s.write('plan.json', { small: true });
  assert.deepEqual(await s.read('plan.json'), { small: true });
  const left = await fs.getDocs(fs.collection(env.authenticatedContext('alice').firestore(), 'users/alice/files/plan.json/parts'));
  assert.equal(left.size, 1);
});

test('wersja (rev) rośnie, usuwanie pliku', async () => {
  const s = store();
  const r1 = await s.write('x.json', [1]);
  const r2 = await s.write('x.json', [2]);
  assert.equal(r2, r1 + 1);
  await s.remove('x.json');
  assert.equal(await s.read('x.json'), null);
});

test('części z innej wersji nie są sklejane (odczyt spójny albo błąd)', async () => {
  const s = store();
  await s.write('y.json', { v: 'a'.repeat(PART_CHARS + 10) });
  await env.withSecurityRulesDisabled((ctx) => fs.setDoc(fs.doc(ctx.firestore(), 'users/alice/files/y.json/parts/1'), { d: 'zz', rev: 999 }));
  await assert.rejects(s.read('y.json'), /spójnie/);
});

test('nieaktualna karta nie nadpisze nowszych danych (reguła `base`)', async () => {
  const a = store(), b = store();
  await a.write('progress.json', { v: 0 });
  await a.readText('progress.json'); await b.readText('progress.json');
  await a.writeTextLocal('progress.json', '{"v":"a"}').done;
  await assert.rejects(b.writeTextLocal('progress.json', '{"v":"b"}').done, (e) => e.code === 'permission-denied');
  assert.deepEqual(await store().read('progress.json'), { v: 'a' });
  // po przyjęciu bieżącej wersji zapis znów przechodzi
  b.adopt('progress.json', (await b.peek('progress.json')).ver);
  await b.writeTextLocal('progress.json', '{"v":"ab"}').done;
  assert.deepEqual(await store().read('progress.json'), { v: 'ab' });
});

test('plik zapisany starszą wersją aplikacji (bez id) da się czytać i zapisać', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await fs.setDoc(fs.doc(ctx.firestore(), 'users/alice/files/old.json/parts/0'), { d: '{"old":1}', rev: 7 });
    await fs.setDoc(fs.doc(ctx.firestore(), 'users/alice/files/old.json'), { parts: 1, size: 9, rev: 7, updated: 1 });
  });
  const s = store();
  assert.deepEqual(await s.read('old.json'), { old: 1 });
  await s.writeTextLocal('old.json', '{"old":2}').done;
  assert.deepEqual(await store().read('old.json'), { old: 2 });
  assert.equal(s.known('old.json').rev, 8);
});
