// Wersja web: eksport notatek do ZIP (folder do otwarcia w Obsidianie), pełna kopia konta,
// import notatek z ZIP-a albo plików .md.
import { GET, POST } from '../js/api.js';
import { toast, toastError } from '../js/fx.js';
import { modal } from '../js/modals.js';
import { h } from '../js/util.js';
import { makeZip, readZip } from './zip.js';

const NOTES_DIR = 'Cyber-Quest-notatki';
const STANDARD = ['00-Dziennik', '10-Pojecia', '20-Sciagi', '30-Writeupy', '40-Bug-bounty'];

const plural = (n, one, few, many) => {
  const t = n % 10, h = n % 100;
  return `${n} ${n === 1 ? one : t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many}`;
};

const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function save(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function noteEntries(exp, prefix) {
  const out = exp.dirs.map((d) => ({ name: `${prefix}${d}/` }));
  for (const n of exp.notes) out.push({ name: prefix + n.path, data: n.content, mtime: (n.mtime || 0) * 1000 || Date.now() });
  return out;
}

/** Notatki jako ZIP: po rozpakowaniu folder otwierasz w Obsidianie („Open folder as vault”). */
export async function exportNotesZip() {
  try {
    const exp = await GET('/api/notes/export');
    const blob = await makeZip([{ name: `${NOTES_DIR}/` }, ...noteEntries(exp, `${NOTES_DIR}/`)]);
    save(blob, `cyber-quest-notatki-${stamp()}.zip`);
    toast(`Pobrano ${plural(exp.notes.length, 'notatkę', 'notatki', 'notatek')} (.zip)`, { icon: '⬇', timeout: 2500 });
    return { count: exp.notes.length, size: blob.size };
  } catch (e) { toastError(e.message); return null; }
}

const README = `Cyber Quest — pełna kopia konta
================================

data/   plan.json, progress.json, time_log.json, settings.json
        (ten sam format co folder data/ wersji lokalnej)
vault/  notatki Markdown (folder do otwarcia w Obsidianie)

Notatki wczytasz z powrotem w aplikacji: Notatki → „⬆ Import”.
`;

/** Pełna kopia: dane (plan, postępy, czas, ustawienia) + notatki. */
export async function exportAccountZip() {
  try {
    const [files, exp] = await Promise.all([GET('/api/export/account'), GET('/api/notes/export')]);
    const entries = [{ name: 'README.txt', data: README }, { name: 'data/' }];
    for (const [name, obj] of Object.entries(files)) entries.push({ name: `data/${name}`, data: JSON.stringify(obj, null, 1) });
    entries.push({ name: 'vault/' }, ...noteEntries(exp, 'vault/'));
    const blob = await makeZip(entries);
    save(blob, `cyber-quest-kopia-${stamp()}.zip`);
    toast('Pobrano pełną kopię konta (.zip)', { icon: '⬇', timeout: 2500 });
    return { notes: exp.notes.length, size: blob.size };
  } catch (e) { toastError(e.message); return null; }
}

const decoder = new TextDecoder('utf-8');
const hidden = (path) => path.split('/').some((p) => p.startsWith('.') || p === '__MACOSX');

/**
 * Zamienia wybrane pliki (ZIP-y i .md) na listę notatek do importu.
 * Z ZIP-a usuwa wspólny folder nadrzędny (np. „MójVault/”); z pełnej kopii bierze tylko vault/.
 */
export async function collectFiles(fileList) {
  const files = [];
  const dirs = new Set();
  let ignored = 0;
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) {
      const entries = (await readZip(await f.arrayBuffer())).filter((e) => {
        if (hidden(e.name)) { if (!e.dir) ignored++; return false; }
        return true;
      });
      const names = entries.map((e) => e.name.replace(/\/$/, ''));
      let strip = '';
      if (names.includes('data/plan.json') && entries.some((e) => !e.dir && e.name.startsWith('vault/'))) strip = 'vault/';
      else {
        const tops = new Set(names.map((n) => n.split('/')[0]));
        const top = [...tops][0];
        if (tops.size === 1 && entries.some((e) => !e.dir && e.name.startsWith(`${top}/`)) && !STANDARD.includes(top)) strip = `${top}/`;
      }
      for (const e of entries) {
        if (strip && !e.name.startsWith(strip)) { if (!e.dir && !e.name.startsWith('data/') && e.name !== 'README.txt') ignored++; continue; }
        const path = e.name.slice(strip.length).replace(/\/$/, '');
        if (!path) continue;
        if (e.dir) { dirs.add(path); continue; }
        if (!/\.md$/i.test(path)) { ignored++; continue; }
        files.push({ path, content: decoder.decode(e.data) });
      }
    } else if (/\.md$/i.test(f.name)) {
      files.push({ path: f.name, content: await f.text() });
    } else ignored++;
  }
  return { files, dirs: [...dirs], ignored };
}

function report(r, ignored) {
  const skipped = r.skipped.length + ignored;
  const list = (title, items, count = items.length) => (items.length ? h('details', { class: 'fold' }, h('summary', {}, `${title} (${count})`),
    h('div', { class: 'fold-body mono tiny' }, items.slice(0, 200).map((t) => h('div', {}, t)))) : null);
  return h('div', {},
    h('p', {}, h('b', {}, `Nowe notatki: ${r.added.length}`), ` · bez zmian: ${r.same.length} · kopie „(import)”: ${r.copies.length} · pominięte: ${skipped}`),
    r.copies.length ? h('p', { class: 'small muted' }, 'Notatka o tej samej nazwie miała inną treść, więc nic nie zostało nadpisane — import zapisano obok jako „… (import).md”.') : null,
    list('Nowe', r.added),
    list('Kopie obok istniejących', r.copies.map((c) => `${c.from} → ${c.to}`)),
    list('Pominięte', [...r.skipped.map((s) => `${s.path} — ${s.reason}`), ...(ignored ? [`${plural(ignored, 'plik', 'pliki', 'plików')} spoza notatek (.obsidian, obrazki, pliki ukryte itp.)`] : [])], skipped));
}

/** Okno importu: ZIP (vault Obsidiana, eksport z tej aplikacji, pełna kopia) albo pliki .md. */
export function openNotesImport(onDone) {
  const input = h('input', { type: 'file', accept: '.zip,.md,application/zip,text/markdown', multiple: true, 'aria-label': 'Pliki do importu' });
  const out = h('div', { role: 'status', 'aria-live': 'polite' });
  const go = h('button', { class: 'btn solid', onClick: async () => {
    if (!input.files.length) { out.textContent = 'Wybierz plik ZIP albo pliki .md.'; return; }
    go.disabled = true;
    out.textContent = 'Wczytuję…';
    try {
      const { files, dirs, ignored } = await collectFiles([...input.files]);
      if (!files.length && !dirs.length) { out.textContent = 'Nie znalazłem notatek .md w wybranych plikach.'; go.disabled = false; return; }
      const r = await POST('/api/notes/import', { files, dirs });
      out.replaceChildren(report(r, ignored));
      onDone && onDone(r);
    } catch (e) { out.textContent = `Nie udało się: ${e.message}`; }
    go.disabled = false;
  } }, '⬆ Importuj');
  modal('Import notatek', h('div', {},
    h('p', { class: 'small' }, 'Wybierz ZIP z notatkami (np. spakowany vault Obsidiana, eksport z tej aplikacji albo pełną kopię konta) lub pojedyncze pliki .md.'),
    h('p', { class: 'small muted' }, 'Nic nie zostanie nadpisane: identyczne notatki są pomijane, a notatka o tej samej nazwie z inną treścią trafia obok jako „… (import).md”.'),
    input, h('div', { class: 'row', style: { marginTop: '.8rem' } }, go), out), { wide: true });
}
