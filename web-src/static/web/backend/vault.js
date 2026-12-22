// Port cyberquest/vault.py — notatki Markdown, w wersji web trzymane na koncie (NotesFS → Firestore).
import { D } from './data.js';
import { isDigits, rstrip, splitlines, strip } from './py.js';

export class VaultError extends Error {}

export const JOURNAL_DIR = '00-Dziennik';
const TAG_RE = /(?<![\p{L}\p{N}_#/&])#([A-Za-zÀ-žĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9_][\p{L}\p{N}_\-/ĄĆĘŁŃÓŚŹŻąćęłńóśźż]*)/gu;
const FENCE_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`[^`\n]*`/g;

export function slugifyFilename(title) {
  let name = strip(title.replace(/[\\/:*?"<>|#^[\]]+/g, ' '));
  name = name.replace(/\s+/gu, ' ');
  return Array.from(name).slice(0, 120).join('') || 'Bez tytułu';
}

export function parseFrontmatter(text) {
  if (!text.startsWith('---')) return [{}, text];
  const lines = splitlines(text);
  if (!lines.length || strip(lines[0]) !== '---') return [{}, text];
  const fm = {};
  let key = null;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (strip(line) === '---') return [fm, lines.slice(i + 1).join('\n')];
    const m = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (m) {
      key = m[1];
      const val = strip(m[2]);
      if (val.startsWith('[') && val.endsWith(']')) fm[key] = val.slice(1, -1).split(',').filter((v) => strip(v)).map((v) => strip(strip(v), '\'"'));
      else if (val === '') fm[key] = [];
      else fm[key] = strip(val, '\'"');
    } else if (key && /^\s*-\s+/u.test(line)) {
      if (!Array.isArray(fm[key])) fm[key] = fm[key] === undefined || fm[key] === null || fm[key] === '' ? [] : [fm[key]];
      fm[key].push(strip(strip(line.replace(/^\s*-\s+/u, '')), '\'"'));
    }
  }
  return [{}, text];
}

export function dumpFrontmatter(fm) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(fm)) lines.push(Array.isArray(v) ? `${k}: [${v.map(String).join(', ')}]` : `${k}: ${v}`);
  lines.push('---');
  return `${lines.join('\n')}\n`;
}

export function setFrontmatterKey(text, key, value) {
  const [fm, body] = parseFrontmatter(text);
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) delete fm[key];
  else fm[key] = value;
  if (!Object.keys(fm).length) return text.startsWith('---') ? body.replace(/^\n+/, '') : body;
  return dumpFrontmatter(fm) + body.replace(/^\n+/, '');
}

export function extractTags(text) {
  const [fm, body] = parseFrontmatter(text);
  const tags = [];
  let ft = fm.tags || fm.tag || [];
  if (typeof ft === 'string') ft = ft.split(/[,\s]+/u).map((t) => strip(t)).filter(Boolean);
  tags.push(...ft.map((t) => t.replace(/^#+/, '')));
  const clean = body.replace(FENCE_RE, '').replace(INLINE_CODE_RE, '');
  for (const m of clean.matchAll(TAG_RE)) tags.push(m[1]);
  const seen = new Set(), out = [];
  for (let t of tags) {
    t = rstrip(strip(t), '/');
    if (t && !seen.has(t.toLowerCase()) && !isDigits(t)) { seen.add(t.toLowerCase()); out.push(t); }
  }
  return out;
}

const stem = (p) => { const n = p.split('/').pop(); const i = n.lastIndexOf('.'); return i > 0 ? n.slice(0, i) : n; };
const baseName = (p) => p.split('/').pop();
const parentOf = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
const suffix = (p) => { const n = baseName(p); const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i) : ''; };
const partsCmp = (a, b) => {
  const x = a.split('/'), y = b.split('/');
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return x.length - y.length;
};

/** Pliki notatek w pamięci: ścieżka względna → {content, mtime (s)}, plus foldery. Zmiany zgłasza do `sink`. */
export class NotesFS {
  constructor(sink = null) {
    this.files = new Map();
    this.dirs = new Set();
    this.sink = sink;
    this.clock = () => Date.now() / 1000;
    this.maxChars = Infinity; // wersja web: limit dokumentu Firestore
  }
  load(files, dirs = []) {
    for (const f of files) this.files.set(f.path, { content: f.content, mtime: f.mtime || 0 });
    for (const d of dirs) this.dirs.add(d);
  }
  isFile(p) { return this.files.has(p); }
  isDir(p) {
    if (p === '') return true;
    if (this.dirs.has(p)) return true;
    const pre = `${p}/`;
    for (const k of this.files.keys()) if (k.startsWith(pre)) return true;
    for (const d of this.dirs) if (d.startsWith(pre)) return true;
    return false;
  }
  exists(p) { return this.isFile(p) || this.isDir(p); }
  mkdirs(p) {
    const parts = p.split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i++) {
      const d = parts.slice(0, i).join('/');
      if (!this.dirs.has(d)) { this.dirs.add(d); this.sink?.dir(d, true); }
    }
  }
  write(p, content) {
    if (content.length > this.maxChars) {
      throw new VaultError(`Notatka jest za duża do zapisu na koncie (${content.length.toLocaleString('pl-PL')} znaków, limit ${this.maxChars.toLocaleString('pl-PL')}) — podziel ją na mniejsze.`);
    }
    if (parentOf(p)) this.mkdirs(parentOf(p));
    const mtime = this.clock();
    this.files.set(p, { content, mtime });
    this.sink?.write(p, content, mtime);
    return mtime;
  }
  remove(p) { if (this.files.delete(p)) this.sink?.remove(p); }
  /** Wersja z konta (inna karta lub urządzenie): podmienia notatkę bez ponownego zapisu. true, gdy coś się zmieniło. */
  applyRemote(p, content, mtime) {
    const have = this.files.get(p);
    if (content === null) return this.files.delete(p);
    if (typeof content !== 'string' || (have && (have.content === content || have.mtime > mtime))) return false;
    this.files.set(p, { content, mtime: mtime || 0 });
    return true;
  }
  /** Przenosi plik albo folder (z zawartością). */
  move(src, dst) {
    if (this.isFile(src)) {
      const f = this.files.get(src);
      this.remove(src);
      if (parentOf(dst)) this.mkdirs(parentOf(dst));
      this.files.set(dst, { ...f });
      this.sink?.write(dst, f.content, f.mtime);
      return;
    }
    const pre = `${src}/`;
    this.mkdirs(dst);
    for (const k of [...this.files.keys()]) if (k.startsWith(pre)) this.move(k, dst + k.slice(src.length));
    for (const d of [...this.dirs]) {
      if (d === src || d.startsWith(pre)) {
        this.dirs.delete(d); this.sink?.dir(d, false);
        const nd = dst + d.slice(src.length);
        if (!this.dirs.has(nd)) { this.dirs.add(nd); this.sink?.dir(nd, true); }
      }
    }
  }
  children(dir) {
    const pre = dir ? `${dir}/` : '';
    const names = new Map();
    for (const k of this.files.keys()) if (k.startsWith(pre)) {
      const rest = k.slice(pre.length);
      const i = rest.indexOf('/');
      if (i < 0) names.set(rest, 'file'); else if (!names.has(rest.slice(0, i))) names.set(rest.slice(0, i), 'dir');
    }
    for (const d of this.dirs) if (d.startsWith(pre) && d.length > pre.length) {
      const rest = d.slice(pre.length);
      const n = rest.split('/')[0];
      if (!names.has(n) || (names.get(n) === 'file' && false)) names.set(n, names.get(n) || 'dir');
    }
    return [...names.entries()].map(([name, type]) => ({ name, type, path: pre + name }));
  }
  isEmpty() { return this.files.size === 0 && this.dirs.size === 0; }
}

export class Vault {
  constructor(fs) { this.fs = fs; this.rootName = 'vault'; }

  ensure() {
    if (this.fs.isEmpty()) for (const f of D.C.STANDARD_FOLDERS) this.fs.mkdirs(f);
  }

  safe(rel) {
    rel = strip(String(rel || '').replace(/\\/g, '/'), '/');
    const parts = rel.split('/').filter(Boolean);
    if (parts.some((p) => p.startsWith('.'))) throw new VaultError('Niedozwolona ścieżka');
    return parts.join('/');
  }

  *iterNotes() {
    const keys = [...this.fs.files.keys()].filter((k) => k.endsWith('.md') && !k.split('/').some((p) => p.startsWith('.')));
    keys.sort(partsCmp);
    yield* keys;
  }

  tree() {
    const walk = (d) => {
      const node = { name: d === '' ? this.rootName : baseName(d), path: d, type: 'dir', children: [] };
      const items = this.fs.children(d).filter((it) => !it.name.startsWith('.') && !['node_modules', '__pycache__'].includes(it.name));
      items.sort((a, b) => ((a.type === 'file') - (b.type === 'file')) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
      for (const it of items) {
        if (it.type === 'dir') node.children.push(walk(it.path));
        else if (suffix(it.name).toLowerCase() === '.md') node.children.push({ name: stem(it.name), path: it.path, type: 'file', mtime: this.fs.files.get(it.path).mtime });
      }
      return node;
    };
    return walk('');
  }

  read(rel) {
    const p = this.safe(rel);
    if (!this.fs.isFile(p)) throw new VaultError('Nie ma takiej notatki');
    const { content, mtime } = this.fs.files.get(p);
    const [fm] = parseFrontmatter(content);
    const pd = fm.plan_day ?? '';
    return { path: p, content, mtime, tags: extractTags(content), plan_day: typeof pd === 'string' ? pd : '' };
  }

  write(rel, content) {
    const p = this.safe(rel);
    if (suffix(p).toLowerCase() !== '.md') throw new VaultError('Notatki muszą mieć rozszerzenie .md');
    if (p === '' || this.fs.isDir(p)) throw new VaultError('Nie można zapisać notatki w miejscu folderu');
    const mtime = this.fs.write(p, content);
    return { path: p, mtime, tags: extractTags(content) };
  }

  uniquePath(folder, title) {
    const d = this.safe(folder);
    const name = slugifyFilename(title);
    const join = (n) => (d ? `${d}/${n}` : n);
    let p = join(`${name}.md`);
    for (let i = 2; this.fs.exists(p); i++) p = join(`${name} ${i}.md`);
    return p;
  }

  create(folder, title, template = 'pusta', planDay = '', today) {
    const tpl = D.C.TEMPLATES[template] || D.C.TEMPLATES.pusta;
    title = strip(title || '') || (template === 'dziennik' ? today : 'Nowa notatka');
    folder = folder === null || folder === undefined ? tpl.folder : folder;
    const p = this.uniquePath(folder, title);
    const fm = {};
    if (tpl.tags.length) fm.tags = [...tpl.tags];
    if (planDay) fm.plan_day = planDay;
    fm.created = today;
    const body = tpl.body.split('{title}').join(title).split('{date}').join(today);
    const content = `${dumpFrontmatter(fm)}\n${body}`;
    this.fs.write(p, content);
    return { path: p, content };
  }

  mkdir(rel) { const p = this.safe(rel); if (p) this.fs.mkdirs(p); return p; }

  rename(old, nw) {
    const src = this.safe(old);
    let dst = this.safe(nw);
    if (!src || !this.fs.exists(src)) throw new VaultError('Nie ma takiego pliku');
    if (this.fs.isFile(src) && suffix(dst).toLowerCase() !== '.md') dst = `${dst}.md`;
    if (this.fs.exists(dst)) throw new VaultError('Plik o tej nazwie już istnieje');
    if (dst === src || dst.startsWith(`${src}/`)) throw new VaultError('Nie można przenieść folderu do niego samego');
    this.fs.move(src, dst);
    return dst;
  }

  /** Wszystkie notatki i foldery (bez ukrytych, np. .trash) — do eksportu ZIP. */
  exportAll() {
    const notes = [...this.iterNotes()].map((p) => ({ path: p, content: this.fs.files.get(p).content, mtime: this.fs.files.get(p).mtime }));
    const dirs = [...this.fs.dirs].filter((d) => !d.split('/').some((x) => x.startsWith('.'))).sort();
    return { notes, dirs };
  }

  /**
   * Import notatek (np. z ZIP-a vaulta Obsidiana). Niczego nie nadpisuje:
   * ta sama treść → pomijana, inna treść pod tą samą ścieżką → kopia „nazwa (import).md”.
   * @param {{path: string, content: string}[]} files
   */
  importNotes(files) {
    const res = { added: [], same: [], copies: [], skipped: [] };
    for (const f of files) {
      const raw = String(f.path || '').replace(/\\/g, '/');
      let p;
      try { p = this.safe(raw); } catch (_) { res.skipped.push({ path: raw, reason: 'ukryty plik lub folder' }); continue; }
      if (!p || suffix(p).toLowerCase() !== '.md') { res.skipped.push({ path: raw, reason: 'nie jest notatką .md' }); continue; }
      const content = String(f.content ?? '').replace(/^\uFEFF/, '');
      if (content.length > this.fs.maxChars) { res.skipped.push({ path: p, reason: 'za duża' }); continue; }
      if (this.fs.isFile(p)) {
        if (this.fs.files.get(p).content === content) { res.same.push(p); continue; }
        const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
        const base = `${stem(baseName(p))} (import)`;
        let q = dir ? `${dir}/${base}.md` : `${base}.md`;
        for (let i = 2; this.fs.exists(q); i++) q = dir ? `${dir}/${base} ${i}.md` : `${base} ${i}.md`;
        this.fs.write(q, content);
        res.copies.push({ from: p, to: q });
        continue;
      }
      if (this.fs.isDir(p)) { res.skipped.push({ path: p, reason: 'w tym miejscu jest folder' }); continue; }
      this.fs.write(p, content);
      res.added.push(p);
    }
    return res;
  }

  delete(rel) {
    const p = this.safe(rel);
    if (!p || !this.fs.exists(p)) throw new VaultError('Nie ma takiego pliku');
    const name = baseName(p);
    const st = this.fs.isFile(p) ? stem(name) : name;
    const sf = this.fs.isFile(p) ? suffix(name) : '';
    let dst = `.trash/${name}`;
    for (let i = 2; this.fs.exists(dst); i++) dst = `.trash/${st} ${i}${sf}`;
    this.fs.move(p, dst);
    return baseName(dst);
  }

  setPlanDay(rel, dayId) {
    const p = this.safe(rel);
    if (!this.fs.isFile(p)) throw new VaultError('Nie ma takiej notatki');
    this.fs.write(p, setFrontmatterKey(this.fs.files.get(p).content, 'plan_day', dayId));
    return this.read(rel);
  }

  search(q, limit = 50) {
    q = strip(q || '');
    if (!q) return [];
    const results = [];
    if (q.startsWith('#') && !q.includes(' ')) {
      const tag = q.slice(1).toLowerCase();
      for (const p of this.iterNotes()) {
        const text = this.fs.files.get(p).content;
        if (extractTags(text).some((t) => t.toLowerCase() === tag || t.toLowerCase().startsWith(`${tag}/`))) {
          results.push({ path: p, name: stem(p), snippet: firstLine(text), score: 1 });
        }
      }
      return results.slice(0, limit);
    }
    const terms = q.split(/\s+/u).filter(Boolean).map((t) => t.toLowerCase());
    for (const p of this.iterNotes()) {
      const text = this.fs.files.get(p).content;
      const low = text.toLowerCase();
      const name = stem(p).toLowerCase();
      if (!terms.every((t) => low.includes(t) || name.includes(t))) continue;
      const count = (s, t) => { let n = 0, i = 0; while ((i = s.indexOf(t, i)) >= 0) { n++; i += t.length; } return n; };
      const score = terms.reduce((a, t) => a + count(low, t), 0) + terms.reduce((a, t) => a + (name.includes(t) ? 5 : 0), 0);
      const idx = low.indexOf(terms[0]);
      results.push({ path: p, name: stem(p), snippet: idx >= 0 ? snippet(text, idx) : firstLine(text), score });
    }
    const sorted = results.map((r, i) => [r, i]).sort((a, b) => (b[0].score - a[0].score) || a[1] - b[1]).map((x) => x[0]);
    return sorted.slice(0, limit);
  }

  allTags() {
    const counts = new Map();
    for (const p of this.iterNotes()) for (const t of extractTags(this.fs.files.get(p).content)) counts.set(t, (counts.get(t) || 0) + 1);
    return [...counts.entries()].sort((a, b) => (b[1] - a[1]) || (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : a[0].toLowerCase() > b[0].toLowerCase() ? 1 : 0))
      .map(([tag, count]) => ({ tag, count }));
  }

  notesForDays(dayIds) {
    const out = [];
    for (const p of this.iterNotes()) {
      const text = this.fs.files.get(p).content;
      const [fm] = parseFrontmatter(text);
      if (typeof fm.plan_day === 'string' && dayIds.has(fm.plan_day)) out.push({ path: p, name: stem(p), plan_day: fm.plan_day, content: text });
    }
    return out;
  }

  notesModifiedSince(sinceTs) {
    const out = [];
    for (const p of this.iterNotes()) {
      const f = this.fs.files.get(p);
      if (f.mtime >= sinceTs) out.push({ path: p, name: stem(p), content: f.content });
    }
    return out;
  }

  mtime(p) { return (this.fs.files.get(p) || {}).mtime || 0; }

  writeJournal(entry, d, dayTitle = '', dayId = '', hhmm = '') {
    const p = this.safe(`${JOURNAL_DIR}/${d}.md`);
    const section = `## Sesja ${hhmm}${dayTitle ? ` — ${dayTitle}` : ''}\n\n`
      + `### Co robiłem\n${strip(entry.did || '')}\n\n`
      + `### Czego się nauczyłem (własnymi słowami)\n${strip(entry.learned || '')}\n\n`
      + `### Co było trudne\n${strip(entry.hard || '')}\n\n`
      + `### Następny krok\n${strip(entry.next || '')}\n`;
    let text;
    if (this.fs.isFile(p)) text = `${rstrip(this.fs.files.get(p).content)}\n\n${section}`;
    else {
      const fm = { tags: ['dziennik'], date: d };
      if (dayId) fm.plan_day = dayId;
      text = `${dumpFrontmatter(fm)}\n# Dziennik ${d}\n\n${section}`;
    }
    this.fs.write(p, text);
    return p;
  }
}

function firstLine(text) {
  const [, body] = parseFrontmatter(text);
  for (const line of splitlines(body)) if (strip(line)) return Array.from(strip(line)).slice(0, 160).join('');
  return '';
}

function snippet(text, idx, width = 70) {
  const start = Math.max(0, idx - width);
  const end = Math.min(text.length, idx + width);
  const s = text.slice(start, end).replace(/\n/g, ' ');
  return (start > 0 ? '…' : '') + strip(s) + (end < text.length ? '…' : '');
}
