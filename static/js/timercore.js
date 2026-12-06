// Logika timera po stronie przeglądarki: tykanie, synchronizacja z serwerem, tytuł karty.
import { GET, POST, state } from './api.js';
import { askNotifications, isQuiet, notify, sound, toast, toastError } from './fx.js';
import { openJournal } from './modals.js';
import { fmtClock, h } from './util.js';

let syncing = false;
let lastStepKey = '';

export function timerNow() {
  const t = state.timer && state.timer.active;
  if (!t) return null;
  const dt = t.running ? (performance.now() - state.timerAt) / 1000 : 0;
  return {
    ...t,
    elapsedNow: t.elapsed + dt,
    stepElapsedNow: (t.step_elapsed || 0) + dt,
    stepRemainingNow: t.step_remaining != null ? t.step_remaining - dt : null,
  };
}

function afterEvents(r, prev) {
  const ev = r.events || {};
  if (ev.completed_steps && ev.completed_steps.length) {
    sound('timer'); // sygnał przejścia, nie nagroda — zostaje też w lekcji
    const cur = timerNow();
    const nextTxt = cur && cur.step ? `Teraz: ${cur.step.text} (${cur.step.minutes} min)` : 'Sesja zakończona!';
    if (document.hidden) notify(`✓ ${ev.completed_steps[ev.completed_steps.length - 1]}`, nextTxt); // tylko gdy karta w tle
    if (!isQuiet()) toast(h('div', {}, h('b', {}, `✓ ${ev.completed_steps.join(', ')}`), h('div', { class: 'small' }, nextTxt)), { icon: '⏱️', color: 'var(--ok)' });
  }
  if (ev.finished && ev.entry && prev && !isQuiet()) { // w lekcji dziennik jest na ekranie końcowym
    setTimeout(() => openJournal(prev.day_id || '', prev.day_title || ''), ev.day_completed ? 1800 : 300);
  }
  window.dispatchEvent(new CustomEvent('cq:refresh'));
}

export async function syncTimer() {
  if (syncing) return;
  syncing = true;
  const prev = timerNow();
  try { afterEvents(await POST('/api/timer/sync'), prev); } catch (e) { console.warn(e); } finally { syncing = false; }
}

export async function startSession(dayId = null, startStep = null) {
  askNotifications();
  try {
    await POST('/api/timer/start', { mode: 'session', day_id: dayId, start_step: startStep });
    sound('click');
    window.dispatchEvent(new CustomEvent('cq:refresh'));
  } catch (e) { toastError(e.message); }
}

export async function startFree(topic, dayId = null) {
  try {
    await POST('/api/timer/start', { mode: 'free', topic, day_id: dayId });
    sound('click');
    window.dispatchEvent(new CustomEvent('cq:refresh'));
  } catch (e) { toastError(e.message); }
}

export async function togglePause(dayId = null) {
  const t = timerNow();
  if (!t) return startSession(typeof dayId === 'string' ? dayId : null);
  try { await POST(t.running ? '/api/timer/pause' : '/api/timer/resume'); sound('click'); window.dispatchEvent(new CustomEvent('cq:tick')); } catch (e) { toastError(e.message); }
}

export async function stopTimer() {
  const prev = timerNow();
  if (!prev) return;
  try {
    const r = await POST('/api/timer/stop');
    const e = r.events && r.events.entry;
    if (e) toast(h('div', {}, h('b', {}, 'Zapisano czas: '), fmtClock(e.seconds)), { icon: '💾', color: 'var(--accent)' });
    else toast('Za krótko, by zapisać (min. 30 s)', { icon: 'ℹ️' });
    if (e && e.seconds >= 300 && !isQuiet()) setTimeout(() => openJournal(prev.day_id || '', prev.day_title || ''), 400);
    window.dispatchEvent(new CustomEvent('cq:refresh'));
  } catch (err) { toastError(err.message); }
}

export async function nextStep() {
  const prev = timerNow();
  try { afterEvents(await POST('/api/timer/advance'), prev); } catch (e) { toastError(e.message); }
}

function tick() {
  const t = timerNow();
  const chip = document.getElementById('hud-timer');
  if (!t) {
    chip.classList.add('hidden');
    document.title = 'Cyber Quest';
    lastStepKey = '';
  } else {
    const isSession = t.mode === 'session' && t.step;
    const show = isSession ? t.stepRemainingNow : t.elapsedNow;
    const label = isSession ? `${fmtClock(show)} · ${t.step.text}` : `${fmtClock(show)} · ${t.topic || 'nauka'}`;
    chip.classList.remove('hidden');
    // sesja prowadzi do lekcji (pasek timera jest w lekcji), stoper — do „Dziś”
    chip.setAttribute('href', isSession && t.day_id ? `#/lekcja?day=${encodeURIComponent(t.day_id)}` : '#/dzis');
    chip.classList.toggle('paused', !t.running);
    document.getElementById('hud-timer-txt').textContent = label;
    document.title = `${t.running ? '▶' : '⏸'} ${fmtClock(show)} ${isSession ? t.step.text : ''} — Cyber Quest`;
    if (isSession && t.running && t.stepRemainingNow <= 0) {
      const key = `${t.id}:${t.step_index}`;
      if (key !== lastStepKey) { lastStepKey = key; syncTimer(); }
    }
  }
  window.dispatchEvent(new CustomEvent('cq:tick', { detail: t }));
}

export function initTimer() {
  setInterval(tick, 1000);
  tick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) GET('/api/timer').then(() => tick()).catch(() => {}); });
}
