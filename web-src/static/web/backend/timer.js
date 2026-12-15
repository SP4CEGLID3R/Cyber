// Port cyberquest/timer.py — timer sesji i stoper (stan w time_log.json → "active").
import { dayRef, findDay, iso, parseDt, setStepDone } from './logic.js';
import { hexId, pyFloat, pyInt, pyRound, secondsBetween } from './py.js';

export class TimerError extends Error {}

const runningSecs = (a, now) => (a.running_since ? Math.max(0, secondsBetween(now, parseDt(a.running_since))) : 0);
export const elapsed = (a, now) => Number(a.accumulated || 0) + runningSecs(a, now);
export const stepElapsed = (a, now) => Number(a.step_accumulated || 0) + runningSecs(a, now);
const sessionSteps = (plan, a) => { const f = findDay(plan, a.day_id || ''); return f ? (f[2].steps || []) : []; };

export function start(timelog, plan, mode, now, dayId = null, topic = '', startStep = null, progress = null) {
  if (timelog.active) throw new TimerError('Timer już działa');
  if (mode !== 'session' && mode !== 'free') throw new TimerError('Nieznany tryb');
  let ref = {};
  if (dayId) {
    const found = findDay(plan, dayId);
    if (!found) throw new TimerError('Nie ma takiego dnia');
    ref = dayRef(...found);
  } else if (mode === 'session') throw new TimerError('Sesja wymaga dnia');
  let stepIndex = 0;
  if (mode === 'session') {
    const steps = findDay(plan, dayId)[2].steps || [];
    if (!steps.length) throw new TimerError('Ten dzień nie ma kroków');
    if (startStep !== null && startStep !== undefined) stepIndex = Math.max(0, Math.min(pyInt(startStep), steps.length - 1));
    else if (progress !== null) {
      const done = progress.steps_done || {};
      const i = steps.findIndex((s) => !(s.id in done));
      stepIndex = i >= 0 ? i : 0;
    }
  }
  timelog.active = {
    id: hexId(12), mode, started_at: iso(now), running_since: iso(now), accumulated: 0.0, step_index: stepIndex, step_accumulated: 0.0,
    ...ref, topic: topic || ref.topic || '',
  };
  return timelog.active;
}

function require_(timelog) {
  const a = timelog.active;
  if (!a) throw new TimerError('Timer nie działa');
  return a;
}

export function pause(timelog, now) {
  const a = require_(timelog);
  if (a.running_since) {
    const run = runningSecs(a, now);
    a.accumulated = Number(a.accumulated || 0) + run;
    a.step_accumulated = Number(a.step_accumulated || 0) + run;
    a.running_since = null;
  }
  return a;
}

export function resume(timelog, now) {
  const a = require_(timelog);
  if (!a.running_since) a.running_since = iso(now);
  return a;
}

export function makeEntry(a, now, seconds = null) {
  const secs = pyRound(seconds === null ? elapsed(a, now) : seconds);
  return {
    id: hexId(12), start: a.started_at, end: iso(now), seconds: secs, mode: a.mode ?? null, topic: a.topic ?? '',
    day_id: a.day_id ?? '', week_id: a.week_id ?? '', stage_id: a.stage_id ?? '', day_type: a.day_type ?? '', note: '',
  };
}

export function stop(timelog, now, minSeconds = 30) {
  const a = require_(timelog);
  const entry = makeEntry(a, now);
  timelog.active = null;
  if (entry.seconds >= minSeconds) { (timelog.entries = timelog.entries || []).push(entry); return entry; }
  return null;
}

export function advance(timelog, plan, progress, now, carry = false, rng = null) {
  const a = require_(timelog);
  if (a.mode !== 'session') throw new TimerError('Tylko w trybie sesji');
  const steps = sessionSteps(plan, a);
  const idx = Math.trunc(Number(a.step_index || 0));
  const result = { completed: null, finished: false, entry: null, step_result: null };
  if (idx < steps.length) {
    const step = steps[idx];
    result.completed = step;
    result.step_result = setStepDone(plan, progress, step.id, true, now, rng);
    let overflow = 0.0;
    if (carry) overflow = Math.max(0, stepElapsed(a, now) - (step.minutes || 0) * 60);
    const run = runningSecs(a, now);
    a.accumulated = Number(a.accumulated || 0) + run;
    if (a.running_since) a.running_since = iso(now);
    a.step_accumulated = overflow;
    let nxt = idx + 1;
    const done = progress.steps_done || {};
    while (nxt < steps.length && steps[nxt].id in done) nxt++;
    a.step_index = nxt;
  }
  if (Math.trunc(Number(a.step_index || 0)) >= steps.length) {
    result.finished = true;
    result.entry = stop(timelog, now);
  }
  return result;
}

export function sync(timelog, plan, progress, now, rng = null) {
  const results = [];
  for (let n = 0; n < 200; n++) {
    const a = timelog.active;
    if (!a || a.mode !== 'session' || !a.running_since) break;
    const steps = sessionSteps(plan, a);
    const idx = Math.trunc(Number(a.step_index || 0));
    if (idx >= steps.length) { results.push(advance(timelog, plan, progress, now, true, rng)); break; }
    if (stepElapsed(a, now) + 0.5 < (steps[idx].minutes || 0) * 60) break;
    results.push(advance(timelog, plan, progress, now, true, rng));
    if (results[results.length - 1].finished) break;
  }
  return results;
}

export function view(timelog, plan, now) {
  const a = timelog.active;
  if (!a) return { active: null, server_now: iso(now) };
  const out = { ...a };
  out.elapsed = elapsed(a, now);
  out.running = Boolean(a.running_since);
  if (a.mode === 'session') {
    const steps = sessionSteps(plan, a);
    const idx = Math.trunc(Number(a.step_index || 0));
    out.steps = steps.map((s) => ({ id: s.id, text: s.text, minutes: s.minutes ?? 0, type: s.type ?? null }));
    if (idx < steps.length) {
      out.step = out.steps[idx];
      out.step_elapsed = stepElapsed(a, now);
      out.step_remaining = (steps[idx].minutes || 0) * 60 - out.step_elapsed;
    }
  }
  return { active: out, server_now: iso(now) };
}

// ------------------------------------------------------- wpisy ręczne ----
export function addManualEntry(timelog, plan, startIso, minutes, dayId = '', topic = '', note = '') {
  const startDt = parseDt(startIso);
  let ref = {};
  if (dayId) {
    const found = findDay(plan, dayId);
    if (!found) throw new TimerError('Nie ma takiego dnia');
    ref = dayRef(...found);
  }
  const mins = pyFloat(minutes);
  const entry = {
    id: hexId(12), start: iso(startDt), end: iso(startDt.add(mins * 60000)), seconds: pyRound(mins * 60), mode: 'manual',
    topic: topic || ref.topic || '', day_id: ref.day_id ?? '', week_id: ref.week_id ?? '', stage_id: ref.stage_id ?? '',
    day_type: ref.day_type ?? '', note,
  };
  (timelog.entries = timelog.entries || []).push(entry);
  return entry;
}

const REF_KEYS = ['day_id', 'week_id', 'stage_id', 'day_type'];
export function updateEntry(timelog, plan, entryId, changes) {
  const e = (timelog.entries || []).find((x) => x.id === entryId);
  if (!e) throw new TimerError('Brak wpisu');
  if ('start' in changes && changes.start) e.start = iso(parseDt(changes.start));
  if ('minutes' in changes && changes.minutes !== null && changes.minutes !== undefined) {
    if (pyFloat(changes.minutes) < 0) throw new TimerError('Minuty nie mogą być ujemne');
    e.seconds = pyRound(pyFloat(changes.minutes) * 60);
  }
  e.end = iso(parseDt(e.start).add(e.seconds * 1000));
  if ('day_id' in changes) {
    if (changes.day_id) {
      const found = findDay(plan, changes.day_id);
      if (!found) throw new TimerError('Nie ma takiego dnia');
      const ref = dayRef(...found);
      for (const k of REF_KEYS) e[k] = ref[k];
    } else for (const k of REF_KEYS) e[k] = '';
  }
  for (const k of ['topic', 'note']) if (k in changes && changes[k] !== null && changes[k] !== undefined) e[k] = String(changes[k]);
  return e;
}

export function deleteEntry(timelog, entryId) {
  const before = (timelog.entries || []).length;
  timelog.entries = (timelog.entries || []).filter((x) => x.id !== entryId);
  if (timelog.entries.length === before) throw new TimerError('Brak wpisu');
}
