// Pakuje logikę z wersji web (web-src/static/web/backend, merge.js, notes-io.js, static/js/ref.js…) i kod z ios/engine
// do JEDNEGO klasycznego skryptu dla JavaScriptCore. Bez zależności: moduły tworzą graf bez cykli, więc wystarczy
// kolejność topologiczna i zamiana import/export na zwykłe stałe.
//   node ios/tools/build_engine.mjs [--data web/data] [--out ios/Generated]
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STUBS = join(ROOT, 'ios/engine/stubs');
// Moduły widoku strony (DOM, sieć, okienka) zastępujemy krótkimi zaślepkami; logika zostaje ta sama.
const ALIAS = { 'api.js': 'api.js', 'fx.js': 'view.js', 'modals.js': 'view.js', 'util.js': 'view.js', 'zip.js': 'zip.js' };

function resolveImport(from, spec) {
  const p = resolve(dirname(from), spec);
  const name = p.split('/').pop();
  const ui = /\/static\/js\/[^/]+$/.test(p) || (name === 'zip.js' && from.endsWith('notes-io.js'));
  return ui && ALIAS[name] ? join(STUBS, ALIAS[name]) : p;
}

function transform(file, src) {
  const deps = [];
  const names = [];
  let s = src.replace(/^import\s+([^;]*?)\s+from\s+'([^']+)';?[^\n]*$/gm, (_, what, spec) => {
    const dep = resolveImport(file, spec);
    deps.push(dep);
    const ref = `__m[${JSON.stringify(relative(ROOT, dep))}]`;
    const ns = /^\*\s+as\s+([\w$]+)$/.exec(what.trim());
    if (ns) return `const ${ns[1]} = ${ref};`;
    const list = /^\{([\s\S]*)\}$/.exec(what.trim());
    if (!list) throw new Error(`${file}: nieobsługiwany import: ${what}`);
    return `const { ${list[1].split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/\s+as\s+/, ': ')).join(', ')} } = ${ref};`;
  });
  s = s.replace(/^export\s+((?:async\s+)?function\s*\*?|class|const)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  const left = /^(?:import|export)\s.*$/m.exec(s);
  if (left) throw new Error(`${file}: nieobsłużona linia: ${left[0]}`);
  return { deps, code: s, names };
}

export function bundle(entry = join(ROOT, 'ios/engine/entry.js')) {
  const out = [];
  const state = new Map();
  const visit = (file, path) => {
    if (state.get(file) === 'done') return;
    if (state.get(file) === 'open') throw new Error(`Cykl modułów: ${[...path, file].map((f) => relative(ROOT, f)).join(' → ')}`);
    state.set(file, 'open');
    const { deps, code, names } = transform(file, readFileSync(file, 'utf8'));
    for (const d of deps) visit(d, [...path, file]);
    out.push(`// ---- ${relative(ROOT, file)}\n__m[${JSON.stringify(relative(ROOT, file))}] = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();`);
    state.set(file, 'done');
  };
  const poly = join(ROOT, 'ios/engine/polyfills.js');
  visit(poly, []);
  visit(entry, []);
  return `// Plik generowany: node ios/tools/build_engine.mjs — nie edytuj.\n(() => {\n'use strict';\nconst __m = {};\n${out.join('\n')}\n})();\n`;
}

/** Obszary umiejętności dla domyślnego planu, policzone z góry (na telefonie trwałoby to kilka–kilkanaście sekund). */
export async function areasJson(data) {
  const web = (n) => import(pathToFileURL(join(ROOT, 'web-src/static/web/backend', n)).href);
  const [{ setData }, course] = [await web('data.js'), await web('course.js')];
  const rd = (n) => JSON.parse(readFileSync(join(data, n), 'utf8'));
  const planDefault = rd('plan-default.json');
  setData({ constants: rd('constants.json'), lessons: rd('lessons.json'), reference: rd('reference.json'), planDefault });
  course.AREA_CACHE.clear();
  for (const s of planDefault.stages) for (const w of s.weeks) course.weekAreas(w);
  return JSON.stringify([...course.AREA_CACHE]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return resolve(i > 0 ? process.argv[i + 1] : d); };
  const data = arg('--data', join(ROOT, 'web/data'));
  const out = arg('--out', join(ROOT, 'ios/Generated'));
  mkdirSync(out, { recursive: true });
  const js = bundle();
  writeFileSync(join(out, 'engine.js'), js);
  for (const n of ['constants.json', 'lessons.json', 'reference.json', 'plan-default.json']) copyFileSync(join(data, n), join(out, n));
  writeFileSync(join(out, 'areas.json'), await areasJson(data));
  console.log(`engine.js: ${Math.round(js.length / 1024)} KB → ${out}`);
}
