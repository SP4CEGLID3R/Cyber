// „Druga strona” w testach synchronizacji: prawdziwy klient web (store.js + sync.js + backend) na emulatorze Firestore.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(join(ROOT, 'web-tests/package.json'));
const imp = (n) => import(pathToFileURL(require.resolve(n)).href);
export const { initializeTestEnvironment } = await imp('@firebase/rules-unit-testing');
export const fs = await imp('firebase/firestore');
fs.setLogLevel('silent');
const web = (p) => import(pathToFileURL(join(ROOT, 'web-src/static/web', p)).href);
const { createStore } = await web('store.js');
const { createSync } = await web('sync.js');
const { Backend } = await web('backend/app.js');
const { NotesFS } = await web('backend/vault.js');
const { setData } = await web('backend/data.js');

export const DATA = process.env.CQ_DATA || join(ROOT, 'web/data');
const rd = (n) => JSON.parse(readFileSync(join(DATA, n), 'utf8'));
setData({ constants: rd('constants.json'), lessons: rd('lessons.json'), reference: rd('reference.json'), planDefault: rd('plan-default.json') });

export async function environment(projectId) {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(join(ROOT, 'firestore.rules'), 'utf8') },
  });
  await env.clearFirestore();
  env.allow = (uid) => env.withSecurityRulesDisabled((c) => fs.setDoc(fs.doc(c.firestore(), 'allow', uid), { kto: 'test' }));
  return env;
}

/** Nowa karta przeglądarki zalogowana jako uid. */
export async function openWeb(env, uid) {
  const db = env.authenticatedContext(uid).firestore();
  const store = createStore(fs, db, uid);
  let last = null;
  const sync = createSync(fs, db, uid, store, { onStatus: (s) => { last = s; } });
  const loaded = await sync.load();
  const notes = new NotesFS(sync.notesSink);
  notes.load(loaded.notes, loaded.dirs);
  const be = new Backend({ files: loaded.files, notes, persist: sync.persistFile, platform: 'web' });
  const off = sync.watch({ text: (n) => be.text(n), replace: (n, d) => be.replace(n, d), notes });
  return {
    be, store, sync, db,
    get status() { return last; },
    get: (u) => be.handle('GET', u),
    post: (u, b) => be.handle('POST', u, b),
    put: (u, b) => be.handle('PUT', u, b),
    settle: () => sync.settle(),
    offline: () => fs.disableNetwork(db),
    online: () => fs.enableNetwork(db),
    close: () => off(),
  };
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** Niepodpisany token, który przyjmuje tylko emulator (prawdziwy Firebase go odrzuci). */
export function emulatorToken(uid, projectId) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, aud: projectId, iss: `https://securetoken.google.com/${projectId}`,
    iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: 'google.com', identities: {} } })}.`;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(fn, ms = 10000, what = 'warunek') {
  const t0 = Date.now();
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error(`nie doczekano się: ${what}`); await sleep(100); }
}
