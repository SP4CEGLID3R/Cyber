// Port cyberquest/logic.py — „Dziś”, XP, poziomy, seria, odznaki, statystyki.
import { D } from './data.js';
import { DT, dateAdd, deepcopy, pyRound, toDate, weekStart } from './py.js';
import { activeDays as sleepDays } from './sleep.js';
import * as srs from './srs.js';

export const iso = (dt) => dt.iso();
export const parseDt = (s) => DT.parse(s);

// ---------------------------------------------------------- struktury ----
export const defaultPortfolio = () => deepcopy(D.C.DEFAULT_PORTFOLIO);
export const emptyProgress = () => ({
  steps_done: {}, days_done: {}, exam_done: {}, bosses_defeated: {}, loot: {},
  notes_created: [], journal: [], badges: {}, pauses: [], commits: 0,
  portfolio: defaultPortfolio(), lesson_pos: {}, answers: [], srs: {}, review_log: [],
  sleep: {},
});
export const emptyTimelog = () => ({ active: null, entries: [] });
export const defaultSettings = () => deepcopy(D.C.DEFAULT_SETTINGS);

export function ensureProgress(p) {
  for (const [k, v] of Object.entries(emptyProgress())) if (!(k in p)) p[k] = v;
  srs.seedFromAnswers(p);
  return p;
}

export function ensureSettings(s) {
  for (const [k, v] of Object.entries(defaultSettings())) if (!(k in s)) s[k] = v;
  if ((s.ui_version ?? 1) < 2) {
    if (s.font_size === 16) s.font_size = 17;
    s.ui_version = 2;
  }
  s.font_size = Math.min(22, Math.max(16, Math.trunc(Number(s.font_size || 17))));
  if (!['dark', 'light', 'system'].includes(s.theme)) s.theme = 'dark';
  return s;
}

// ---------------------------------------------------------- iteracja ----
export function* iterDays(plan) {
  for (const stage of plan.stages || []) for (const week of stage.weeks || []) for (const day of week.days || []) yield [stage, week, day];
}
export function findDay(plan, dayId) {
  for (const t of iterDays(plan)) if (t[2].id === dayId) return t;
  return null;
}
export function findStep(plan, stepId) {
  for (const [s, w, d] of iterDays(plan)) for (const st of d.steps || []) if (st.id === stepId) return [s, w, d, st];
  return null;
}
export const isDayDone = (progress, day) => day.id in (progress.days_done || {});
export function todayDay(plan, progress) {
  for (const t of iterDays(plan)) if (!isDayDone(progress, t[2])) return t;
  return null;
}
export const dayRef = (stage, week, day) => ({
  day_id: day.id, week_id: week.id, stage_id: stage.id, day_type: day.type ?? '', stage_color: stage.color ?? '',
  week_num: week.num ?? null, stage_num: stage.num ?? null, day_title: day.title ?? '', topic: week.title ?? '',
});

// ------------------------------------------------------- postęp kroków ----
export const defaultRng = { random: () => Math.random() };

export function rollLoot(rng) {
  if (rng.random() >= D.C.LOOT_CHANCE) return null;
  const table = D.C.LOOT_TABLE;
  const cum = [];
  let acc = 0;
  for (const row of table) { acc += row[3]; cum.push(acc); }
  const x = rng.random() * acc;
  let lo = 0, hi = table.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (x < cum[mid]) hi = mid; else lo = mid + 1; } // bisect_right
  const [name, rarity, xp] = table[lo];
  return { name, rarity, xp };
}

export function setStepDone(plan, progress, stepId, done, now, rng = null) {
  const found = findStep(plan, stepId);
  if (!found) throw new KeyErr(stepId);
  const day = found[2];
  const res = { day_completed: false, day_uncompleted: false, loot: null, day_id: day.id };
  progress.steps_done = progress.steps_done || {};
  const sd = progress.steps_done;
  if (done) {
    if (!(stepId in sd)) {
      sd[stepId] = iso(now);
      progress.loot = progress.loot || {};
      if (!(stepId in progress.loot) && !D.C.NO_LOOT_STEPS.includes(found[3].type)) {
        const loot = rollLoot(rng || defaultRng);
        if (loot) { loot.ts = iso(now); progress.loot[stepId] = loot; res.loot = loot; }
      }
    }
    if ((day.steps || []).every((s) => s.id in sd) && !(day.id in progress.days_done)) {
      progress.days_done[day.id] = iso(now);
      res.day_completed = true;
    }
  } else {
    delete sd[stepId];
    if (day.id in progress.days_done) { delete progress.days_done[day.id]; res.day_uncompleted = true; }
  }
  return res;
}

export class KeyErr extends Error {}

export function setDayDone(plan, progress, dayId, done, now) {
  if (!findDay(plan, dayId)) throw new KeyErr(dayId);
  progress.days_done = progress.days_done || {};
  const dd = progress.days_done;
  if (done && !(dayId in dd)) { dd[dayId] = iso(now); return true; }
  if (!done) delete dd[dayId];
  return false;
}

export function setExamDone(plan, progress, itemId, done, now) {
  const stage = (plan.stages || []).find((s) => (s.exam || []).some((q) => q.id === itemId));
  if (!stage) throw new KeyErr(itemId);
  progress.exam_done = progress.exam_done || {};
  const ed = progress.exam_done;
  const res = { boss_defeated: false, stage_id: stage.id };
  if (done) { if (!(itemId in ed)) ed[itemId] = iso(now); } else delete ed[itemId];
  const items = stage.exam || [];
  const allDone = items.length > 0 && items.every((q) => q.id in ed);
  progress.bosses_defeated = progress.bosses_defeated || {};
  const bd = progress.bosses_defeated;
  if (allDone && !(stage.id in bd)) { bd[stage.id] = iso(now); res.boss_defeated = true; } else if (!allDone) delete bd[stage.id];
  return res;
}

const filterKeys = (obj, keep) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => keep.has(k)));
export function cleanupProgress(plan, progress) {
  const stepIds = new Set(), dayIds = new Set(), examIds = new Set(), stageIds = new Set();
  for (const s of plan.stages || []) { stageIds.add(s.id); for (const q of s.exam || []) examIds.add(q.id); }
  for (const [, , d] of iterDays(plan)) { dayIds.add(d.id); for (const st of d.steps || []) stepIds.add(st.id); }
  progress.steps_done = filterKeys(progress.steps_done, stepIds);
  progress.days_done = filterKeys(progress.days_done, dayIds);
  progress.exam_done = filterKeys(progress.exam_done, examIds);
  progress.bosses_defeated = filterKeys(progress.bosses_defeated, stageIds);
}

// ------------------------------------------------------------------ XP ----
const XP_STEP = 10, XP_DAY = 50, XP_PER_MINUTE = 1, XP_NOTE = 15, XP_JOURNAL = 20, XP_EXAM_ITEM = 25, XP_BOSS = 250, XP_COMMIT = 5;
const XP_TIMER_DAY_CAP = 60;
const XP_ANSWER = { ok: 10, partial: 6, wrong: 4 };
const XP_NOTE_ANSWER = 15;
const len = (o) => Object.keys(o || {}).length;
const toInt = (x) => Math.trunc(Number(x || 0));

export function answerXp(progress, qid, kind, grade, now, ownWords = true) {
  const answers = progress.answers || [];
  if (kind === 'note') {
    if (!ownWords || answers.some((a) => a.qid === qid && (a.xp || 0) > 0)) return 0;
    return XP_NOTE_ANSWER;
  }
  const day = iso(now).slice(0, 10);
  if (answers.some((a) => a.qid === qid && String(a.ts ?? '').slice(0, 10) === day && (a.xp || 0) > 0)) return 0;
  return XP_ANSWER[grade] || 0;
}

export const entryMinutes = (e) => Math.max(0, Number(e.seconds || 0) / 60);

export function xpBreakdown(plan, progress, timelog) {
  const perDay = new Map();
  for (const e of timelog.entries || []) {
    const k = String(e.start ?? '').slice(0, 10);
    perDay.set(k, (perDay.get(k) || 0) + entryMinutes(e));
  }
  let timerXp = 0;
  for (const m of perDay.values()) timerXp += Math.min(XP_TIMER_DAY_CAP, Math.trunc(m) * XP_PER_MINUTE);
  const parts = {
    kroki: len(progress.steps_done) * XP_STEP,
    dni: len(progress.days_done) * XP_DAY,
    timer: timerXp,
    odpowiedzi: (progress.answers || []).reduce((a, x) => a + toInt(x.xp), 0),
    'powtórki': (progress.review_log || []).reduce((a, x) => a + toInt(x.xp), 0),
    notatki: (progress.notes_created || []).length * XP_NOTE,
    dziennik: (progress.journal || []).length * XP_JOURNAL,
    sprawdziany: len(progress.exam_done) * XP_EXAM_ITEM + len(progress.bosses_defeated) * XP_BOSS,
    loot: Object.values(progress.loot || {}).reduce((a, l) => a + toInt(l.xp), 0),
    commity: toInt(progress.commits) * XP_COMMIT,
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

export const xpForLevel = (level) => 40 * (level - 1) ** 2;
export function titleForLevel(level) {
  let title = D.C.LEVEL_TITLES[0][1];
  for (const [lvl, t] of D.C.LEVEL_TITLES) if (level >= lvl) title = t;
  return title;
}
export function levelInfo(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const cur = xpForLevel(level), nxt = xpForLevel(level + 1);
  const next = D.C.LEVEL_TITLES.find(([lvl]) => lvl > level);
  return {
    level, title: titleForLevel(level), xp, level_xp: xp - cur, level_span: nxt - cur,
    progress: (xp - cur) / (nxt - cur), next_title: next ? next[1] : null, next_title_level: next ? next[0] : null,
  };
}

// --------------------------------------------------------------- seria ----
export function activeDates(progress, timelog) {
  const out = new Set();
  for (const e of timelog.entries || []) if ((e.seconds || 0) >= 60 && e.start) out.add(toDate(e.start));
  for (const ts of Object.values(progress.steps_done || {})) out.add(toDate(ts));
  for (const ts of Object.values(progress.days_done || {})) out.add(toDate(ts));
  for (const j of progress.journal || []) if (j.date) out.add(toDate(j.date));
  for (const key of ['review_log', 'answers']) { // dzień z samymi powtórkami też jest dniem nauki
    for (const r of progress[key] || []) if (r.ts) out.add(toDate(r.ts));
  }
  for (const d of sleepDays(progress)) out.add(d);
  return out;
}

function pauseRanges(progress, today) {
  return (progress.pauses || []).map((p) => [toDate(p.start), p.end ? toDate(p.end) : today]);
}

export function weeklyStreak(dates, pauses, today, minDays = 4) {
  const perWeek = new Map();
  for (const d of dates) { const ws = weekStart(d); perWeek.set(ws, (perWeek.get(ws) || 0) + 1); }
  const frozen = (ws) => { const we = dateAdd(ws, 6); return pauses.some(([a, b]) => a <= we && b >= ws); };
  const cur = weekStart(today);
  const curDays = perWeek.get(cur) || 0;
  let streak = curDays >= minDays ? 1 : 0;
  const earliest = perWeek.size ? [...perWeek.keys()].sort()[0] : cur;
  let w = dateAdd(cur, -7);
  while (w >= earliest) {
    if ((perWeek.get(w) || 0) >= minDays) streak++;
    else if (frozen(w)) { /* pauza */ } else break;
    w = dateAdd(w, -7);
  }
  let best = 0, run = 0;
  if (perWeek.size) {
    w = earliest;
    while (w <= cur) {
      if ((perWeek.get(w) || 0) >= minDays) { run++; best = Math.max(best, run); } else if (frozen(w) || w === cur) { /* */ } else run = 0;
      w = dateAdd(w, 7);
    }
  }
  return { weeks: streak, best: Math.max(best, streak), this_week_days: curDays, min_days: minDays,
    this_week_ok: curDays >= minDays, frozen_now: frozen(cur) && curDays < minDays };
}

export function streakInfo(progress, timelog, settings, today) {
  return weeklyStreak(activeDates(progress, timelog), pauseRanges(progress, today), today, Math.trunc(Number(settings.min_days_per_week ?? 4)));
}

// ------------------------------------------------------------- odznaki ----
export const stageComplete = (progress, stage) => {
  const days = (stage.weeks || []).flatMap((w) => w.days || []);
  return days.length > 0 && days.every((d) => d.id in (progress.days_done || {}));
};

export function badgeContext(plan, progress, timelog, settings, today) {
  const entries = timelog.entries || [];
  const hours = entries.reduce((a, e) => a + entryMinutes(e), 0) / 60;
  const xp = xpBreakdown(plan, progress, timelog).total;
  const starts = entries.filter((e) => e.start).map((e) => parseDt(e.start));
  const loot = Object.values(progress.loot || {});
  const notes = progress.notes_created || [];
  const port = progress.portfolio || [];
  const stages = {};
  for (const s of plan.stages || []) stages[s.num] = stageComplete(progress, s);
  return {
    steps: len(progress.steps_done), sessions: entries.length, days: len(progress.days_done), hours,
    max_session_min: entries.reduce((a, e) => Math.max(a, entryMinutes(e)), 0),
    notes: notes.length,
    writeups: notes.filter((n) => n.kind === 'writeup' || (n.path || '').toLowerCase().includes('writeup')).length,
    journal: (progress.journal || []).length,
    streak: streakInfo(progress, timelog, settings, today).weeks,
    stages, bosses: len(progress.bosses_defeated), stage_count: (plan.stages || []).length,
    level: levelInfo(xp).level, loot: loot.length, loot_legend: loot.some((l) => l.rarity === 'legendarny'),
    night: starts.some((s) => s.hour >= 23), early: starts.some((s) => s.hour < 7),
    commits: toInt(progress.commits),
    portfolio_done: port.filter((p) => p.status === 'done').length, portfolio_total: port.length,
  };
}

export function badgeChecks(c) {
  const out = {
    first_step: c.steps >= 1, first_session: c.sessions >= 1, first_day: c.days >= 1,
    days_7: c.days >= 7, days_30: c.days >= 30, days_100: c.days >= 100,
    hours_10: c.hours >= 10, hours_50: c.hours >= 50, hours_100: c.hours >= 100, hours_250: c.hours >= 250,
    marathon: c.max_session_min >= 120,
    first_note: c.notes >= 1, first_writeup: c.writeups >= 1, notes_25: c.notes >= 25,
    first_journal: c.journal >= 1, journal_30: c.journal >= 30,
    streak_4: c.streak >= 4, streak_12: c.streak >= 12, streak_26: c.streak >= 26,
    boss_1: c.bosses >= 1, boss_all: c.stage_count > 0 && c.bosses >= c.stage_count,
    level_10: c.level >= 10, level_20: c.level >= 20, level_30: c.level >= 30, level_40: c.level >= 40,
    loot_10: c.loot >= 10, loot_legend: c.loot_legend, night_owl: c.night, early_bird: c.early,
    first_commit: c.commits >= 1, portfolio_1: c.portfolio_done >= 1,
    portfolio_all: c.portfolio_total > 0 && c.portfolio_done >= c.portfolio_total,
  };
  for (let i = 0; i < 7; i++) out[`stage_${i}`] = Boolean(c.stages[i]);
  return out;
}

export function updateBadges(plan, progress, timelog, settings, now) {
  const checks = badgeChecks(badgeContext(plan, progress, timelog, settings, now.date()));
  progress.badges = progress.badges || {};
  const owned = progress.badges;
  const out = [];
  for (const b of D.C.BADGES) {
    if (checks[b.id] && !(b.id in owned)) { owned[b.id] = iso(now); out.push(b); }
  }
  return out;
}

// ---------------------------------------------------------- statystyki ----
export function stageCompletion(plan, progress) {
  const dd = progress.days_done || {};
  return (plan.stages || []).map((s) => {
    const days = (s.weeks || []).flatMap((w) => w.days || []);
    const done = days.filter((d) => d.id in dd).length;
    return { id: s.id, num: s.num ?? null, title: s.title ?? null, color: s.color ?? null, days: days.length, done,
      pct: days.length ? done / days.length : 0.0 };
  });
}

export function computeStats(plan, progress, timelog, today, weeks = 16) {
  const entries = timelog.entries || [];
  const byDay = new Map(), byType = new Map(), byStage = new Map(), byWeek = new Map();
  const addTo = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  for (const e of entries) {
    const m = entryMinutes(e);
    const d = toDate(e.start);
    addTo(byDay, d, m);
    addTo(byWeek, weekStart(d), m);
    addTo(byType, e.day_type || 'inne', m);
    addTo(byStage, e.stage_id || 'inne', m);
  }
  const cur = weekStart(today);
  const weekly = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = dateAdd(cur, -7 * i);
    weekly.push({ week_start: ws, hours: pyRound((byWeek.get(ws) || 0) / 60, 2) });
  }
  const stages = Object.fromEntries((plan.stages || []).map((s) => [s.id, s]));
  const totalMin = [...byDay.values()].reduce((a, b) => a + b, 0);
  const heat = [];
  for (let d = weekStart(dateAdd(today, -364)); d <= today; d = dateAdd(d, 1)) heat.push({ date: d, minutes: pyRound(byDay.get(d) || 0) });
  const allDays = [...iterDays(plan)];
  const DT_ = D.C.DAY_TYPES;
  const byTypeArr = [...byType.entries()].map((x, i) => [x, i]).sort((a, b) => (b[0][1] - a[0][1]) || a[1] - b[1]).map((x) => x[0]);
  const stNum = (k) => (stages[k] && 'num' in stages[k] ? stages[k].num : 99);
  const byStageArr = [...byStage.entries()].map((x, i) => [x, i]).sort((a, b) => {
    const x = stNum(a[0][0]), y = stNum(b[0][0]);
    return (x < y ? -1 : x > y ? 1 : 0) || a[1] - b[1];
  }).map((x) => x[0]);
  return {
    total_hours: pyRound(totalMin / 60, 2),
    this_week_hours: pyRound((byWeek.get(cur) || 0) / 60, 2),
    sessions: entries.length,
    weekly,
    by_type: byTypeArr.map(([k, v]) => ({ type: k, label: (DT_[k] || {}).label ?? 'Inne', color: (DT_[k] || {}).color ?? '#888', hours: pyRound(v / 60, 2) })),
    by_stage: byStageArr.map(([k, v]) => ({ stage_id: k, title: (stages[k] || {}).title ?? 'Inne', num: (stages[k] || {}).num ?? null,
      color: (stages[k] || {}).color ?? '#888', hours: pyRound(v / 60, 2) })),
    stages: stageCompletion(plan, progress),
    heatmap: heat,
    days_done: len(progress.days_done), days_total: allDays.length,
    steps_done: len(progress.steps_done), steps_total: allDays.reduce((a, [, , d]) => a + (d.steps || []).length, 0),
  };
}

export function nextStepBanner(progress) {
  const j = progress.journal || [];
  for (let i = j.length - 1; i >= 0; i--) if ((j[i].next || '').trim()) return j[i].next.trim();
  return '';
}
