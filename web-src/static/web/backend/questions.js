// Port cyberquest/questions.py — pytania do utrwalania lekcji.
import { norm, rstrip, seqRatio, sha1hex, strip } from './py.js';

const KINDS = { otwarte: 'open', zamkniete: 'closed', komenda: 'cmd', zadanie: 'task' };
const SUBKEYS = { wyjasnienie: 'explain', odpowiedz: 'answer', po: 'after', kod: 'code', akceptuj: 'accept', format: 'format' };
const KIND_LABEL = { open: 'otwarte', closed: 'zamknięte', cmd: 'komenda', task: 'zadanie' };
const SUB_LABEL = { answer: 'odpowiedź', accept: 'akceptuj', format: 'format', explain: 'wyjaśnienie', after: 'po' };

const ITEM_RE = /^(\s*)[-*+]\s+(.*)$/u;
const KEY_RE = /^(\p{L}[\p{L}\p{N}_ ]*?)\s*:\s*(.*)$/u;

export class QuestionError extends Error {}

const lenLeading = (s) => s.length - s.replace(/^\s+/u, '').length;

export function parseQuestions(lines) {
  const out = [];
  let q = null;
  let codeIndent = null;
  let codeMin = 0;
  let code = [];
  const endCode = () => {
    if (q !== null && codeIndent !== null) q.code = strip(code.join('\n'), '\n');
    codeIndent = null; code = [];
  };
  for (const raw of lines) {
    const line = rstrip(raw).replace(/\t/g, '    ');
    if (codeIndent !== null) {
      const ind = lenLeading(line);
      if (!line.trim()) { code.push(''); continue; }
      if (codeIndent < 0 && ind > codeMin) codeIndent = ind;
      if (codeIndent >= 0 && ind >= codeIndent) { code.push(line.slice(codeIndent)); continue; }
      endCode();
    }
    if (!strip(line)) continue;
    const m = ITEM_RE.exec(line);
    if (!m) {
      if (q !== null && line.startsWith(' ')) { append(q, strip(line)); continue; }
      throw new QuestionError(`Pytania: nieoczekiwana linia ${pyRepr(strip(line))}`);
    }
    const indent = m[1].length;
    const text = strip(m[2]);
    const km = KEY_RE.exec(text);
    if (indent === 0) {
      const kind = km ? KINDS[norm(km[1])] : null;
      if (!kind) throw new QuestionError(`Pytanie musi zaczynać się od „otwarte:”, „zamknięte:”, „komenda:” albo „zadanie:”: ${pyRepr(text)}`);
      q = { kind, text: strip(km[2]), options: [], correct: [], answer: '', accept: [], explain: '', after: '', code: '', format: '', _last: 'text' };
      out.push(q);
      continue;
    }
    if (q === null) throw new QuestionError(`Pytania: punkt bez pytania ${pyRepr(text)}`);
    const key = km ? SUBKEYS[norm(km[1])] : null;
    if (key === 'code') {
      const val = strip(km[2]);
      if (val === '|' || val === '') { codeIndent = -1; codeMin = indent; code = []; } else q.code = strip(val, '`');
      q._last = null;
    } else if (key === 'accept') {
      q.accept.push(...km[2].split('||').filter((a) => strip(a)).map((a) => strip(strip(a), '`')));
      q._last = null;
    } else if (key) {
      q[key] = strip(km[2]);
      q._last = key;
    } else {
      const ok = text.endsWith('*') && !text.endsWith('\\*');
      const opt = ok ? rstrip(text.slice(0, -1)) : text.split('\\*').join('*');
      if (ok) q.correct.push(q.options.length);
      q.options.push(opt);
      q._last = 'option';
    }
  }
  endCode();
  for (const x of out) { delete x._last; validate(x); }
  return out;
}

function append(q, text) {
  const last = q._last;
  if (last === 'option' && q.options.length) q.options[q.options.length - 1] += ` ${text}`;
  else if (['text', 'answer', 'explain', 'after', 'format'].includes(last)) q[last] = strip(`${q[last]} ${text}`);
}

/** repr() napisu jak w Pythonie (do komunikatów błędów). */
export function pyRepr(s) {
  s = String(s);
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  const body = s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r');
  return quote + (quote === "'" ? body.replace(/'/g, "\\'") : body) + quote;
}

function validate(q) {
  const t = Array.from(q.text).slice(0, 60).join('');
  if (!q.text) throw new QuestionError('Puste pytanie');
  if (q.kind === 'closed') {
    if (q.options.length < 2) throw new QuestionError(`Pytanie zamknięte potrzebuje co najmniej 2 opcji: ${pyRepr(t)}`);
    if (!q.correct.length) throw new QuestionError(`Oznacz poprawną odpowiedź gwiazdką * na końcu: ${pyRepr(t)}`);
  } else if (!q.answer) {
    throw new QuestionError(`Pytanie „${KIND_LABEL[q.kind]}” potrzebuje pola „odpowiedź:”: ${pyRepr(t)}`);
  }
}

export function questionsToMarkdown(questions) {
  const out = [];
  for (const q of questions) {
    out.push(`- ${KIND_LABEL[q.kind]}: ${q.text}`);
    (q.options || []).forEach((o, i) => {
      out.push(`  - ${o.endsWith('*') ? o.split('*').join('\\*') : o}${(q.correct || []).includes(i) ? ' *' : ''}`);
    });
    for (const key of ['answer', 'format', 'explain', 'after']) if (q[key]) out.push(`  - ${SUB_LABEL[key]}: ${q[key]}`);
    if (q.accept && q.accept.length) out.push(`  - akceptuj: ${q.accept.join(' || ')}`);
    if (q.code) {
      out.push('  - kod: |');
      for (const l of q.code.split('\n')) out.push(l ? `      ${l}` : '');
    }
  }
  return out;
}

// ------------------------------------------------------------ pytania dnia ----
export const qid = (dayId, text) => sha1hex(`${dayId}|${norm(text)}`).slice(0, 12);

export function stepForLabel(label, steps) {
  const lab = norm(label || '');
  if (!lab) return null;
  const m = /^krok\s+(\d+)$/u.exec(lab);
  if (m) {
    const i = Number(m[1]) - 1;
    return i >= 0 && i < steps.length ? steps[i].id : null;
  }
  for (const st of steps) if (norm(st.text || '').startsWith(lab)) return st.id;
  return null;
}

export function build(lesson, steps, dayId) {
  if (!lesson) return [];
  const out = [];
  for (const q of lesson.questions || []) {
    out.push({ id: qid(dayId, q.text), day_id: dayId, source: 'pytania', ...q, step_id: stepForLabel(q.after || '', steps) });
  }
  for (const t of lesson.notes || []) {
    out.push({ id: qid(dayId, t), day_id: dayId, source: 'zanotuj', kind: 'note', text: t, options: [], correct: [], answer: '',
      accept: [], explain: '', after: '', code: '', format: '', step_id: null });
  }
  return out;
}

export function interleave(groups) {
  const out = [];
  for (let i = 0; groups.some((g) => i < g.length); i++) for (const g of groups) if (i < g.length) out.push(g[i]);
  return out;
}

// ------------------------------------------------------------ sprawdzanie ----
export function normCmd(s) {
  s = strip(strip(strip(s), '`'));
  s = s.replace(/^\s*(?:\$|#|PS(?: [^>]*)?>|>>>|C:\\[^>]*>)\s+/u, '');
  s = s.replace(/“/g, '"').replace(/”/g, '"').replace(/„/g, '"').replace(/’/g, "'");
  return s.replace(/\s+/gu, ' ').trim();
}

const WIN_CMDS = new Set(['manage-bde', 'powercfg', 'msinfo32', 'ipconfig', 'netstat', 'certutil', 'dir', 'whoami', 'net', 'sc',
  'tasklist', 'systeminfo', 'nslookup', 'ping', 'tracert', 'reg', 'wmic', 'bcdedit', 'diskpart']);
function caseInsensitive(cmd) {
  const first = cmd.split(' ')[0].toLowerCase();
  return /^[a-z]+-[a-z]+$/.test(first) || WIN_CMDS.has(first);
}

export function checkCmd(q, given) {
  const g = normCmd(given);
  if (!g) return false;
  for (const target of [q.answer || '', ...(q.accept || [])]) {
    const t = normCmd(target);
    if (g === t || (g.toLowerCase() === t.toLowerCase() && caseInsensitive(t))) return true;
  }
  return false;
}

export function normTask(s) {
  s = strip(strip(strip(s), "`'\"„”“ "));
  s = s.replace(/^\.\//, '');
  return s.replace(/\s+/gu, ' ').toLowerCase();
}

export function checkTask(q, given) {
  const g = normTask(given);
  return Boolean(g) && [q.answer || '', ...(q.accept || [])].some((t) => g === normTask(t));
}

const COPY_RE = /[`*_[\]()>#-]/g;
export function copied(answer, sources) {
  const a = norm(answer.replace(COPY_RE, ' '));
  if (Array.from(a).length < 12) return false;
  for (const src of sources) {
    const s = norm(String(src).replace(COPY_RE, ' '));
    if (!s) continue;
    if (s.includes(a) && Array.from(a).length >= 30) return true;
    if (seqRatio(a, s) >= 0.8) return true;
  }
  return false;
}

// ------------------------------------------------------------ notatka ----
const HEAD_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/u;
const headingKey = (t) => rstrip(norm(t.replace(/[`*_]/g, '')), ' ?.:');
const isFence = (l) => l.replace(/^\s+/u, '').startsWith('```');

export function readAnswer(body, heading) {
  const lines = body.split('\n');
  const key = headingKey(heading);
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isFence(l)) inCode = !inCode;
    const m = inCode ? null : HEAD_RE.exec(l);
    if (m && headingKey(m[2]) === key) {
      const end = sectionEnd(lines, i + 1, m[1].length);
      return strip(strip(lines.slice(i + 1, end).join('\n'), '\n'));
    }
  }
  return null;
}

function sectionEnd(lines, start, lvl) {
  let inCode = false;
  for (let j = start; j < lines.length; j++) {
    if (isFence(lines[j])) { inCode = !inCode; continue; }
    const m = inCode ? null : HEAD_RE.exec(lines[j]);
    if (m && m[1].length <= lvl) return j;
  }
  return lines.length;
}

export function upsertAnswer(body, section, heading, text) {
  text = strip(text);
  const lines = strip(body) ? rstrip(body, '\n').split('\n') : [];
  const key = headingKey(heading);
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isFence(l)) inCode = !inCode;
    const m = inCode ? null : HEAD_RE.exec(l);
    if (m && headingKey(m[2]) === key) {
      const end = sectionEnd(lines, i + 1, m[1].length);
      return tidy([...lines.slice(0, i + 1), '', text, '', ...lines.slice(end)]);
    }
  }
  const block = [`### ${heading}`, '', text, ''];
  const skey = headingKey(section);
  inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isFence(l)) inCode = !inCode;
    const m = inCode ? null : HEAD_RE.exec(l);
    if (m && m[1].length <= 2 && headingKey(m[2]) === skey) {
      let end = sectionEnd(lines, i + 1, m[1].length);
      while (end > i + 1 && !strip(lines[end - 1])) end--;
      return tidy([...lines.slice(0, end), '', ...block, ...lines.slice(end)]);
    }
  }
  const sep = lines.length ? [''] : [];
  return tidy([...lines, ...sep, `## ${section}`, '', ...block]);
}

function tidy(lines) {
  const out = [];
  for (const l of lines) {
    if (!strip(l) && out.length && !strip(out[out.length - 1])) continue;
    out.push(rstrip(l));
  }
  while (out.length && !strip(out[0])) out.shift();
  return `${rstrip(out.join('\n'), '\n')}\n`;
}
