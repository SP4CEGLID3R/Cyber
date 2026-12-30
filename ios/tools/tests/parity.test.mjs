// Paczka aplikacji kontra oryginalna logika web: te same żądania, chwile i strefy czasowe → te same odpowiedzi.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SCENARIOS } from './scenarios.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const gen = process.env.CQ_GENERATED || join(here, '../../Generated');
const tmp = mkdtempSync(join(tmpdir(), 'cq-par-'));
const bun = process.env.BUN || 'bun';
const engines = [['node', process.execPath], ...(spawnSync(bun, ['--version']).status === 0 ? [['JavaScriptCore', bun]] : [])];

// losowe identyfikatory i znaczniki czasu plików różnią się z założenia
function norm(v) {
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'mtime' && k !== 'updated').map(([k, x]) => [k, norm(x)]));
  return typeof v === 'string' ? v.replace(/\b[a-z]?[0-9a-f]{10,12}\b/g, 'ID').replace(/Niepoprawny JSON:.*/, 'Niepoprawny JSON') : v;
}
for (const [name, sc] of Object.entries(SCENARIOS)) {
  for (const [label, bin] of engines) {
    test(`${name} · ${label}`, () => {
      const env = { ...process.env, TZ: sc.tz };
      const want = JSON.parse(execFileSync(process.execPath, [join(here, 'reference.mjs'), name], { env, maxBuffer: 1 << 28 }));
      const f = join(tmp, `${name}-${label}.json`);
      execFileSync(bin, [join(here, 'run-bundle.mjs'), name, gen, f], { env, maxBuffer: 1 << 28 });
      const got = JSON.parse(readFileSync(f, 'utf8'));
      assert.equal(got.length, want.length);
      const bad = want.map((w, i) => [w, got[i], i]).filter(([w, g]) => { try { assert.deepEqual(norm(g), norm(w)); return false; } catch (_) { return true; } });
      if (bad.length) assert.deepEqual(norm(bad[0][1]), norm(bad[0][0]), `${bad.length} różnic, pierwsza #${bad[0][2]} ${bad[0][0].req}`);
    });
  }
}
