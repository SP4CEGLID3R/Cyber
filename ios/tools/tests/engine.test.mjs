// Silnik w kontekście bez globali przeglądarki: node --test ios/tools/tests/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { engine } from './host.mjs';
import { fakeFirestore } from './firestore-fake.mjs';

const T0 = Date.parse('2026-12-15T18:00:00+01:00');

test('kontekst nie ma globali przeglądarki, a silnik i tak działa', async () => {
  const e = await engine();
  const d = await e.get('/api/today');
  assert.equal(d.today.day.id, 't0-d1');
  assert.equal(d.home.main.kind === 'lesson' || typeof d.home.main.kind === 'string', true);
  assert.equal((await e.get('/api/course')).stages.length, 7);
  assert.equal((await e.raw('GET', '/api/day/nie-ma')).status, 404);
});

test('stan przeżywa ponowne uruchomienie (dysk → nowy silnik)', async () => {
  const a = await engine();
  const day = (await a.get('/api/today')).today.day;
  await a.post(`/api/steps/${day.steps[0].id}`, { done: true });
  await a.put('/api/lesson-note/t0-d1', { body: 'Zażółć gęślą jaźń 🦊', path: null });
  const xp = (await a.get('/api/summary')).xp;
  const b = await engine({ disk: a.disk });
  assert.equal((await b.get('/api/summary')).xp, xp);
  assert.equal((await b.get('/api/lesson-note/t0-d1')).body.trim(), 'Zażółć gęślą jaźń 🦊');
});

test('błąd dysku: ekran dostaje błąd, a zmiana zapisuje się przy następnej okazji', async () => {
  const e = await engine();
  const day = (await e.get('/api/today')).today.day;
  e.host.failDisk = 'brak miejsca';
  assert.equal((await e.raw('POST', `/api/steps/${day.steps[0].id}`, { done: true })).status, 507);
  e.host.failDisk = '';
  await e.get('/api/summary');
  assert.ok(day.steps[0].id in JSON.parse(e.disk.files['progress.json']).steps_done);
});

test('lekcja: segmenty, słowniczek i objaśnienia komend', async () => {
  const e = await engine();
  const l = await e.get('/x/lesson?day=t1-pon');
  assert.ok(l.segs.length >= l.day.steps.length);
  assert.ok(l.segs.some((s) => s.cmd && s.cmd.rows.length));
  assert.ok(l.segs.some((s) => s.gloss.length && s.gloss[0].word));
  assert.ok((await e.get('/x/glossary?q=ssh')).items.length);
  assert.ok((await e.get('/x/cheatsheet?week=t1')).days.length);
  assert.deepEqual(await e.post('/x/check', { kind: 'cmd', answer: 'ls -la', accept: [], given: '$ ls  -la' }), { ok: true });
});

test('sen: wieczorem ocena, rano te same pytania', async () => {
  let now = T0;
  const e = await engine({ now: () => now });
  const l = await e.get('/x/lesson?day=t1-pon');
  const qs = l.questions.filter((q) => q.kind === 'closed' || q.kind === 'open').slice(0, 3);
  for (const q of qs) await e.post('/api/answers', { day_id: 't1-pon', qid: q.id, grade: 'partial', text: '', ctx: 'utrwalenie' });
  now += 4 * 3600e3;
  const ev = await e.get('/api/sleep/evening');
  assert.ok(ev.items.length);
  for (const q of ev.items) await e.post('/api/sleep/evening', { qid: q.id, day_id: q.day_id, ok: true });
  await e.post('/api/sleep/evening', { done: true, todo: 'kupić mleko' });
  now += 10 * 3600e3;
  const am = await e.get('/api/sleep/morning');
  assert.equal(am.items.length, ev.items.length);
  assert.equal(am.todo, 'kupić mleko');
});

test('kopia: eksport konta → odczyt tych samych danych i notatek', async () => {
  const e = await engine();
  await e.post('/api/notes/new', { title: 'Próba', template: 'pusta' });
  const { entries } = await e.get('/x/export/account');
  const zip = entries.map((x) => ({ name: x.name, dir: x.name.endsWith('/'), data: x.text ?? '' }));
  assert.ok(entries.some((x) => x.name === 'data/plan.json'));
  const b = await engine();
  const got = await b.post('/x/collect-backup', { files: [{ name: 'kopia.zip', entries: zip }] });
  assert.deepEqual(Object.keys(got.data).sort(), ['plan.json', 'progress.json', 'settings.json', 'time_log.json']);
  assert.equal(got.notes.files.length, 1);
  await b.post('/api/account/restore', { files: got.data });
  assert.equal((await b.post('/api/notes/import', got.notes)).added.length, 1);
});

// ------------------------------------------------------------ synchronizacja
const sync = (e, o = {}) => e.post('/x/sync', { uid: 'alice', full: true, ...o });

test('sync: dwa telefony widzą swoje zmiany, nic nie ginie', async () => {
  const fs = fakeFirestore();
  const a = await engine({ net: fs.net }), b = await engine({ net: fs.net });
  await a.post('/api/days/t0-d1', { done: true });
  await a.put('/api/lesson-note/t0-d1', { body: 'z A', path: null });
  await b.post('/api/time', { minutes: 25, topic: 'nmap' });
  await b.put('/api/settings', { daily_goal_minutes: 45 });
  await sync(a); await sync(b); await sync(a);
  for (const e of [a, b]) {
    const p = JSON.parse(e.disk.files['progress.json']);
    assert.ok('t0-d1' in p.days_done);
    assert.equal(JSON.parse(e.disk.files['time_log.json']).entries.length, 1);
    assert.equal(JSON.parse(e.disk.files['settings.json']).daily_goal_minutes, 45);
    assert.equal((await e.get('/api/lesson-note/t0-d1')).body.trim(), 'z A');
  }
  const c = fs.commits;
  await sync(a); await sync(b);
  assert.equal(fs.commits, c, 'bez zmian nic nie jest wysyłane');
});

test('sync: praca offline i restart → zmiany wysyłają się później', async () => {
  const fs = fakeFirestore();
  const a = await engine({ net: fs.net });
  await sync(a);
  a.host.online = false;
  await a.post('/api/days/t0-d1', { done: true });
  const r = await a.raw('POST', '/x/sync', { uid: 'alice' });
  assert.equal(r.status, 503); assert.equal(r.data.code, 'offline');
  const a2 = await engine({ disk: a.disk, net: fs.net });
  assert.ok((await a2.get('/x/sync')).pending >= 1);
  await sync(a2);
  assert.ok('t0-d1' in fs.file('alice', 'progress.json').days_done);
});

test('sync: zapis z innego urządzenia w trakcie wysyłania jest scalany', async () => {
  const fs = fakeFirestore();
  const a = await engine({ net: fs.net }), b = await engine({ net: fs.net });
  await sync(a); await sync(b);
  await a.post('/api/days/t0-d1', { done: true });
  await b.post('/api/time', { minutes: 30, topic: 'x' });
  await b.post('/api/days/t1-pon', { done: true });
  fs.before = () => sync(b);
  await sync(a);
  assert.deepEqual(Object.keys(fs.file('alice', 'progress.json').days_done).sort(), ['t0-d1', 't1-pon']);
});

test('sync: ta sama notatka zmieniona w dwóch miejscach → nowsza + kopia konfliktu', async () => {
  const fs = fakeFirestore();
  let now = T0;
  const a = await engine({ net: fs.net, now: () => now }), b = await engine({ net: fs.net, now: () => now });
  await a.put('/api/notes/file', { path: 'x.md', content: 'start' });
  await sync(a); await sync(b);
  now += 1000; await a.put('/api/notes/file', { path: 'x.md', content: 'wersja A' });
  now += 1000; await b.put('/api/notes/file', { path: 'x.md', content: 'wersja B' });
  await sync(a); await sync(b); await sync(a);
  assert.equal(fs.note('alice', 'x.md'), 'wersja B');
  assert.equal(fs.note('alice', 'x (konflikt).md').trim(), 'wersja A');
  assert.equal(a.disk.notes.get('x.md').content, 'wersja B');
  assert.equal([...a.disk.notes.keys()].length, 2);
});

test('sync: usunięcie notatki się przenosi, a usunięcie kontra zmiana zostawia zmianę', async () => {
  const fs = fakeFirestore();
  const a = await engine({ net: fs.net }), b = await engine({ net: fs.net });
  await a.put('/api/notes/file', { path: 'k/a.md', content: 'a' });
  await a.put('/api/notes/file', { path: 'k/b.md', content: 'b' });
  await sync(a); await sync(b);
  await a.post('/api/notes/delete', { path: 'k/a.md' });
  await a.post('/api/notes/delete', { path: 'k/b.md' });
  await b.put('/api/notes/file', { path: 'k/b.md', content: 'b zmienione' });
  await sync(b); await sync(a); await sync(b);
  assert.equal(fs.note('alice', 'k/a.md'), null);
  assert.equal(fs.note('alice', 'k/b.md'), 'b zmienione');
  assert.ok(!b.disk.notes.has('k/a.md'));
});

test('sync: konto spoza listy, inne konto i plan usunięty na koncie', async () => {
  const fs = fakeFirestore({ allow: ['alice', 'bob'] });
  const a = await engine({ net: fs.net });
  assert.equal((await a.raw('POST', '/x/sync', { uid: 'obcy' })).data.code, 'not-allowed');
  const plan = (await a.get('/api/plan')).plan;
  plan.stages[1].weeks.splice(0, 1);
  await a.put('/api/plan', { plan });
  await sync(a);
  const b = await engine({ net: fs.net });
  await b.post('/api/days/t0-d1', { done: true });
  await sync(b);
  assert.equal(JSON.parse(b.disk.files['plan.json']).stages[1].weeks.length, plan.stages[1].weeks.length, 'usunięty tydzień nie wraca');
  assert.equal((await b.raw('POST', '/x/sync', { uid: 'bob' })).data.code, 'other-account');
  await b.put('/api/notes/file', { path: 'A.md', content: 'prywatne' });
  await b.post('/x/sync', { uid: 'bob', full: true, takeover: true });
  assert.equal(fs.note('bob', 'A.md'), null, 'notatka poprzedniego konta nie idzie na nowe');
  assert.deepEqual(JSON.parse(b.disk.files['progress.json']).days_done, {});
  assert.equal(b.disk.notes.size, 0);
});

test('notatnik lekcji: odpowiedź dopisana przez pytanie otwarte i zmiana z innego miejsca nie giną', async () => {
  const e = await engine();
  await e.post('/x/lesson-note-save', { day: 't0-d1', body: 'moje', base: '', path: null });
  await e.put('/api/lesson-note/t0-d1', { body: 'moje\n\nODP', path: null });
  const a = await e.post('/x/lesson-note-save', { day: 't0-d1', body: 'moje, dalej', base: 'moje', path: null });
  assert.equal(a.body, 'moje, dalej\n\nODP');
  assert.equal(a.copy, null);
  await e.put('/api/lesson-note/t0-d1', { body: 'ktoś zmienił początek', path: null });
  const b = await e.post('/x/lesson-note-save', { day: 't0-d1', body: 'moja wersja', base: a.body, path: null });
  assert.match(b.copy, /konflikt/);
  assert.ok((await e.get(`/api/notes/file?path=${encodeURIComponent(b.copy)}`)).content.includes('ktoś zmienił początek'));
  assert.equal((await e.get('/api/lesson-note/t0-d1')).body.trim(), 'moja wersja');
});

test('edytor planu: stary szkic nakłada tylko swoje zmiany', async () => {
  const e = await engine();
  const base = (await e.get('/api/plan')).plan;
  const other = structuredClone(base); other.stages[0].weeks[0].title = 'Zmiana z konta';
  await e.put('/api/plan', { plan: other });
  const mine = structuredClone(base); mine.stages[1].title = 'Moja zmiana';
  const r = await e.post('/x/plan-save', { plan: mine, base });
  const now = (await e.get('/api/plan')).plan;
  assert.equal(now.stages[0].weeks[0].title, 'Zmiana z konta');
  assert.equal(now.stages[1].title, 'Moja zmiana');
  assert.deepEqual(r.plan, now);
  assert.equal((await e.post('/x/plan-save', { plan: now, base: now })).plan, null);
});
