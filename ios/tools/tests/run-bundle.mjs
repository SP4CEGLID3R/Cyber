// Ten sam scenariusz co reference.mjs, ale na gotowej paczce engine.js w kontekście bez globali przeglądarki.
// Uruchamiane przez parity.test.mjs w Node (V8), a gdy jest `bun` — także w JavaScriptCore, czyli silniku z iPhone'a.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { MOCK, SCENARIOS, drive } from './scenarios.mjs';

const [name, gen, out] = process.argv.slice(2);
const rd = (n) => readFileSync(join(gen, n), 'utf8');
const sc = SCENARIOS[name];
const calls = new Map();
const files = {};
let rnd = 0;
const ctx = vm.createContext({
  __cq_persist: (json) => { for (const o of JSON.parse(json)) if (o.k === 'file') files[o.name] = o.text; return ''; },
  __cq_reply: (id, status, text) => { calls.get(id)({ status, data: JSON.parse(text) }); calls.delete(id); },
  __cq_event() {}, __cq_log() {}, __cq_fetch() { throw new Error('bez sieci'); },
  __cq_random: (n) => (++rnd).toString(16).padStart(8, 'a').padEnd(n * 2, '0').slice(0, n * 2), // niepowtarzalne
});
vm.runInContext("for (const k of ['console','URL','TextEncoder','TextDecoder','crypto','fetch','structuredClone','setTimeout','Intl']) if (k !== 'Intl') delete globalThis[k];", ctx);
const clock = vm.runInContext(MOCK, ctx);
clock.set(Date.parse(sc.start));
vm.runInContext(rd('engine.js'), ctx, { filename: 'engine.js' });
const err = ctx.CQ.boot(rd('constants.json'), rd('lessons.json'), rd('reference.json'), rd('plan-default.json'), rd('areas.json'), '{"files":{},"notes":[],"dirs":[],"kv":{}}');
if (err) throw new Error(`boot: ${err}`);
let n = 0;
const call = async (m, u, b) => {
  const r = await new Promise((res) => { n += 1; calls.set(n, res); ctx.CQ.request(n, m, u, b === undefined ? '' : JSON.stringify(b)); });
  if (r.status !== 200) throw Object.assign(new Error(r.data.detail), { status: r.status, detail: r.data.detail });
  return r.data;
};
const write = (p, c) => call('PUT', '/api/notes/file', { path: p, content: c });
const res = await drive(sc, { clock, call, note: write });
(await import('node:fs')).writeFileSync(out, JSON.stringify(res));
