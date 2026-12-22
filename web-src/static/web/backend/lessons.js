// Port cyberquest/lessons.py (część potrzebna w czasie działania; parsowanie biblioteki robi tools/build_web.py).
import { D } from './data.js';
import { deepcopy, norm, rstrip, splitlines, strip } from './py.js';
import { QuestionError, parseQuestions, pyRepr, questionsToMarkdown } from './questions.js';

const SECTION_RE = /^###\s+(.+?)\s*$/u;
const ITEM_RE = /^(?:[-*+]|\p{Nd}+[.)])\s+(.*)$/u;
const RES_RE = /^(?:([\p{L}\p{N}_][\p{L}\p{N}_ąćęłńóśźż]*)\s*:\s*)?(.+?)\s*\|\s*(\S+)\s*$/iu;

const SPECIAL = { 'źródła': 'resources', zrodla: 'resources', 'zapamiętaj': 'remember', zapamietaj: 'remember',
  zanotuj: 'notes', umiesz: 'goals', 'po tej lekcji umiesz': 'goals', 'pojęcia': 'concepts',
  pojecia: 'concepts', 'kluczowe pojecia': 'concepts', pytania: 'questions',
  podpowiedzi: 'hints', omowienie: 'debrief', obrona: 'defense', 'jak sie bronic': 'defense' };
const HINT_LEVELS = { kierunek: 'kierunek', narzedzie: 'narzędzie', technika: 'narzędzie', komenda: 'komenda', rozwiazanie: 'rozwiązanie' };
const RESOURCE_KINDS = new Set(['film', 'lab', 'ćwiczenie', 'artykuł', 'kurs', 'narzędzie', 'książka', 'docs', 'ctf', 'blog',
  'strona', 'podcast', 'wideo']);

export class LessonError extends Error {}

export const newDay = (title = '') => ({ title, goal: '', sections: [], resources: [], remember: [], notes: [],
  goals: [], concepts: [], questions: [], hints: [], debrief: [], defense: [] });

export function parseResource(text) {
  const m = RES_RE.exec(strip(text));
  if (!m || !m[3].startsWith('http')) throw new LessonError(`Źródło musi mieć format „rodzaj: tytuł | https://…”: ${pyRepr(text)}`);
  let kind = (m[1] || 'strona').toLowerCase();
  let title = strip(m[2]);
  if (!RESOURCE_KINDS.has(kind)) { title = `${m[1]}: ${title}`; kind = 'strona'; }
  const paid = title.includes('💰');
  return { kind, title: strip(title.split('💰').join('')), url: m[3], paid };
}

export function parseDayBody(lines, day) {
  let section = null, special = null, last = null;
  const qlines = [], hlines = [];
  for (const raw of lines) {
    const line = rstrip(raw);
    const st = strip(line);
    const m = SECTION_RE.exec(st);
    if (special === 'questions' && !m) { qlines.push(line); continue; }
    if (special === 'hints' && !m) { hlines.push(line); continue; }
    if (!strip(line)) continue;
    if (m) {
      const label = strip(m[1]);
      const key = SPECIAL[norm(label)] || SPECIAL[label.toLowerCase()];
      if (key) { special = key; section = null; } else {
        special = null;
        section = { label, items: [] };
        day.sections.push(section);
      }
      last = null;
      continue;
    }
    if (section === null && special === null) {
      if (st.toLowerCase().startsWith('cel:')) { day.goal = strip(st.slice(4)); continue; }
      throw new LessonError(`Tekst poza sekcją: ${pyRepr(st)}`);
    }
    const im = ITEM_RE.exec(st);
    if (im) {
      const text = strip(im[1]);
      if (special === 'resources') { day.resources.push(parseResource(text)); last = null; } else if (special) {
        day[special].push(text); last = day[special];
      } else { section.items.push(text); last = section.items; }
    } else if (last !== null && (raw.startsWith(' ') || raw.startsWith('\t'))) {
      last[last.length - 1] = `${last[last.length - 1]} ${st}`;
    } else if (section !== null) {
      section.items.push(st); last = section.items;
    } else throw new LessonError(`Nieoczekiwana linia: ${pyRepr(st)}`);
  }
  if (hlines.length) day.hints = parseHints(hlines);
  if (qlines.length) {
    try { day.questions = parseQuestions(qlines); } catch (e) {
      if (e instanceof QuestionError) throw new LessonError(e.message);
      throw e;
    }
  }
  return day;
}

export function parseHints(lines) {
  const out = [];
  let cur = null;
  for (const raw of lines) {
    if (!strip(raw)) continue;
    const m = /^(\s*)[-*+]\s+(.*)$/u.exec(raw.replace(/\t/g, '    '));
    if (!m) {
      if (cur && cur.levels.length && raw.startsWith(' ')) { cur.levels[cur.levels.length - 1].text += ` ${strip(raw)}`; continue; }
      throw new LessonError(`Podpowiedzi: nieoczekiwana linia ${pyRepr(strip(raw))}`);
    }
    const indent = m[1].length;
    const text = strip(m[2]);
    if (indent === 0) { cur = { label: rstrip(text, ':'), levels: [] }; out.push(cur); continue; }
    if (cur === null) throw new LessonError(`Podpowiedzi: poziom bez kroku ${pyRepr(text)}`);
    const i = text.indexOf(':');
    const k = i >= 0 ? text.slice(0, i) : text;
    const v = i >= 0 ? text.slice(i + 1) : '';
    const level = HINT_LEVELS[norm(k)];
    if (!level || !strip(v)) throw new LessonError(`Podpowiedź musi zaczynać się od „kierunek:”, „narzędzie:”, „komenda:” albo „rozwiązanie:”: ${pyRepr(text)}`);
    cur.levels.push({ level, text: strip(v) });
  }
  for (const h of out) if (!h.levels.length) throw new LessonError(`Podpowiedzi dla „${h.label}” są puste`);
  return out;
}

export function titlesMatch(a, b) {
  const na = norm(a), nb = norm(b);
  if (na === nb || na.startsWith(nb) || nb.startsWith(na)) return true;
  const words = (t) => new Set(norm(t.split(/[—–-]/)[0]).split(/[^\p{L}\p{N}_ąćęłńóśźż]+/u).filter((w) => Array.from(w).length > 3));
  const wa = words(a), wb = words(b);
  if (!wa.size || !wb.size) return na === nb;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / Math.min(wa.size, wb.size) >= 0.5;
}

export function defaultLesson(weekNum, weekTitle, weekday) {
  const meta = D.lessons.weeks[String(weekNum)];
  if (!meta) return null;
  if (weekTitle && !titlesMatch(meta.title, weekTitle)) return null;
  const day = D.lessons.days[`${weekNum}|${weekday}`];
  return day ? deepcopy(day) : null;
}

const SPILL_NOTE = '**Dalsza część.** Masz siłę? Idź dalej. Jeśli nie, na dziś wystarczy, a resztę dokończ w sobotę.';

// Blok bez własnego kroku (np. „Blok 3” w dniu z dwoma blokami) trafia na koniec ostatniego bloku.
export function matchSections(lesson, steps) {
  const out = {};
  let lastBlock = null, spilled = false;
  for (const sec of lesson.sections || []) {
    const label = norm(sec.label);
    let target = null;
    const m = /^krok\s+(\d+)$/u.exec(label);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < steps.length) target = steps[i];
    } else {
      for (const st of steps) {
        if (st.id in out) continue;
        if (norm(st.text || '').startsWith(label)) { target = st; break; }
      }
    }
    if (target !== null) {
      (out[target.id] = out[target.id] || []).push(...sec.items);
      if (label.startsWith('blok')) lastBlock = target.id;
    } else if (label.startsWith('blok') && lastBlock !== null) {
      if (!spilled) { out[lastBlock].push(SPILL_NOTE); spilled = true; }
      out[lastBlock].push(...sec.items);
    }
  }
  return out;
}

const weekNumOf = (week) => Math.trunc(Number(week.num || 0));

export function lessonForDay(day, week) {
  if (day.lesson_md) {
    try {
      const lesson = parseDayBody(splitlines(day.lesson_md), newDay(day.title ?? ''));
      lesson.custom = true;
      return lesson;
    } catch (e) {
      if (e instanceof LessonError) return null;
      throw e;
    }
  }
  const lesson = defaultLesson(weekNumOf(week), week.title ?? '', day.weekday || '');
  if (lesson) lesson.custom = false;
  return lesson;
}

export function lessonToMarkdown(lesson) {
  const out = [];
  if (lesson.goal) out.push(`cel: ${lesson.goal}`);
  for (const sec of lesson.sections || []) {
    out.push(`\n### ${sec.label}`);
    sec.items.forEach((t, i) => out.push(`${i + 1}. ${t}`));
  }
  if ((lesson.resources || []).length) {
    out.push('\n### Źródła');
    for (const r of lesson.resources) out.push(`- ${r.kind}: ${r.title}${r.paid ? ' 💰' : ''} | ${r.url}`);
  }
  for (const [key, label] of [['remember', 'Zapamiętaj'], ['notes', 'Zanotuj'], ['goals', 'Umiesz'], ['concepts', 'Pojęcia'],
    ['debrief', 'Omówienie'], ['defense', 'Obrona']]) {
    if ((lesson[key] || []).length) { out.push(`\n### ${label}`); for (const t of lesson[key]) out.push(`- ${t}`); }
  }
  if ((lesson.hints || []).length) {
    out.push('\n### Podpowiedzi');
    for (const h of lesson.hints) { out.push(`- ${h.label}`); for (const lv of h.levels) out.push(`  - ${lv.level}: ${lv.text}`); }
  }
  if ((lesson.questions || []).length) { out.push('\n### Pytania'); out.push(...questionsToMarkdown(lesson.questions)); }
  return `${strip(out.join('\n'))}\n`;
}

export function weekRemember(weekNum, weekTitle) {
  const out = [];
  for (const wd of ['pon', 'wt', 'sr', 'czw', 'sob']) {
    const l = defaultLesson(weekNum, weekTitle, wd);
    if (l) out.push(...(l.remember || []));
  }
  return out;
}
