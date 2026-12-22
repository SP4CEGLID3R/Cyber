// Scalanie zmian z dwóch kart / urządzeń (merge.js): npm run test:zip
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merge3, same } from '../web-src/static/web/merge.js';

test('kroki odhaczone w dwóch kartach zostają oba', () => {
  const base = { steps_done: { a: 't0' } };
  const m = merge3(base, { steps_done: { a: 't0', b: 't1' } }, { steps_done: { a: 't0', c: 't2' } });
  assert.deepEqual(m, { steps_done: { a: 't0', c: 't2', b: 't1' } });
});

test('odznaczenie kroku działa, gdy znamy wersję bazową, a bez niej nic nie ginie', () => {
  const base = { s: { a: 1, b: 1 } };
  assert.deepEqual(merge3(base, { s: { b: 1 } }, { s: { a: 1, b: 1, c: 1 } }), { s: { b: 1, c: 1 } });
  assert.deepEqual(merge3(undefined, { s: { b: 1 } }, { s: { a: 1, c: 1 } }), { s: { a: 1, c: 1, b: 1 } });
});

test('dzienniki (odpowiedzi, powtórki) łączą się chronologicznie, bez duplikatów', () => {
  const x = { ts: '2026-12-01T10:00:00+01:00', q: 1 }, y = { ts: '2026-12-01T11:00:00+01:00', q: 2 }, z = { ts: '2026-12-01T10:30:00+01:00', q: 3 };
  assert.deepEqual(merge3([x], [x, z], [x, y]), [x, z, y]);
  assert.deepEqual(merge3(undefined, [x, z], [x, y]), [x, z, y]);
});

test('karta powtórki: wygrywa nowsza ocena, pola się nie mieszają', () => {
  const old = { s: 1, d: 5, last: '2026-12-01T10:00:00', due: 'x' };
  const a = { s: 3, d: 4, last: '2026-12-02T10:00:00', due: 'a' }, b = { s: 9, d: 2, last: '2026-12-03T10:00:00', due: 'b' };
  assert.deepEqual(merge3({ q: old }, { q: a }, { q: b }), { q: b });
  assert.deepEqual(merge3({ q: old }, { q: b }, { q: a }), { q: b });
});

test('listy z id (plan, wpisy czasu): zmiany pól i nowe pozycje po obu stronach', () => {
  const base = [{ id: 1, t: 'a', n: '' }, { id: 2, t: 'b', n: '' }];
  const mine = [{ id: 1, t: 'A', n: '' }, { id: 2, t: 'b', n: '' }, { id: 4, t: 'd' }];
  const theirs = [{ id: 1, t: 'a', n: 'x' }, { id: 3, t: 'c' }];
  assert.deepEqual(merge3(base, mine, theirs), [{ id: 1, t: 'A', n: 'x' }, { id: 3, t: 'c' }, { id: 4, t: 'd' }]);
});

test('timer: uruchomiony tutaj zostaje, zatrzymany gdzie indziej znika', () => {
  const run = { id: 'x', start: 's' };
  assert.deepEqual(merge3({ active: null }, { active: run }, { active: null }), { active: run });
  assert.deepEqual(merge3({ active: run }, { active: run }, { active: null }), { active: null });
});

test('wynik jest zbieżny: druga karta po scaleniu nie zapisuje już nic nowego', () => {
  const base = { a: { x: 1 }, l: [1] }, A = { a: { x: 1, m: 1 }, l: [1, 2] }, B = { a: { x: 1, n: 1 }, l: [1, 3] };
  const inA = merge3(base, A, B); // karta A widzi zapis B i zapisuje wynik
  const inB = merge3(B, B, inA); // karta B widzi wynik A
  assert.ok(same(inA, inB));
});
