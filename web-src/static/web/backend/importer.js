// Port cyberquest/importer.py, plan_gen.py (szablony) i migrations.py (zmiany adresów).
import { D } from './data.js';
import { deepcopy, hexId, pyInt, pyFloat, pyRound, rstrip, splitlines, strip } from './py.js';
import { pyRepr } from './questions.js';

export class ImportError_ extends Error {}

// ------------------------------------------------------------- plan_gen ----
export const newId = (prefix = 'x') => `${prefix}${hexId(10)}`;
const step_ = (sid, text, minutes, type, link = '', note = '') => ({ id: sid, text, minutes, type, link, note, what: '' });

export function sessionSteps(prefix, weekday, dayType, minutes) {
  let raw;
  if (dayType === 'notatki') {
    raw = [['Porządkowanie notatek tygodnia', 20, 'blok'], ['Quiz z AI z notatek tygodnia', 15, 'blok'],
      ['Film / luźna nauka', 20, 'blok'], ['Dziennik + commit', 5, 'dziennik']];
  } else if (minutes >= 120) {
    raw = [['Rozgrzewka', 5, 'rozgrzewka'], ['Blok 1', 25, 'blok'], ['Przerwa', 5, 'przerwa'],
      ['Blok 2', 25, 'blok'], ['Przerwa', 5, 'przerwa'], ['Blok 3', 25, 'blok'],
      ['Przerwa', 5, 'przerwa'], ['Blok 4', 15, 'blok'], ['Dziennik + commit', 10, 'dziennik']];
    if (weekday === 'ndz') raw.push(['Plan następnego tygodnia', 10, 'zadanie']);
  } else {
    raw = [['Rozgrzewka', 5, 'rozgrzewka'], ['Blok 1', 25, 'blok'], ['Przerwa', 5, 'przerwa'],
      ['Blok 2', 20, 'blok'], ['Dziennik + commit', 5, 'dziennik']];
  }
  return raw.map(([t, m, ty], i) => step_(`${prefix}-k${i + 1}`, t, m, ty));
}

export const dayTitle = (weekday, dayType, topic) => `${D.C.DAY_TYPES[dayType].label} — ${topic}`;

export function stepHint(dayType, topic, step) {
  const typ = step.type;
  const text = (step.text || '').toLowerCase();
  const ideas = D.C.TOPIC_IDEAS[topic] || {};
  if (typ === 'rozgrzewka') return 'Np. przejrzyj wczorajszy dziennik i 3 fiszki / komendy z poprzedniej sesji';
  if (typ === 'dziennik') return 'Np. wypełnij dziennik i zrób commit notatek';
  if (typ === 'przerwa') return 'Wstań, woda, rozciąganie — bez telefonu';
  if (dayType === 'notatki') {
    if (text.includes('quiz')) return `Np. kliknij „Quiz” i odpowiedz na 5 pytań o: ${topic}`;
    if (text.includes('film')) return `Np. film IppSec / John Hammond / NetworkChuck o: ${topic}`;
    return `Np. uporządkuj notatki tygodnia i dopisz pojęcia z tematu: ${topic}`;
  }
  if (dayType === 'prep') return 'Np. zrób to zadanie i zanotuj, co poszło nie tak';
  const idea = ideas[dayType];
  if (idea) return `Np. ${idea}`;
  return `Np. konkretne ćwiczenie z tematu: ${topic}`;
}

export function templateDay(weekday, dayType, topic) {
  const did = newId('d');
  const minutes = ['maszyna', 'portfolio'].includes(dayType) ? 120 : 60;
  const steps = dayType !== 'prep' ? sessionSteps(did, weekday || 'pon', dayType, minutes) : [];
  for (const s of steps) s.id = newId('k');
  return { id: did, weekday, type: dayType, title: dayType in D.C.DAY_TYPES ? dayTitle(weekday, dayType, topic) : topic, steps };
}

export function templateWeek(num, topic) {
  return { id: newId('t'), num, title: topic, can_do: D.C.CAN_DO[topic] || '', days: D.C.RHYTHM.map(([w, t]) => templateDay(w, t, topic)) };
}

// ------------------------------------------------------------ migracje ----
export function migratePlan(plan) {
  const notes = [];
  if (Math.trunc(Number(plan.version ?? 1)) < D.C.PLAN_VERSION) {
    notes.push('Plan jest w starszej wersji — przenieś dane przez aplikację lokalną, która go zaktualizuje.');
  }
  let n = 0;
  const items = [...(plan.always_materials || [])];
  for (const s of plan.stages || []) {
    items.push(...(s.materials || []));
    for (const w of s.weeks || []) for (const d of w.days || []) items.push(...(d.steps || []));
  }
  for (const it of items) {
    for (const key of ['url', 'link']) if (it[key] in D.C.URL_RENAMES) { it[key] = D.C.URL_RENAMES[it[key]]; n++; }
  }
  if (n) notes.push(`Zaktualizowano adresy linków, które zmieniły się u źródła (${n})`);
  return notes;
}

// ------------------------------------------------------------ import ----
const WEEK_RE = /^##\s+Tydzie[ńn]\s+(\d+)\s*(?:[:—–-]\s*(.*))?$/iu;
const DAY_RE = /^###\s+(\S+?)\.?\s*(?:[:—–-]\s*(.*))?$/u;
const STEP_RE = /^[-*+]\s+\[( |x|X)\]\s+(.*)$/u;
const MIN_RE = /\((\d+(?:[.,]\d+)?)\s*min\.?\)/u;
const MDLINK_RE = /\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/u;
const BRLINK_RE = /\[(https?:\/\/[^\]\s]+)\]/u;
const URL_RE = /(?<![([])(https?:\/\/\S+)/u;
const TYPE_RE = /\{(rozgrzewka|blok|przerwa|dziennik|zadanie)\}/iu;

export function guessStepType(text) {
  const t = text.toLowerCase();
  for (const k of ['rozgrzewka', 'przerwa', 'dziennik', 'blok']) if (t.startsWith(k)) return k;
  return 'zadanie';
}

export function guessDayType(title) {
  const t = title.toLowerCase();
  for (const [key, meta] of Object.entries(D.C.DAY_TYPES)) if (t.includes(meta.label.toLowerCase().split(/\s+/)[0])) return key;
  return null;
}

const cut = (s, m) => s.slice(0, m.index) + s.slice(m.index + m[0].length);

export function parseStepLine(body) {
  let link = '';
  let m = MDLINK_RE.exec(body);
  if (m) { link = m[2]; body = cut(body, m); } else {
    m = BRLINK_RE.exec(body);
    if (m) { link = m[1]; body = cut(body, m); } else {
      m = URL_RE.exec(body);
      if (m) { link = m[1]; body = cut(body, m); }
    }
  }
  let minutes = 0;
  m = MIN_RE.exec(body);
  if (m) { minutes = pyRound(pyFloat(m[1].replace(',', '.'))); body = cut(body, m); }
  let typ = null;
  m = TYPE_RE.exec(body);
  if (m) { typ = m[1].toLowerCase(); body = cut(body, m); }
  const text = strip(rstrip(strip(body.replace(/\s{2,}/gu, ' ')), '—–-:'));
  if (!text) throw new ImportError_('Pusty krok');
  return { text, minutes, link, type: typ || guessStepType(text), note: '', what: '' };
}

export function parseMarkdown(text) {
  const weeks = [];
  let week = null, day = null, step = null, other = false;
  splitlines(text).forEach((raw, i) => {
    const lineno = i + 1;
    const line = rstrip(raw);
    if (!strip(line)) return;
    const stripped = strip(line);
    let m = WEEK_RE.exec(stripped);
    if (m) {
      week = { num: Number(m[1]), title: strip(m[2] || ''), days: [] };
      weeks.push(week); day = step = null; other = false;
      return;
    }
    if (/^#{1,2}\s/u.test(stripped)) { week = day = step = null; other = true; return; }
    m = DAY_RE.exec(stripped);
    if (m && stripped.startsWith('### ')) {
      if (week === null && other) return;
      if (week === null) throw new ImportError_(`Linia ${lineno}: dzień bez nagłówka „## Tydzień N”`);
      const key = D.C.WEEKDAY_ALIASES[rstrip(m[1].toLowerCase(), ':.')];
      if (!key) throw new ImportError_(`Linia ${lineno}: nieznany dzień tygodnia „${m[1]}”`);
      day = { weekday: key, title: strip(m[2] || ''), steps: [], done: [] };
      week.days.push(day); step = null;
      return;
    }
    m = STEP_RE.exec(stripped);
    if (m && !(raw.startsWith('  ') || raw.startsWith('\t'))) {
      if (day === null && other) return;
      if (day === null) throw new ImportError_(`Linia ${lineno}: krok poza dniem (brak „### Pon” itp.)`);
      try { step = parseStepLine(m[2]); } catch (e) {
        if (e instanceof ImportError_) throw new ImportError_(`Linia ${lineno}: pusty krok`);
        throw e;
      }
      step._done = m[1].toLowerCase() === 'x';
      day.steps.push(step);
      return;
    }
    if (step !== null && (raw.startsWith('  ') || raw.startsWith('\t') || raw.startsWith('>'))) {
      let note = strip(stripped.replace(/^>+/, ''));
      const mw = /^co (?:konkretnie )?robię\s*:\s*(.*)$/iu.exec(note);
      if (mw) { step.what = strip(mw[1]); return; }
      note = note.replace(/^(notatka|note)\s*:\s*/iu, '');
      step.note = strip(`${step.note}\n${note}`);
      return;
    }
    if (stripped.startsWith('#')) return;
    const low = stripped.toLowerCase();
    if (week !== null && day === null && (low.startsWith('umiem po tygodniu') || low.startsWith('**umiem po tygodniu'))) {
      const k = stripped.indexOf(':');
      week.can_do = k >= 0 ? strip(strip(strip(stripped.slice(k + 1)), '*')) : '';
    }
  });
  if (!weeks.length) throw new ImportError_('Nie znaleziono nagłówka „## Tydzień N”');
  return weeks;
}

function normalizeJsonWeek(w) {
  if (!w || typeof w !== 'object' || !('num' in w)) throw new ImportError_('Tydzień w JSON musi mieć pole „num”');
  const days = [];
  for (const d of w.days || []) {
    const key = D.C.WEEKDAY_ALIASES[String(d.weekday ?? '').toLowerCase()];
    if (!key) throw new ImportError_(`Nieznany dzień tygodnia: ${d.weekday === undefined || d.weekday === null ? 'None' : pyRepr(d.weekday)}`);
    const steps = [];
    for (const s of d.steps || []) {
      let st;
      if (typeof s === 'string') st = parseStepLine(s);
      else {
        if (!strip(String(s.text ?? ''))) throw new ImportError_('Krok bez tekstu');
        st = { text: strip(String(s.text)), minutes: pyInt(s.minutes || 0), link: s.link || '',
          type: D.C.STEP_TYPES.includes(s.type) ? s.type : guessStepType(String(s.text)), note: s.note || '', what: s.what || '' };
        st._done = Boolean(s.done);
      }
      steps.push(st);
    }
    days.push({ weekday: key, title: d.title ?? '', type: d.type ?? null, steps });
  }
  return { num: pyInt(w.num), title: w.title ?? '', can_do: w.can_do ?? null, days };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function parseJson(data) {
  if (isObj(data) && 'stages' in data) { validatePlan(data); return { kind: 'plan', plan: data }; }
  if (isObj(data) && 'weeks' in data) data = data.weeks;
  if (isObj(data)) data = [data];
  if (!Array.isArray(data) || !data.length) throw new ImportError_('Oczekiwano planu ({"stages": …}) albo tygodnia/listy tygodni');
  return { kind: 'weeks', weeks: data.map(normalizeJsonWeek) };
}

export function validatePlan(plan) {
  if (!isObj(plan) || !Array.isArray(plan.stages)) throw new ImportError_('Plan musi mieć listę „stages”');
  const seen = new Set();
  const checkId = (obj, what) => {
    if (!isObj(obj)) throw new ImportError_(`Nieprawidłowy element: ${what}`);
    const i = obj.id;
    if (!i || typeof i !== 'string') throw new ImportError_(`Brak id w elemencie: ${what}`);
    if (seen.has(i)) throw new ImportError_(`Powtórzone id: ${i}`);
    seen.add(i);
  };
  const def = (o, k, v) => { if (!(k in o)) o[k] = v; return o[k]; };
  for (const s of plan.stages) {
    checkId(s, 'etap');
    for (const q of def(s, 'exam', [])) checkId(q, 'sprawdzian');
    def(s, 'materials', []);
    for (const w of def(s, 'weeks', [])) {
      checkId(w, 'tydzień');
      for (const d of def(w, 'days', [])) {
        checkId(d, 'dzień');
        for (const st of def(d, 'steps', [])) {
          checkId(st, 'krok');
          try { st.minutes = Math.max(0, pyInt(st.minutes || 0)); } catch (_) { throw new ImportError_(`Nieprawidłowe minuty w kroku ${st.id}`); }
          if (!D.C.STEP_TYPES.includes(st.type)) st.type = 'blok';
          for (const k of ['text', 'link', 'note', 'what']) def(st, k, '');
        }
      }
    }
  }
  def(plan, 'always_materials', []);
}

export function ensureIds(plan) {
  const def = (o, k, f) => { if (!(k in o)) o[k] = f(); };
  for (const s of plan.stages || []) {
    def(s, 'id', () => newId('e'));
    for (const q of s.exam || []) def(q, 'id', () => newId('q'));
    for (const w of s.weeks || []) {
      def(w, 'id', () => newId('t'));
      for (const d of w.days || []) {
        def(d, 'id', () => newId('d'));
        for (const st of d.steps || []) def(st, 'id', () => newId('k'));
      }
    }
  }
  return plan;
}

function findWeek(plan, num) {
  for (const s of plan.stages || []) for (const w of s.weeks || []) if (w.num === num) return [s, w];
  return null;
}

export function applyWeeks(plan, weeks) {
  plan = deepcopy(plan);
  const summary = [], doneSteps = [];
  const WD = D.C.WEEKDAYS;
  for (const wk of weeks) {
    let found = findWeek(plan, wk.num);
    let created = false, stage, week;
    if (!found) {
      if (!plan.stages.length) throw new ImportError_('Plan nie ma etapów');
      stage = plan.stages[plan.stages.length - 1];
      week = { id: newId('t'), num: wk.num, title: wk.title || `Tydzień ${wk.num}`, can_do: '', days: [] };
      stage.weeks.push(week);
      stage.weeks.sort((a, b) => (a.num ?? 0) - (b.num ?? 0));
      created = true;
    } else [stage, week] = found;
    if (wk.title) week.title = wk.title;
    if (wk.can_do) week.can_do = wk.can_do;
    let nsteps = 0;
    for (const dd of wk.days) {
      let day = week.days.find((d) => d.weekday === dd.weekday) || null;
      if (day === null) {
        day = { id: newId('d'), weekday: dd.weekday, type: dd.type || guessDayType(dd.title || '') || 'lab',
          title: dd.title || D.C.WEEKDAY_LABELS[dd.weekday], steps: [] };
        week.days.push(day);
        const ix = (d) => (WD.includes(d.weekday) ? WD.indexOf(d.weekday) : 9);
        week.days.sort((a, b) => ix(a) - ix(b));
      }
      if (dd.title) {
        day.title = dd.title;
        const gt = dd.type || guessDayType(dd.title);
        if (gt) day.type = gt;
      }
      const newSteps = [];
      for (const st of dd.steps) {
        const s2 = Object.fromEntries(Object.entries(st).filter(([k]) => !k.startsWith('_')));
        s2.id = newId('k');
        if (st._done) doneSteps.push(s2.id);
        newSteps.push(s2);
      }
      day.steps = newSteps;
      nsteps += newSteps.length;
    }
    summary.push({ num: wk.num, title: week.title, days: wk.days.length, steps: nsteps, created, stage: stage.title ?? null });
  }
  return { plan, summary, done_steps: doneSteps };
}

// ------------------------------------------------------------- eksport ----
export function exportMarkdown(plan, progress = null) {
  const done = (progress || {}).steps_done || {};
  const examDone = (progress || {}).exam_done || {};
  const out = ['# Cyber Quest — plan nauki', ''];
  if ((plan.always_materials || []).length) {
    out.push('Materiały zawsze pod ręką:');
    for (const m of plan.always_materials) out.push(`- [${m.title || m.url}](${m.url})`);
    out.push('');
  }
  for (const s of plan.stages || []) {
    out.push(`# Etap ${s.num ?? 'None'}: ${s.title ?? ''}`, '');
    if ((s.materials || []).length) {
      out.push('Materiały:');
      for (const m of s.materials) out.push(`- [${m.title || m.url}](${m.url})${m.paid ? ' 💰 płatne' : ''}`);
      out.push('');
    }
    if ((s.exam || []).length) {
      out.push(`Sprawdzian (boss: ${s.boss ?? ''}):`);
      for (const q of s.exam) out.push(`- [${q.id in examDone ? 'x' : ' '}] ${q.text}`);
      out.push('');
    }
    for (const w of s.weeks || []) {
      out.push(`## Tydzień ${w.num ?? 'None'}: ${w.title ?? ''}`);
      if (w.can_do) out.push(`Umiem po tygodniu: ${w.can_do}`);
      out.push('');
      for (const d of w.days || []) {
        const label = D.C.WEEKDAY_LABELS[d.weekday] ?? (d.weekday || 'Dzień');
        out.push(`### ${label} — ${d.title ?? ''}`);
        for (const st of d.steps || []) {
          let line = `- [${st.id in done ? 'x' : ' '}] ${st.text} (${st.minutes ?? 0} min)`;
          if (st.type && st.type !== guessStepType(st.text)) line += ` {${st.type}}`;
          if (st.link) line += ` [${st.link}]`;
          out.push(line);
          for (const nl of splitlines(st.note || '')) out.push(`  notatka: ${nl}`);
          if (st.what) out.push(`  co robię: ${st.what}`);
        }
        out.push('');
      }
    }
  }
  return `${rstrip(out.join('\n'))}\n`;
}
