// Powtórka przed snem i rano — odpowiednik cyberquest/sleep.py (opis zasad i formatu danych jest tam).
import { DT, dateAdd, pyInt, pyRound, strip, toDate } from './py.js';

export const ROUND = 5;
const SEC_PER_CARD = 20;
const DAY_STARTS = 4;
export const DEFAULT_FROM = 21;
const FROM_RANGE = [17, 23];
const TODO_MAX = 1000;
export const RECAP = 'zap-';
const WEAK_GRADES = new Set(['wrong', 'partial']);

export const studyDay = (now) => now.add(-DAY_STARTS * 3600000).date();
const isDay = (ts, day) => { const d = DT.tryParse(ts); return d !== null && studyDay(d) === day; };

export function eveningFrom(settings) {
  let v;
  try { v = pyInt(settings.evening_from ?? DEFAULT_FROM); } catch (_) { return DEFAULT_FROM; }
  return v <= 0 ? 0 : Math.max(FROM_RANGE[0], Math.min(FROM_RANGE[1], v));
}

export function isEvening(settings, now) {
  const from = eveningFrom(settings);
  return !!from && (now.hour >= from || now.hour < DAY_STARTS);
}

export const minutes = (n) => (n ? Math.max(1, pyRound(n * SEC_PER_CARD / 60)) : 0);

// ---------------------------------------------------------------- wieczór ----
export const eveningRecord = (progress, now) => (progress.sleep || {})[studyDay(now)] || {};

export function todayMaterial(progress, now) {
  const day = studyDay(now);
  const cards = progress.srs || {};
  const seen = new Map();
  const add = (qid, did, weak, lesson) => {
    if (!seen.has(qid)) seen.set(qid, { day: did, weak: false, lesson: false });
    const c = seen.get(qid);
    c.weak = c.weak || weak;
    c.lesson = c.lesson || lesson;
  };
  for (const a of progress.answers || []) if (a.qid && isDay(a.ts, day)) add(a.qid, a.day || '', WEAK_GRADES.has(a.grade), true);
  for (const r of progress.review_log || []) {
    if (!r.qid || !isDay(r.ts, day)) continue;
    const weak = Math.trunc(Number(r.rating ?? 3)) <= 2;
    if (r.ctx === 'rano' && !weak) continue;
    add(r.qid, (cards[r.qid] || {}).day || '', weak, false);
  }
  const items = [...seen].filter(([, v]) => v.day).map(([qid, v]) => ({ qid, day: v.day, weak: v.weak, lesson: v.lesson }));
  const lessons = Object.entries(progress.days_done || {}).filter(([, ts]) => isDay(ts, day)).map(([d]) => d);
  return [items, lessons];
}

function openRecord(progress, now) {
  progress.sleep = progress.sleep || {};
  const k = studyDay(now);
  const rec = (progress.sleep[k] = progress.sleep[k] || {});
  for (const [f, v] of [['ts', now.iso()], ['cards', []], ['done', false], ['todo', '']]) if (!(f in rec)) rec[f] = v;
  return rec;
}

export function rateEvening(progress, now, qid, dayId, ok) {
  const rec = openRecord(progress, now);
  if (!rec.cards.some((c) => c.qid === qid)) rec.cards.push({ qid, day: dayId, ok });
  rec.ts = now.iso();
  return rec;
}

export function closeEvening(progress, now, done, todo) {
  const rec = openRecord(progress, now);
  if (done !== null) rec.done = done;
  if (todo !== null) rec.todo = Array.from(strip(todo)).slice(0, TODO_MAX).join('');
  return rec;
}

// ------------------------------------------------------------------- rano ----
export const morningRecord = (progress, now) => (progress.sleep || {})[dateAdd(studyDay(now), -1)] || {};

export function morningCards(progress, now) {
  const rec = morningRecord(progress, now);
  const since = DT.tryParse(rec.ts);
  const out = [];
  for (const c of rec.cards || []) {
    if (c.am) continue;
    const last = DT.tryParse(((progress.srs || {})[c.qid] || {}).last);
    if (since && last && last.ms > since.ms) continue;
    out.push(c);
  }
  return [...out.filter((c) => !c.ok), ...out.filter((c) => c.ok)];
}

export function score(rec) {
  const cards = (rec.cards || []).filter((c) => c.am);
  return { total: cards.length, evening: cards.filter((c) => c.ok).length, morning: cards.filter((c) => c.am >= 2).length };
}

export function history(progress, nights = 14) {
  const recs = Object.keys(progress.sleep || {}).sort().reverse().map((k) => score(progress.sleep[k])).filter((r) => r.total).slice(0, nights);
  const sum = (k) => recs.reduce((a, r) => a + r[k], 0);
  return { nights: recs.length, total: sum('total'), morning: sum('morning') };
}

/** Dni, w których była powtórka przed snem (liczą się jako dni nauki). */
export const activeDays = (progress) => Object.values(progress.sleep || {}).filter((r) => (r.cards || []).length && r.ts).map((r) => toDate(r.ts));
