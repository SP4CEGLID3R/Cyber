// Port cyberquest/srs.py — powtórki FSRS 4.5.
import { DT, dateAdd, pyRound, secondsBetween } from './py.js';

const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367,
  1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
const RETENTION = 0.9;
const MAX_IVL = 36500;
export const AGAIN_MINUTES = 10;
export const RATINGS = [1, 2, 3, 4];
const GRADE_TO_RATING = { wrong: 1, partial: 2, ok: 3, note: 3 };
const SRS_KINDS = new Set(['closed', 'open', 'cmd', 'task', 'note', 'recall']);
const XP_REVIEW = { 1: 2, 2: 4, 3: 5, 4: 5 };
export const DEFAULT_NEW_PER_DAY = 10;

const clampD = (d) => Math.min(10, Math.max(1, d));
export const retrievability = (elapsedDays, s) => (1 + FACTOR * Math.max(0, elapsedDays) / Math.max(s, 0.01)) ** DECAY;
const nextInterval = (s) => Math.trunc(Math.min(MAX_IVL, Math.max(1, pyRound(s / FACTOR * (RETENTION ** (1 / DECAY) - 1)))));
const initStability = (g) => Math.max(W[g - 1], 0.1);
const initDifficulty = (g) => clampD(W[4] - (g - 3) * W[5]);
const nextDifficulty = (d, g) => clampD(W[7] * W[4] + (1 - W[7]) * (d - W[6] * (g - 3)));
function nextRecallStability(d, s, r, g) {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * s ** (-W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
}
function nextForgetStability(d, s, r) {
  const sf = W[11] * d ** (-W[12]) * ((s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r));
  return Math.min(sf, s);
}

export const parse = (ts) => DT.tryParse(ts);

function outcomes(card, now) {
  const out = {};
  if (!card || (card.state ?? 'new') === 'new' || !card.s) {
    for (const g of RATINGS) out[g] = [initStability(g), initDifficulty(g), g === 1 ? 0 : nextInterval(initStability(g))];
  } else {
    const s = Number(card.s), d = Number(card.d);
    const last = parse(card.last) || now;
    const r = retrievability(secondsBetween(now, last) / 86400, s);
    for (const g of RATINGS) {
      const nd = nextDifficulty(d, g);
      const ns = g === 1 ? nextForgetStability(d, s, r) : nextRecallStability(d, s, r, g);
      out[g] = [ns, nd, g === 1 ? 0 : nextInterval(ns)];
    }
  }
  let h = out[2][2], gg = out[3][2], e = out[4][2];
  h = Math.min(h, gg);
  gg = Math.max(gg, h + 1);
  e = Math.max(e, gg + 1);
  out[2] = [out[2][0], out[2][1], h];
  out[3] = [out[3][0], out[3][1], gg];
  out[4] = [out[4][0], out[4][1], e];
  return out;
}

export function review(card, rating, now, dayId = '') {
  if (!RATINGS.includes(rating)) throw new Error('Ocena musi być 1–4');
  card = { ...(card || {}) };
  const wasNew = (card.state ?? 'new') === 'new' || !card.s;
  const [s, d, ivl] = outcomes(card, now)[rating];
  let due;
  if (rating === 1) {
    card.state = wasNew ? 'learning' : 'relearning';
    if (!wasNew) card.lapses = Math.trunc(Number(card.lapses || 0)) + 1;
    due = now.addMinutes(AGAIN_MINUTES);
  } else {
    card.state = 'review';
    due = now.addDays(ivl);
  }
  Object.assign(card, { s: pyRound(s, 4), d: pyRound(d, 4), ivl, due: due.iso(), last: now.iso(), reps: Math.trunc(Number(card.reps || 0)) + 1 });
  if (dayId) card.day = dayId;
  if (!('lapses' in card)) card.lapses = 0;
  return card;
}

export function isDue(card, now) {
  const due = parse(card.due);
  if (due === null) return true;
  if (Math.trunc(Number(card.ivl || 0)) === 0) return due.ms <= now.ms;
  return due.date() <= now.date();
}

export function intervalLabel(ivl) {
  if (ivl <= 0) return `za ${AGAIN_MINUTES} min`;
  if (ivl === 1) return 'jutro';
  if (ivl < 14) return `za ${ivl} dni`;
  if (ivl < 60) return `za ${pyRound(ivl / 7)} tyg.`;
  if (ivl < 365) return `za ${pyRound(ivl / 30)} mies.`;
  const y = pyRound(ivl / 365, 1);
  let ys = Number.isInteger(y) ? `${y}.0` : String(y);
  ys = ys.replace(/0+$/, '').replace(/\.$/, '');
  return `za ${ys} r.`;
}

export function preview(card, now) {
  const o = outcomes(card, now);
  const out = {};
  for (const g of RATINGS) out[String(g)] = intervalLabel(o[g][2]);
  return out;
}

export function onAnswer(progress, qid, dayId, kind, grade, now) {
  if (!SRS_KINDS.has(kind) || !(grade in GRADE_TO_RATING)) return null;
  const rating = GRADE_TO_RATING[grade];
  progress.srs = progress.srs || {};
  const cards = progress.srs;
  const card = cards[qid];
  if (card && !isDue(card, now) && rating !== 1) return card;
  cards[qid] = review(card, rating, now, dayId);
  return cards[qid];
}

export function seedFromAnswers(progress) {
  if (progress.srs_seeded) return 0;
  if (!('srs' in progress)) progress.srs = {};
  let n = 0;
  const answers = [...(progress.answers || [])].sort((a, b) => (String(a.ts ?? '') < String(b.ts ?? '') ? -1 : String(a.ts ?? '') > String(b.ts ?? '') ? 1 : 0));
  for (const a of answers) {
    const ts = parse(a.ts);
    if (ts === null || !a.qid) continue;
    if (onAnswer(progress, a.qid, a.day || '', a.kind || '', a.grade || '', ts) !== null) n++;
  }
  progress.srs_seeded = true;
  return n;
}

export function reviewXp(progress, qid, rating, now) {
  const day = now.iso().slice(0, 10);
  if ((progress.review_log || []).some((r) => r.qid === qid && String(r.ts ?? '').slice(0, 10) === day && (r.xp || 0) > 0)) return 0;
  return XP_REVIEW[rating] || 0;
}

export function newIntroducedToday(progress, now) {
  const day = now.iso().slice(0, 10);
  return (progress.review_log || []).filter((r) => r.new && String(r.ts ?? '').slice(0, 10) === day).length;
}

export function dueCards(progress, now) {
  const items = Object.entries(progress.srs || {}).filter(([, c]) => isDue(c, now));
  return items.map((x, i) => [x, i]).sort((a, b) => {
    const x = String(a[0][1].due ?? ''), y = String(b[0][1].due ?? '');
    return x < y ? -1 : x > y ? 1 : a[1] - b[1];
  }).map((x) => x[0]);
}

export function forecast(progress, now, days = 7) {
  const out = [];
  const today = now.date();
  for (let i = 0; i < days; i++) {
    const day = dateAdd(today, i);
    let n = 0;
    for (const c of Object.values(progress.srs || {})) {
      const due = parse(c.due);
      const dd = due ? due.date() : today;
      if ((i === 0 && dd <= today) || (i > 0 && dd === day)) n++;
    }
    out.push({ date: day, count: n });
  }
  return out;
}
