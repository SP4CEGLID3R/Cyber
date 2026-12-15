// Porównuje wyniki: node compare.mjs scenario.json py.json js.json
import { readFileSync } from 'node:fs';
const [sf, pf, jf] = process.argv.slice(2);
const scen = JSON.parse(readFileSync(sf, 'utf8'));
const py = JSON.parse(readFileSync(pf, 'utf8'));
const js = JSON.parse(readFileSync(jf, 'utf8'));
const reqs = scen.steps.filter((s) => s.req);
const DROP = new Set(['mtime', 'root', 'vault_resolved', 'data_dir', 'backups', 'platform']);
function norm(v, normIds, parent) {
  if (Array.isArray(v)) return v.map((x) => norm(x, normIds));
  if (v && typeof v === 'object') {
    const out = {};
    const timerLike = 'started_at' in v || ('seconds' in v && 'start' in v);
    for (const [k, x] of Object.entries(v)) {
      if (DROP.has(k)) continue;
      if (k === 'id' && (normIds || timerLike)) { out[k] = 'X'; continue; }
      if (normIds && typeof x === 'string' && /^[a-z]?[0-9a-f]{10}(-k\d+)?$/.test(x)) { out[k] = 'X'; continue; }
      out[k] = norm(x, normIds, v);
    }
    return out;
  }
  if (typeof v === 'string' && /^[a-z][0-9a-f]{10}$/.test(v)) return 'ID'; // losowe id z new_id()
  if (typeof v === 'string' && v.startsWith('Niepoprawny JSON:')) return 'Niepoprawny JSON: …'; // komunikat parsera różni się między językami
  if (typeof v === 'string') return v.replace(/## Sesja \d\d:\d\d/g, '## Sesja HH:MM'); // Python bierze tu zegar systemu
  return v;
}
const diffs = [];
function cmp(a, b, path) {
  if (diffs.length > 400) return;
  if (typeof a === 'number' && typeof b === 'number') {
    if (a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))) return;
    diffs.push(`${path}: py=${a} js=${b}`); return;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) { diffs.push(`${path}: typ py=${JSON.stringify(a)?.slice(0, 120)} js=${JSON.stringify(b)?.slice(0, 120)}`); return; }
    if (a.length !== b.length) diffs.push(`${path}: długość py=${a.length} js=${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) cmp(a[i], b[i], `${path}[${i}]`);
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a)) diffs.push(`${path}.${k}: brak w py, js=${JSON.stringify(b[k])?.slice(0, 120)}`);
      else if (!(k in b)) diffs.push(`${path}.${k}: brak w js, py=${JSON.stringify(a[k])?.slice(0, 120)}`);
      else cmp(a[k], b[k], `${path}.${k}`);
    }
    return;
  }
  if (a !== b) diffs.push(`${path}: py=${JSON.stringify(a)?.slice(0, 200)} js=${JSON.stringify(b)?.slice(0, 200)}`);
}
reqs.forEach((s, i) => {
  const before = diffs.length;
  cmp(norm(py[i], s.normIds), norm(js[i], s.normIds), `#${i} ${s.req[0]} ${s.req[1]}`);
  if (js[i] && js[i].__status === 500) diffs.push(`#${i} JS 500: ${js[i].detail} @ ${js[i].stack}`);
  void before;
});
console.log(diffs.slice(0, 120).join('\n'));
console.log(`\nżądań: ${reqs.length}, różnic: ${diffs.length}`);
process.exit(diffs.length ? 1 : 0);
