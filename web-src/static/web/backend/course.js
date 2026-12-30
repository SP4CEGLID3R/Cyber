// Port cyberquest/course.py — kurs, ekran „Dziś”, tempo, certyfikaty, mapa umiejętności.
import { D } from './data.js';
import { lessonForDay } from './lessons.js';
import { activeDates, entryMinutes, findDay, iterDays, todayDay } from './logic.js';
import { DT, dateAdd, dateDiff, isValidDate, pyRegex, pyRound, toDate } from './py.js';
import { build } from './questions.js';

export const DEFAULT_DAILY_GOAL = 60;
const PACE_DAYS = 28;
export const SEC_PER_REVIEW = 20;
const REVIEW_ROUND = 15;  // jedna runda powtórek; po niej główną kartą jest lekcja, nawet gdy zaległości zostały
const GAP_DAYS = 5;       // po tylu dniach bez nauki „Dziś” wita po przerwie

let areaRe = null;
function areas() {
  if (!areaRe) areaRe = D.C.AREAS.map((a) => ({ ...a, titleRe: pyRegex(a.title), textRe: pyRegex(a.text, 'g') }));
  return areaRe;
}
export const AREAS = () => D.C.AREAS;
export const CERTS = () => D.C.CERTS;

function weekText(week) {
  const parts = [];
  for (const day of week.days || []) {
    const lesson = lessonForDay(day, week);
    if (!lesson) continue;
    parts.push(lesson.goal ?? '');
    for (const sec of lesson.sections || []) parts.push(...(sec.items || []));
    parts.push(...(lesson.remember || []), ...(lesson.defense || []));
  }
  return parts.join(' ').toLowerCase();
}

const weekDefense = (week) => (week.days || []).reduce((a, d) => a + ((lessonForDay(d, week) || {}).defense || []).length, 0);

export const AREA_CACHE = new Map(); // eksport: aplikacja iPhone wczytuje gotowe wyniki (liczenie całego planu trwa sekundy)
export function weekAreas(week) {
  const key = JSON.stringify([week.num ?? null, week.title ?? null, (week.days || []).map((d) => [d.weekday ?? null, d.lesson_md || ''])]);
  if (!AREA_CACHE.has(key)) AREA_CACHE.set(key, computeWeekAreas(week));
  return [...AREA_CACHE.get(key)];
}

function computeWeekAreas(week) {
  const title = (week.title || '').toLowerCase();
  const text = weekText(week);
  const defense = weekDefense(week);
  const out = [];
  for (const a of areas()) {
    a.textRe.lastIndex = 0;
    if (a.titleRe.test(title) || (text.match(a.textRe) || []).length >= a.min_hits) out.push(a.id);
    else if (a.id === 'obrona' && defense >= 3) out.push(a.id);
  }
  return out;
}

// ------------------------------------------------------------ status lekcji ----
export function answered(progress) {
  const out = {};
  for (const a of progress.answers || []) (out[a.day ?? ''] = out[a.day ?? ''] || new Set()).add(a.qid ?? '');
  return out;
}

export function lessonStatus(progress, day) {
  if (day.id in (progress.days_done || {})) return 'done';
  const sd = progress.steps_done || {};
  if ((day.steps || []).some((s) => s.id in sd) || ((progress.lesson_pos || {})[day.id] || {}).pos) return 'doing';
  return 'new';
}

export function utrStatus(total, ans, lesson) {
  if (!total) return 'none';
  if (ans >= total) return 'done';
  if (lesson !== 'done') return 'later';
  return ans ? 'partial' : 'todo';
}

export function dayInfo(stage, week, day, progress, ans) {
  const lesson = lessonForDay(day, week);
  const qs = build(lesson, day.steps || [], day.id);
  const ids = new Set(qs.map((q) => q.id));
  const have = ans[day.id] || new Set();
  let got = 0;
  for (const i of ids) if (have.has(i)) got++;
  const sd = progress.steps_done || {};
  const steps = day.steps || [];
  const st = lessonStatus(progress, day);
  return {
    id: day.id, weekday: day.weekday ?? null, type: day.type ?? null,
    title: (lesson || {}).title || day.title || '',
    minutes: steps.reduce((a, s) => a + (s.minutes || 0), 0),
    steps_total: steps.length, steps_done: steps.filter((s) => s.id in sd).length,
    status: st,
    utr: { total: qs.length, answered: got, status: utrStatus(qs.length, got, st) },
  };
}

// --------------------------------------------------------------- tempo ----
const tsDate = (ts) => { const d = DT.tryParse(String(ts ?? '')); return d ? d.date() : null; };

export function pace(plan, progress, today) {
  const since = dateAdd(today, -PACE_DAYS);
  const recent = Object.values(progress.days_done || {}).filter((ts) => { const d = tsDate(ts); return d && d > since; }).length;
  const total = [...iterDays(plan)].length;
  const done = Object.keys(progress.days_done || {}).length;
  const perWeek = pyRound(recent / (PACE_DAYS / 7), 1);
  const measured = recent >= 3;
  const rate = measured ? perWeek : 7.0;
  const left = Math.max(0, total - done);
  const eta = left ? dateAdd(today, pyRound(left / rate * 7)) : today;
  return { days_per_week: perWeek, measured, rate, left, done, total, pct: total ? done / total : 0.0, eta };
}

function daysBeforeWeek(plan, progress, weekNum) {
  let n = 0;
  for (const [, w, d] of iterDays(plan)) {
    if (Math.trunc(Number(w.num || 0)) >= weekNum) break;
    if (!(d.id in (progress.days_done || {}))) n++;
  }
  return n;
}

export function certs(plan, progress, settings, today, p) {
  const exams = settings.exam_dates || {};
  const weeks = new Set((plan.stages || []).flatMap((s) => (s.weeks || []).map((w) => Math.trunc(Number(w.num || 0)))));
  const out = [];
  for (const c of D.C.CERTS) {
    if (!weeks.has(c.week)) continue;
    const before = daysBeforeWeek(plan, progress, c.week);
    const reach = dateAdd(today, pyRound(before / p.rate * 7));
    let ex = exams[c.id] || '';
    let left = null;
    if (ex) { if (isValidDate(ex)) left = dateDiff(ex, today); else ex = ''; }
    out.push({ ...c, reach, reached: before === 0, exam_date: ex, days_left: left });
  }
  return out;
}

export function minutesToday(progress, timelog, now) {
  const day = now.date();
  const timerMin = (timelog.entries || []).filter((e) => toDate(e.start) === day).reduce((a, e) => a + entryMinutes(e), 0);
  const nRev = (progress.review_log || []).filter((r) => tsDate(r.ts ?? '') === day).length;
  const revMin = nRev * SEC_PER_REVIEW / 60;
  return { timer: pyRound(timerMin), reviews: pyRound(revMin), total: pyRound(timerMin + revMin), review_count: nRev };
}

// --------------------------------------------------------------- kurs ----
export function course(plan, progress, todayId) {
  const ans = answered(progress);
  const stages = [];
  const areaDays = Object.fromEntries(D.C.AREAS.map((a) => [a.id, [0, 0, []]]));
  for (const s of plan.stages || []) {
    const weeks = [];
    for (const w of s.weeks || []) {
      const days = (w.days || []).map((d) => dayInfo(s, w, d, progress, ans));
      const ar = weekAreas(w);
      const dd = days.filter((d) => d.status === 'done').length;
      for (const a of ar) { areaDays[a][0] += dd; areaDays[a][1] += days.length; areaDays[a][2].push(w.num ?? null); }
      weeks.push({ id: w.id, num: w.num ?? null, title: w.title ?? '', can_do: w.can_do ?? '', areas: ar, days, done: dd, total: days.length,
        minutes: days.reduce((a, d) => a + d.minutes, 0), current: (w.days || []).some((d) => d.id === todayId) });
    }
    const nd = weeks.reduce((a, w) => a + w.days.length, 0);
    const sd = weeks.reduce((a, w) => a + w.done, 0);
    stages.push({ id: s.id, num: s.num ?? null, title: s.title ?? '', color: s.color ?? '', boss: s.boss ?? '', weeks, done: sd, total: nd,
      pct: nd ? sd / nd : 0.0, current: weeks.some((w) => w.current) });
  }
  const ars = D.C.AREAS.map((a) => {
    const [done, total, wk] = areaDays[a.id];
    return { id: a.id, label: a.label, icon: a.icon, done, total, weeks: wk, pct: total ? done / total : 0.0 };
  });
  return { stages, areas: ars };
}

// --------------------------------------------------------------- Dziś ----
export function home(plan, progress, timelog, settings, now, reviews, sleep = null) {
  const today = now.date();
  const ans = answered(progress);
  const td = todayDay(plan, progress);
  const cur = td ? dayInfo(...td, progress, ans) : null;
  let last = null;
  const doneMap = progress.days_done || {};
  if (Object.keys(doneMap).length) {
    const order = {};
    let i = 0;
    for (const [, , d] of iterDays(plan)) order[d.id] = i++;
    let lastId = null, best = null;
    for (const k of Object.keys(doneMap)) {
      const key = [String(doneMap[k]), k in order ? order[k] : -1];
      if (best === null || key[0] > best[0] || (key[0] === best[0] && key[1] > best[1])) { best = key; lastId = k; }
    }
    const found = findDay(plan, lastId);
    if (found) {
      last = dayInfo(...found, progress, ans);
      if (!['todo', 'partial'].includes(last.utr.status)) last = null;
    }
  }
  const due = reviews.due || 0, nw = reviews.new || 0;
  const nRev = due + nw;
  const revMin = nRev ? Math.max(1, pyRound(Math.min(nRev, REVIEW_ROUND) * SEC_PER_REVIEW / 60)) : 0;
  const reviewedToday = (progress.review_log || []).filter((r) => tsDate(r.ts ?? '') === today).length;
  const phase = (sleep || {}).phase || '';
  let main;
  if (phase === 'morning' || phase === 'night') main = { kind: phase, count: sleep.count, minutes: sleep.minutes };
  else if (phase === 'evening' && sleep.source === 'today' && !(cur && cur.status === 'doing')) main = { kind: 'evening', count: sleep.count, minutes: sleep.minutes };
  else if (due && (reviewedToday < REVIEW_ROUND || !(cur || last))) main = { kind: 'reviews', due, new: nw, minutes: revMin };
  else if (cur && cur.status === 'doing') main = { kind: 'resume', day: cur };
  else if (last) main = { kind: 'utr', day: last };
  else if (cur) main = { kind: 'lesson', day: cur };
  else main = { kind: 'finished' };

  let items = [];
  if (nRev || reviewedToday) items.push({ kind: 'reviews', label: 'Powtórki', count: nRev, minutes: revMin, done: !nRev });
  if (last && main.kind !== 'utr') {
    const left = last.utr.total - last.utr.answered;
    items.push({ kind: 'utr', label: 'Utrwalenie', day: last, count: left, minutes: Math.max(1, pyRound(left * 40 / 60)), done: false });
  }
  if (cur) {
    items.push({ kind: 'lesson', label: 'Lekcja', day: cur, minutes: cur.minutes, done: false });
    if (cur.utr.total) items.push({ kind: 'utr', label: 'Utrwalenie', day: cur, count: cur.utr.total, minutes: Math.max(1, pyRound(cur.utr.total * 40 / 60)), done: false });
  }
  let weekReview = null;
  if (td && td[2].type === 'notatki') {
    weekReview = { week_id: td[1].id, week_num: td[1].num ?? null, title: td[1].title ?? '' };
    if (items.length < 4) items.push({ kind: 'week', label: 'Powtórka tygodnia', ...weekReview, minutes: 10, done: false });
  }
  items = items.slice(0, 4);
  if (sleep && sleep.from && items.length < 4 && (cur || last) && main.kind !== 'evening') {
    items.push({ kind: 'sleep', label: 'Przed snem', from: sleep.from, minutes: 2, done: sleep.done });
  }

  const p = pace(plan, progress, today);
  const allWeeks = (plan.stages || []).flatMap((s) => s.weeks || []);
  const wi = td ? allWeeks.findIndex((w) => w.id === td[1].id) : -1;
  const wpos = wi >= 0 ? wi + 1 : allWeeks.length;
  const goal = Math.trunc(Number(settings.daily_goal_minutes || DEFAULT_DAILY_GOAL));
  const active = [...activeDates(progress, timelog)].sort();
  const gap = active.length ? dateDiff(today, active[active.length - 1]) : 0;
  return {
    main, sleep, plan: items, week_review: weekReview, gap_days: gap >= GAP_DAYS ? gap : 0,
    goal: { minutes: goal, ...minutesToday(progress, timelog, now) },
    course: { ...p, week_pos: wpos, weeks_total: allWeeks.length, week_num: td ? (td[1].num ?? null) : null,
      certs: certs(plan, progress, settings, today, p) },
  };
}
