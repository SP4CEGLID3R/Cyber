// Uruchamia silnik aplikacji w czystym kontekście (bez globali przeglądarki i Node), tak jak zrobi to JavaScriptCore.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, areasJson, bundle } from '../build_engine.mjs';

export const DATA = process.env.CQ_DATA || join(ROOT, 'web/data');
const rd = (n) => readFileSync(join(DATA, n), 'utf8');
let code = null;
let areas = null;

/** „Dysk” telefonu: stan, który przeżywa ponowne uruchomienie silnika. */
export const newDisk = () => ({ files: {}, notes: new Map(), dirs: new Set(), kv: {} });

export async function engine({ disk = newDisk(), now = null, net = null } = {}) {
  code ??= bundle();
  areas ??= await areasJson(DATA);
  const calls = new Map();
  const events = [];
  const host = { failDisk: '', online: true, writes: 0 };
  const box = {
    __cq_persist(json) {
      if (host.failDisk) return host.failDisk;
      for (const o of JSON.parse(json)) {
        host.writes++;
        if (o.k === 'file') disk.files[o.name] = o.text;
        else if (o.k === 'kv') disk.kv[o.name] = o.text;
        else if (o.k === 'note') { if (o.content === null) disk.notes.delete(o.name); else disk.notes.set(o.name, { path: o.name, content: o.content, mtime: o.mtime }); } else if (o.on) disk.dirs.add(o.name); else disk.dirs.delete(o.name);
      }
      return '';
    },
    __cq_reply(id, status, text) { const c = calls.get(id); calls.delete(id); c({ status, data: JSON.parse(text) }); },
    __cq_event(name, json) { events.push([name, JSON.parse(json)]); },
    __cq_random(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0'); return s; },
    __cq_log() {},
    __cq_fetch(id, json) {
      const req = JSON.parse(json);
      if (!host.online || !net) { ctx.CQ.fetchDone(id, 0, 'offline'); return; }
      net(req).then((r) => ctx.CQ.fetchDone(id, r.status, r.text), (e) => ctx.CQ.fetchDone(id, 0, String(e)));
    },
  };
  if (now) box.__cq_now = now;
  const ctx = vm.createContext(box);
  if (now) vm.runInContext('{ const R = Date; globalThis.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(__cq_now()); } static now() { return __cq_now(); } }; }', ctx);
  vm.runInContext(code, ctx, { filename: 'engine.js' });
  const err = ctx.CQ.boot(rd('constants.json'), rd('lessons.json'), rd('reference.json'), rd('plan-default.json'), areas,
    JSON.stringify({ files: disk.files, notes: [...disk.notes.values()], dirs: [...disk.dirs], kv: disk.kv }));
  if (err) throw new Error(`boot: ${err}`);
  let n = 0;
  const raw = (method, url, body) => new Promise((res) => { const id = ++n; calls.set(id, res); ctx.CQ.request(id, method, url, body === undefined ? '' : JSON.stringify(body)); });
  const ok = async (...a) => { const r = await raw(...a); if (r.status !== 200) throw Object.assign(new Error(`${r.status} ${r.data.detail}`), r); return r.data; };
  return { ctx, disk, host, events, raw, get: (u) => ok('GET', u), post: (u, b = {}) => ok('POST', u, b), put: (u, b) => ok('PUT', u, b) };
}
