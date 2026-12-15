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
    if (f.webkitRelativePath) { // plik z wybranego folderu (np. vault Obsidiana): ścieżka bez nazwy tego folderu
      const path = f.webkitRelativePath.split('/').slice(1).join('/');
      if (hidden(path) || !/\.md$/i.test(path)) { ignored++; continue; }
      const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
      if (dir) dirs.add(dir);
      files.push({ path, content: await f.text() });
    } else if (/\.zip$/i.test(f.name)) {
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
  const folder = h('input', { type: 'file', webkitdirectory: '', multiple: true, 'aria-label': 'Folder z notatkami' });
  const out = h('div', { role: 'status', 'aria-live': 'polite' });
  const go = h('button', { class: 'btn solid', onClick: async () => {
    const chosen = [...input.files, ...folder.files];
    if (!chosen.length) { out.textContent = 'Wybierz plik ZIP, pliki .md albo folder.'; return; }
    go.disabled = true;
    out.textContent = 'Wczytuję…';
    try {
      const { files, dirs, ignored } = await collectFiles(chosen);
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
    h('label', { class: 'field' }, 'Plik ZIP albo pliki .md', input),
    h('label', { class: 'field', style: { marginTop: '.6rem' } }, '…albo cały folder (np. vault Obsidiana — przeglądarka zapyta o zgodę na odczyt)', folder),
    h('div', { class: 'row', style: { marginTop: '.8rem' } }, go), out), { wide: true });
}

const count = (x) => (Array.isArray(x) ? x.length : Object.keys(x || {}).length);
const DATA_FILES = ['plan.json', 'progress.json', 'time_log.json', 'settings.json'];
const LABEL = { 'plan.json': 'plan', 'progress.json': 'postępy', 'time_log.json': 'czas nauki', 'settings.json': 'ustawienia' };

/** Czyta kopię: ZIP („Pełna kopia” z wersji lokalnej albo web) lub pliki data/*.json. */
export async function collectBackup(fileList) {
  const data = {};
  const zips = [];
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) {
      const entries = await readZip(await f.arrayBuffer());
      for (const e of entries) {
        const m = /^(?:[^/]+\/)?data\/([a-z_]+\.json)$/.exec(e.name);
        if (m && DATA_FILES.includes(m[1]) && !e.dir) data[m[1]] = JSON.parse(decoder.decode(e.data));
      }
      zips.push(f);
    } else if (DATA_FILES.includes(f.name)) data[f.name] = JSON.parse(await f.text());
  }
  const notes = zips.length ? await collectFiles(zips) : { files: [], dirs: [], ignored: 0 };
  return { data, notes };
}

/** Okno „Wczytaj kopię”: przeniesienie danych z wersji lokalnej albo przywrócenie pełnej kopii. */
export function openRestore() {
  const input = h('input', { type: 'file', accept: '.zip,.json,application/zip,application/json', multiple: true, 'aria-label': 'Kopia do wczytania' });
  const info = h('div', { role: 'status', 'aria-live': 'polite' });
  let found = null;
  const go = h('button', { class: 'btn solid danger', disabled: true, onClick: async () => {
    go.disabled = true;
    try {
      info.replaceChildren(h('p', {}, '1/3 Pobieram kopię obecnego stanu konta (na wszelki wypadek)…'));
      if (!(await exportAccountZip())) throw new Error('nie udało się pobrać kopii obecnego stanu');
      const names = Object.keys(found.data);
      let r = { restored: [], notices: [] };
      if (names.length) {
        info.append(h('p', {}, '2/3 Wczytuję dane…'));
        r = await POST('/api/account/restore', { files: found.data });
      }
      let n = null;
      if (found.notes.files.length || found.notes.dirs.length) {
        info.append(h('p', {}, '3/3 Wczytuję notatki…'));
        n = await POST('/api/notes/import', { files: found.notes.files, dirs: found.notes.dirs });
      }
      info.replaceChildren(
        h('p', {}, h('b', {}, 'Gotowe ✓ '), r.restored.length ? `Wczytano: ${r.restored.map((x) => LABEL[x]).join(', ')}.` : 'Dane konta bez zmian.'),
        r.notices && r.notices.length ? h('ul', { class: 'small' }, r.notices.map((x) => h('li', {}, x))) : null,
        n ? report(n, found.notes.ignored) : null,
        h('p', { class: 'small muted' }, 'Za chwilę strona odświeży się z nowymi danymi.'),
        h('button', { class: 'btn', onClick: reloadAfterSave }, '↻ Odśwież teraz'));
      setTimeout(reloadAfterSave, 6000);
    } catch (e) {
      info.append(h('p', { class: 'small', style: { color: 'var(--bad, #ff6b6b)' } }, `Nie udało się: ${e.message}. Dane na koncie nie zostały zmienione.`));
      go.disabled = false;
    }
  } }, '⬆ Zastąp dane na koncie');
  input.addEventListener('change', async () => {
    go.disabled = true;
    found = null;
    if (!input.files.length) { info.replaceChildren(); return; }
    info.replaceChildren(h('p', {}, 'Sprawdzam pliki…'));
    try {
      found = await collectBackup([...input.files]);
      const names = Object.keys(found.data);
      const notes = found.notes.files.length;
      if (!names.length && !notes) { info.replaceChildren(h('p', {}, 'Nie znalazłem w tych plikach danych Cyber Quest (data/plan.json itd.) ani notatek.')); return; }
      const plan = found.data['plan.json'];
      const prog = found.data['progress.json'];
      info.replaceChildren(
        h('p', {}, h('b', {}, 'W kopii: '), [...names.map((x) => LABEL[x]), notes ? plural(notes, 'notatka', 'notatki', 'notatek') : null].filter(Boolean).join(' · ')),
        plan || prog ? h('p', { class: 'small muted' },
          plan ? `Plan: ${(plan.stages || []).length} etapów. ` : '',
          prog ? `Zrobione kroki: ${count(prog.steps_done)}, dni: ${count(prog.days_done)}, odpowiedzi: ${count(prog.answers)}.` : '') : null,
        h('p', { class: 'small' }, names.length ? 'Plan, postępy, czas i ustawienia z kopii zastąpią te na koncie (najpierw pobierze się kopia obecnego stanu). Notatki zostaną dodane bez nadpisywania.'
          : 'Notatki zostaną dodane bez nadpisywania istniejących.'));
      go.disabled = false;
    } catch (e) { info.replaceChildren(h('p', {}, `Nie mogę odczytać kopii: ${e.message}`)); }
  });
  modal('Wczytaj kopię', h('div', {},
    h('p', { class: 'small' }, 'Przeniesienie z wersji lokalnej: tam Ustawienia → Dane → „⬇ Pełna kopia (.zip)”, a tu wybierz ten plik. Możesz też wskazać pliki plan.json, progress.json, time_log.json, settings.json z folderu data/.'),
    input, h('div', { class: 'row', style: { marginTop: '.8rem' } }, go), info), { wide: true });
}

async function reloadAfterSave() {
  try { if (globalThis.CQ_WEB && globalThis.CQ_WEB.sync) await globalThis.CQ_WEB.sync.settle(); } catch (_) { /* odświeżamy mimo to */ }
  location.reload();
}
