// Port cyberquest/mastery.py — opanowanie, najsłabsze tematy, kalendarz aktywności.
import { D } from './data.js';
import { SEC_PER_REVIEW, weekAreas } from './course.js';
import { lessonForDay } from './lessons.js';
import { entryMinutes } from './logic.js';
import { dateAdd, pyRound, secondsBetween, sortBy, toDate, weekStart } from './py.js';
import { build } from './questions.js';
import { parse as srsParse, retrievability } from './srs.js';

const GRADE_RATING = { ok: 3, partial: 2, wrong: 1 };
const MIN_FOR_WEAK = 2;
const ts_ = (x) => String(x ?? '');

export function history(progress) {
  const events = [];
  for (const a of progress.answers || []) events.push([ts_(a.ts), a.qid ?? '', GRADE_RATING[a.grade ?? ''] ?? null]);
  for (const r of progress.review_log || []) events.push([ts_(r.ts), r.qid ?? '', Math.trunc(Number(r.rating || 0)) || null]);
  const sorted = sortBy(events, (e) => [e[0]]);
  const out = {};
  for (const [ts, qid, rating] of sorted) {
    if (!qid) continue;
    const h = (out[qid] = out[qid] || { seen: true, rating: null, ts: '', n: 0 });
    if (rating) { h.rating = rating; h.ts = ts; h.n += 1; }
  }
  for (const qid of Object.keys(progress.srs || {})) if (!(qid in out)) out[qid] = { seen: true, rating: null, ts: '', n: 0 };
  return out;
}

export function memory(card, now) {
  if (!card || !card.s) return null;
  const last = srsParse(card.last);
  if (!last) return null;
  return retrievability(secondsBetween(now, last) / 86400, Number(card.s));
}

function score(qids, hist, cards, now) {
  const seen = qids.filter((q) => q in hist);
  const recalled = seen.filter((q) => hist[q].rating);
  const mastered = recalled.filter((q) => hist[q].rating >= 3);
  const weak = recalled.filter((q) => hist[q].rating <= 2);
  const mem = seen.map((q) => memory(cards[q], now)).filter((m) => m !== null);
  return {
    total: qids.length, seen: seen.length, recalled: recalled.length, mastered: mastered.length, weak: weak.length,
    pct: qids.length ? mastered.length / qids.length : 0.0,
    recall_pct: recalled.length ? mastered.length / recalled.length : null,
    memory: mem.length ? pyRound(mem.reduce((a, b) => a + b, 0) / mem.length, 3) : null,
    lapses: seen.reduce((a, q) => a + Math.trunc(Number((cards[q] || {}).lapses || 0)), 0),
  };
}

export function overview(plan, progress, now) {
  const hist = history(progress);
  const cards = progress.srs || {};
  const done = progress.days_done || {};
  const stages = [], allQ = [];
  let weakTopics = [];
  const areaQ = Object.fromEntries(D.C.AREAS.map((a) => [a.id, []]));
  for (const s of plan.stages || []) {
    const weeks = [], sq = [];
    for (const w of s.weeks || []) {
      const wq = [], days = [];
      for (const d of w.days || []) {
        const lesson = lessonForDay(d, w);
        const qids = build(lesson, d.steps || [], d.id).map((q) => q.id);
        const sc = score(qids, hist, cards, now);
        days.push({ id: d.id, title: (lesson || {}).title || d.title || '', weekday: d.weekday ?? null, done: d.id in done, ...sc });
        if (sc.recalled >= MIN_FOR_WEAK) {
          weakTopics.push({ day_id: d.id, title: days[days.length - 1].title, week_id: w.id, week_num: w.num ?? null,
            week_title: w.title ?? '', ...sc });
        }
        wq.push(...qids);
      }
      const sc = score(wq, hist, cards, now);
      for (const a of weekAreas(w)) areaQ[a].push(...wq);
      const started = days.some((x) => x.done || x.seen);
      weeks.push({ id: w.id, num: w.num ?? null, title: w.title ?? '', started, days_done: days.filter((x) => x.done).length,
        days_total: days.length, days, ...sc });
      sq.push(...wq);
    }
    const sc = score(sq, hist, cards, now);
    stages.push({ id: s.id, num: s.num ?? null, title: s.title ?? '', color: s.color ?? '', weeks, started: weeks.some((w) => w.started), ...sc });
    allQ.push(...sq);
  }
  weakTopics = sortBy(weakTopics, (t) => [t.recall_pct, -t.weak, -t.lapses, t.memory !== null ? t.memory : 1]);
  const weakest = weakTopics.filter((t) => t.recall_pct < 1 || t.weak).slice(0, 5);
  const ars = D.C.AREAS.map((a) => ({ id: a.id, label: a.label, icon: a.icon, ...score(areaQ[a.id], hist, cards, now) }));
  return { total: score(allQ, hist, cards, now), stages, areas: ars, weakest, rated_topics: weakTopics.length };
}

export function calendar(progress, timelog, today, days = 365) {
  const start = weekStart(dateAdd(today, -(days - 1)));
  const minutes = {};
  for (const e of timelog.entries || []) { const k = toDate(e.start); minutes[k] = (minutes[k] || 0) + entryMinutes(e); }
  const reviews = {};
  for (const r of progress.review_log || []) { const k = ts_(r.ts).slice(0, 10); reviews[k] = (reviews[k] || 0) + 1; }
  const actions = {};
  for (const t of [...Object.values(progress.steps_done || {}), ...(progress.answers || []).map((a) => a.ts)]) {
    const k = ts_(t).slice(0, 10); actions[k] = (actions[k] || 0) + 1;
  }
  const lessons = {};
  for (const t of Object.values(progress.days_done || {})) { const k = ts_(t).slice(0, 10); lessons[k] = (lessons[k] || 0) + 1; }
  const out = [];
  for (let d = start; d <= today; d = dateAdd(d, 1)) {
    const m = (minutes[d] || 0) + (reviews[d] || 0) * SEC_PER_REVIEW / 60;
    out.push({ date: d, minutes: pyRound(m), reviews: reviews[d] || 0, actions: (actions[d] || 0) + (reviews[d] || 0), lessons: lessons[d] || 0 });
  }
  const cut = dateAdd(today, -30);
  const last30 = out.filter((x) => x.date > cut);
  return { days: out, active_30: last30.filter((x) => x.minutes || x.actions).length, minutes_30: last30.reduce((a, x) => a + x.minutes, 0) };
}
