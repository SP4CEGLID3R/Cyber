// Telefon (silnik aplikacji) i prawdziwy klient web na emulatorze Firestore z prawdziwymi firestore.rules.
// Wymaga działającego emulatora na 127.0.0.1:8080: firebase emulators:start --only auth,firestore --project demo-cq-ios
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { engine } from './host.mjs';
import { emulatorToken, environment, fs, openWeb, sleep, until } from './webpeer.mjs';

const P = 'demo-cq-ios';
const ROOT = 'http://127.0.0.1:8080';
let env;
let n = 0;
const open = [];
before(async () => { env = await environment(P); });
after(async () => { open.forEach((w) => w.close()); await env.cleanup(); setTimeout(() => process.exit(), 500).unref(); });

async function user() { const u = `u${++n}`; await env.allow(u); return u; }
async function web(uid) { const w = await openWeb(env, uid); open.push(w); await w.settle(); return w; }
/** net z haczykiem: hook(req) może zapisać coś „w międzyczasie”, zwrócić odpowiedź zastępczą albo rzucić (brak sieci). */
function net(uid, hooks = {}) {
  return async (r) => {
    hooks.log?.push(r);
    const early = hooks.before && await hooks.before(r);
    if (early) return early;
    const res = await fetch(r.url, { method: r.method, body: r.body ?? undefined, headers: { Authorization: `Bearer ${hooks.token ?? emulatorToken(uid, P)}`, 'Content-Type': 'application/json' } });
    const text = await res.text();
    if (hooks.after) await hooks.after(r, res);
    return { status: res.status, text };
  };
}
async function phone(uid, { hooks = {}, ...o } = {}) {
  const e = await engine({ net: net(uid, hooks), ...o });
  e.sync = (b = {}) => e.post('/x/sync', { uid, full: true, root: ROOT, project: P, ...b });
  e.rawSync = (b = {}) => e.raw('POST', '/x/sync', { uid, full: true, root: ROOT, project: P, ...b });
  e.file = (f) => JSON.parse(e.disk.files[f]);
  return e;
}
const commit = (r) => r.url.endsWith(':commit');
const acct = async (w, f) => JSON.parse((await w.store.peek(f)).text);

test('równoległe zmiany: telefon i otwarta karta web', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  await p.sync();
  const [d1, d2] = ['t0-d1', 't0-d2'];
  await Promise.all([w.post(`/api/days/${d1}`, { done: true }), p.post(`/api/days/${d2}`, { done: true }),
    w.post('/api/time', { minutes: 20, topic: 'web' }), p.post('/api/time', { minutes: 30, topic: 'telefon' })]);
  await Promise.all([w.settle(), p.sync()]);
  await w.settle(); await p.sync();
  await until(() => [d1, d2].every((d) => d in w.be.progress.days_done), 8000, 'karta web widzi oba dni');
  assert.deepEqual(Object.keys(p.file('progress.json').days_done).sort(), [d1, d2]);
  assert.deepEqual(p.file('time_log.json').entries.map((e) => e.topic).sort(), ['telefon', 'web']);
  await until(() => w.be.timelog.entries.length === 2, 8000, 'karta web widzi oba wpisy');
});

test('zapis odrzucony przez regułę base: ktoś zapisał między odczytem a zapisem', async () => {
  const u = await user(); const w = await web(u);
  let once = true;
  const hooks = { before: async (r) => { if (commit(r) && once && r.body.includes('files/progress.json')) { once = false; await w.post('/api/days/t0-d1', { done: true }); await w.settle(); } } };
  const p = await phone(u, { hooks });
  await p.sync(); once = true;
  await p.post('/api/days/t0-d2', { done: true });
  await p.sync();
  assert.equal(once, false);
  assert.deepEqual(Object.keys((await acct(w, 'progress.json')).days_done).sort(), ['t0-d1', 't0-d2']);
});

test('offline + ubicie aplikacji: zmiany czekają na dysku', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  await p.sync();
  p.host.online = false;
  await p.post('/api/days/t0-d1', { done: true });
  await p.put('/api/notes/file', { path: '10-Pojecia/Żółw offline.md', content: 'ąę 🐢' });
  assert.equal((await p.rawSync()).data.code, 'offline');
  await w.post('/api/days/t0-d2', { done: true }); await w.settle();
  const q = await phone(u, { disk: p.disk });
  await q.sync();
  assert.deepEqual(Object.keys((await acct(w, 'progress.json')).days_done).sort(), ['t0-d1', 't0-d2']);
  await until(() => w.be.notesFS.files.get('10-Pojecia/Żółw offline.md')?.content === 'ąę 🐢', 8000, 'notatka w karcie web');
});

test('zapis dotarł, ale odpowiedź zginęła: ponowienie niczego nie dubluje', async () => {
  const u = await user(); const w = await web(u);
  let drop = false;
  const hooks = { after: (r) => { if (drop && commit(r)) { drop = false; throw new Error('połączenie zerwane'); } } };
  const p = await phone(u, { hooks });
  await p.sync();
  await p.post('/api/time', { minutes: 30, topic: 'raz' });
  await p.put('/api/notes/file', { path: 'x.md', content: 'jeden' });
  drop = true; assert.equal((await p.rawSync()).data.code, 'offline');
  drop = true; await p.rawSync();
  const q = await phone(u, { disk: p.disk });
  await q.sync();
  assert.equal((await acct(w, 'time_log.json')).entries.length, 1);
  const r = await web(u);
  assert.deepEqual([...r.be.notesFS.files.keys()].filter((k) => k.includes('konflikt')), []);
});

test('plik wieloczęściowy (polskie znaki, emoji na granicy części), potem mniejszy', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  const plan = (await p.get('/api/plan')).plan;
  plan.opis = `a${'ąę🦊'.repeat(150_000)}`;
  await p.put('/api/plan', { plan }); await p.sync();
  const r = await w.store.peek('plan.json');
  assert.ok(r.ver.parts >= 3);
  assert.equal(JSON.parse(r.text).opis, plan.opis);
  await until(() => w.be.plan.opis === plan.opis, 15000, 'plan w karcie web');
  await w.put('/api/plan', { plan: { ...w.be.plan, opis: 'krótki' } }); await w.settle();
  await p.sync();
  assert.equal(p.file('plan.json').opis, 'krótki');
  plan.opis = 'jeszcze raz'; await p.put('/api/plan', { plan }); await p.sync();
  assert.equal((await acct(w, 'plan.json')).opis, 'jeszcze raz');
});

test('pierwsze logowanie: dane są i na telefonie, i na koncie', async () => {
  const u = await user(); const w = await web(u);
  await w.post('/api/days/t0-d1', { done: true }); await w.post('/api/time', { minutes: 20, topic: 'web' });
  await w.put('/api/settings', { daily_goal_minutes: 90 });
  await w.put('/api/notes/file', { path: 'wspolna.md', content: 'z konta' }); await w.put('/api/notes/file', { path: 'web.md', content: 'w' });
  await w.settle();
  const p = await phone(u);
  await p.post('/api/days/t0-d2', { done: true }); await p.post('/api/time', { minutes: 30, topic: 'telefon' });
  await p.put('/api/notes/file', { path: 'wspolna.md', content: 'z telefonu' }); await p.put('/api/notes/file', { path: 'tel.md', content: 't' });
  await p.sync(); await w.settle();
  const prog = await acct(w, 'progress.json');
  assert.deepEqual(Object.keys(prog.days_done).sort(), ['t0-d1', 't0-d2']);
  assert.equal((await acct(w, 'time_log.json')).entries.length, 2);
  assert.equal((await acct(w, 'settings.json')).daily_goal_minutes, 90);
  const all = [...(await web(u)).be.notesFS.files.values()].map((f) => f.content.trim());
  for (const c of ['z konta', 'z telefonu', 'w', 't']) assert.ok(all.includes(c), `brak notatki „${c}”`);
});

test('konto spoza listy allow i zły token: jasny błąd, dane na telefonie zostają', async () => {
  const p = await phone('obcy');
  await p.post('/api/days/t0-d1', { done: true });
  const r = await p.rawSync();
  assert.equal(r.data.code, 'not-allowed');
  assert.ok('t0-d1' in p.file('progress.json').days_done);
  await env.withSecurityRulesDisabled(async (c) => assert.equal((await fs.getDocs(fs.collection(c.firestore(), 'users/obcy/files'))).size, 0));
  const u = await user(); const bad = await phone('u-inny'); // token innego konta
  const x = await bad.rawSync({ uid: u });
  assert.notEqual(x.status, 200);
});

test('web zapisał ponad 40 wersji od ostatniej synchronizacji: stare wartości z telefonu nie cofają nowszych', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  await w.put('/api/settings', { daily_goal_minutes: 45 });
  await w.post('/api/timer/start', { mode: 'free', topic: 'x' }); await w.settle();
  const plan = (await w.get('/api/plan')).plan; plan.stages[0].title = 'Stary tytuł';
  await w.put('/api/plan', { plan }); await w.settle();
  await p.sync();
  assert.equal(p.file('settings.json').daily_goal_minutes, 45);
  // na telefonie nic się nie zmienia; w wersji web zwykła praca
  await w.put('/api/settings', { daily_goal_minutes: 60 });
  await w.post('/api/timer/stop', {});
  plan.stages[0].title = 'Nowy tytuł'; await w.put('/api/plan', { plan });
  for (let i = 0; i < 45; i++) {
    await w.put('/api/settings', { min_days_per_week: 1 + (i % 7) });
    await w.post('/api/time', { minutes: 1, topic: `w${i}` });
    plan.stages[0].weeks[0].title = `T${i}`; await w.put('/api/plan', { plan });
    w.sync.flush(); await w.settle();
  }
  await p.sync();
  assert.equal(p.file('settings.json').daily_goal_minutes, 60, 'cel dzienny');
  assert.equal(p.file('time_log.json').active, null, 'zatrzymany timer nie wstaje');
  assert.equal(p.file('plan.json').stages[0].title, 'Nowy tytuł', 'tytuł w planie');
  assert.equal((await acct(w, 'settings.json')).daily_goal_minutes, 60, 'cel dzienny na koncie');
});

test('notatki: edycja, usunięcie i konflikt z otwartą kartą web; ścieżki z polskimi znakami i „%”', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  const a = '10-Pojecia/100% śćieżka #1.md';
  await p.put('/api/notes/file', { path: a, content: 'v1' }); await p.sync();
  await until(() => w.be.notesFS.files.get(a)?.content === 'v1', 8000, 'notatka w web');
  await w.put('/api/notes/file', { path: a, content: 'v2 web' }); await w.settle();
  await p.sync(); assert.equal(p.disk.notes.get(a).content, 'v2 web');
  await p.put('/api/notes/file', { path: a, content: 'v3 tel' });
  await w.put('/api/notes/file', { path: a, content: 'v3 web' }); await w.settle();
  await p.sync(); await sleep(300);
  const c = [...p.disk.notes.values()].map((x) => x.content.trim());
  assert.ok(c.includes('v3 tel') && c.includes('v3 web'), JSON.stringify(c));
  await p.post('/api/notes/delete', { path: a }); await p.sync();
  await until(() => !w.be.notesFS.files.has(a), 8000, 'usunięta w web');
});

test('sen: wieczór na telefonie, rano w wersji web i odwrotnie', async () => {
  const u = await user(); const w = await web(u);
  let now = Date.parse('2027-01-12T21:30:00+01:00');
  const p = await phone(u, { now: () => now });
  const { DT } = await import('../../../web-src/static/web/backend/py.js');
  w.be.clock = () => new DT(now, 60);
  const l = await p.get('/x/lesson?day=t0-d1');
  for (const q of l.questions.filter((x) => ['closed', 'open'].includes(x.kind)).slice(0, 3)) await p.post('/api/answers', { day_id: 't0-d1', qid: q.id, grade: 'ok', text: '', ctx: 'utrwalenie' });
  const ev = await p.get('/api/sleep/evening');
  assert.ok(ev.items.length);
  for (const q of ev.items) await p.post('/api/sleep/evening', { qid: q.id, day_id: q.day_id, ok: true });
  await p.post('/api/sleep/evening', { done: true, todo: 'x' }); await p.sync();
  now += 9 * 3600e3;
  await until(async () => (await w.get('/api/sleep/morning')).items.length === ev.items.length, 8000, 'poranne pytania w web');
  await w.post('/api/sleep/morning', { qid: ev.items[0].id, rating: 3 }); await w.settle();
  await p.sync();
  assert.equal((await p.get('/api/sleep/morning')).items.length, ev.items.length - 1);
});

test('zmiana konta: „zastąp” nie miesza danych i nie wysyła ich na drugie konto', async () => {
  const a = await user(), b = await user(); const wb = await web(b);
  await wb.post('/api/days/t0-d2', { done: true }); await wb.settle();
  const hooks = {}; const p = await phone(a, { hooks });
  await p.post('/api/days/t0-d1', { done: true });
  await p.put('/api/notes/file', { path: 'A.md', content: 'prywatne konta A' });
  await p.sync();
  hooks.token = emulatorToken(b, P);
  assert.equal((await p.rawSync({ uid: b })).data.code, 'other-account', 'bez zgody nic się nie dzieje');
  await p.sync({ uid: b, takeover: true });
  assert.deepEqual(Object.keys((await acct(wb, 'progress.json')).days_done), ['t0-d2'], 'konto B bez zmian');
  assert.deepEqual(Object.keys(p.file('progress.json').days_done), ['t0-d2'], 'telefon ma dane konta B');
  const fresh = await phone(b); await fresh.sync();
  assert.notEqual((await fresh.raw('GET', '/api/notes/file?path=A.md')).status, 200, 'notatka konta A nie trafiła na konto B');
  assert.notEqual((await p.raw('GET', '/api/notes/file?path=A.md')).status, 200);
});

test('otwarty notatnik lekcji: zmiana z web nie ginie po dalszym pisaniu', async () => {
  const u = await user(); const w = await web(u); const p = await phone(u);
  const save = (body, base, path) => p.post('/x/lesson-note-save', { day: 't0-d1', body, base, path });
  const { path } = await save('start', '', null); await p.sync(); await w.settle();
  const seen = () => fetch(`${ROOT}/v1/projects/${P}/databases/(default)/documents/users/${u}/notes`, { headers: { Authorization: 'Bearer owner' } }).then((r) => r.json()).then((j) => JSON.stringify(j));
  await until(async () => { try { return (await w.get('/api/lesson-note/t0-d1')).body.includes('start'); } catch { return false; } }, 8000, 'web widzi notatkę');
  await w.put('/api/lesson-note/t0-d1', { body: 'INACZEJ z web', path }); await w.settle();
  await p.sync();
  await save('start i dalej z telefonu', 'start', path); await p.sync();
  const all = await seen();
  assert.ok(all.includes('INACZEJ z web'), 'wersja web została (jako kopia)');
  assert.ok(all.includes('start i dalej z telefonu'));
});
