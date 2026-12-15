// Ten sam scenariusz na logice JS (web-src/static/web/backend). Użycie: node run_js.mjs scenario.json data_dir|- > out.json
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Backend } from '../../web-src/static/web/backend/app.js';
import { setData } from '../../web-src/static/web/backend/data.js';
import { DT } from '../../web-src/static/web/backend/py.js';
import { NotesFS } from '../../web-src/static/web/backend/vault.js';

const [scenFile, src, webDir = new URL('../../web/data/', import.meta.url).pathname] = process.argv.slice(2);
const rd = (n) => JSON.parse(readFileSync(join(webDir, n), 'utf8'));
setData({ constants: rd('constants.json'), lessons: rd('lessons.json'), reference: rd('reference.json'), planDefault: rd('plan-default.json') });
const scen = JSON.parse(readFileSync(scenFile, 'utf8'));
const files = {};
if (src && src !== '-') for (const n of ['plan.json', 'progress.json', 'time_log.json', 'settings.json']) {
  const p = join(src, n);
  if (existsSync(p)) files[n] = JSON.parse(readFileSync(p, 'utf8'));
}
let now = DT.parse(scen.clock);
let i = 0;
const rng = { random: () => scen.rng[i++ % scen.rng.length] };
const notes = new NotesFS();
const be = new Backend({ files, notes, clock: () => now, rng, platform: 'test' });
const getPath = (o, p) => p.split('.').reduce((a, k) => (Array.isArray(a) ? a[Number(k) < 0 ? a.length + Number(k) : Number(k)] : a[k]), o);
const saved = {};
const out = [];
for (const st of scen.steps) {
  if (st.clock) { now = DT.parse(st.clock); continue; }
  if (st.note) { notes.write(st.note, st.content); continue; }
  let [m, url, body] = st.req;
  for (const [k, v] of Object.entries(saved)) {
    url = url.split(`{${k}}`).join(String(v));
    if (body !== null && body !== undefined) body = JSON.parse(JSON.stringify(body).split(`{${k}}`).join(String(v)));
  }
  let data;
  try { data = await be.handle(m, url, body ?? undefined); } catch (e) {
    if (e.status) data = { __status: e.status, detail: e.status === 422 ? 'validation' : e.detail };
    else data = { __status: 500, detail: `${e.constructor.name}: ${e.message}`, stack: e.stack.split('\n').slice(0, 4).join(' | ') };
  }
  for (const [k, p] of Object.entries(st.save || {})) { try { saved[k] = getPath(data, p); } catch (_) { saved[k] = null; } }
  out.push(data);
}
process.stdout.write(JSON.stringify(out));
