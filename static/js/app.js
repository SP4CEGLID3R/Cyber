// Cyber Quest — główny moduł: routing, HUD, skróty klawiszowe.
import { GET, onSummary, setEventHandler, setSummary, state } from './api.js';
import { handleEvents, toast, toastError } from './fx.js';
import { openCommit, openHelp, openJournal, openNewNote, runQuiz } from './modals.js';
import { openGlossary } from './ref.js';
import { initTimer, togglePause } from './timercore.js';
import { h, isTyping } from './util.js';
import * as today from './views/today.js';
import * as timerView from './views/timer.js';
import * as plan from './views/plan.js';
import * as notes from './views/notes.js';
import * as stats from './views/stats.js';
import * as portfolio from './views/portfolio.js';
import * as badges from './views/badges.js';
import * as settings from './views/settings.js';
import * as lesson from './views/lesson.js';
import * as patterns from './views/patterns.js';
import * as review from './views/review.js';
import * as reviews from './views/reviews.js';
import * as reviewSession from './views/reviewsession.js';

const ROUTES = { dzis: today, timer: timerView, plan, notatki: notes, statystyki: stats, portfolio, odznaki: badges, ustawienia: settings, lekcja: lesson, utrwal: review, powtorki: reviews, powtorka: reviewSession, wzorce: patterns };
let current = { name: null, params: new URLSearchParams(), cleanup: null };

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '') || 'dzis';
  const [name, qs] = raw.split('?');
  return { name: ROUTES[name] ? name : 'dzis', params: new URLSearchParams(qs || '') };
}

async function route() {
  const { name, params } = parseHash();
  if (current.cleanup) { try { current.cleanup(); } catch (e) { console.error(e); } }
  const view = document.getElementById('view');
  view.innerHTML = '';
  // każdy widok dostaje własny kontener — spóźnione odświeżenia starego widoku trafiają do odłączonego elementu
  const container = document.createElement('div');
  view.append(container);
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
  const me = { name, params, cleanup: null };
  current = me;
  try {
    const cleanup = (await ROUTES[name].render(container, params)) || null;
    if (current === me) me.cleanup = cleanup; else if (cleanup) cleanup();
  } catch (e) {
    console.error(e);
    if (current === me) container.append(Object.assign(document.createElement('div'), { className: 'empty', textContent: `Błąd: ${e.message}` }));
    toastError(e.message);
  }
  view.focus({ preventScroll: true });
}

function renderHud(s) {
  const L = s.level;
  document.getElementById('hud-lvl').textContent = L.level;
  document.getElementById('hud-title').textContent = L.title;
  document.getElementById('hud-xpfill').style.width = `${Math.round(L.progress * 100)}%`;
  document.getElementById('hud-level').title = `${s.xp} XP łącznie · ${L.level_xp}/${L.level_span} XP do poziomu ${L.level + 1}` +
    (L.next_title ? ` · „${L.next_title}” od poziomu ${L.next_title_level}` : '');
  const st = s.streak;
  const flame = document.getElementById('hud-flame');
  flame.textContent = s.paused ? '❄️' : '🔥';
  flame.classList.toggle('cold', !s.paused && st.weeks === 0);
  flame.classList.toggle('lit', !s.paused && st.weeks > 0);
  flame.style.fontSize = `${1 + Math.min(st.weeks, 26) * 0.045}rem`;
  document.getElementById('hud-streak-txt').textContent = s.paused ? 'pauza' : `${st.weeks} tyg. · ${st.this_week_days}/${st.min_days} dni`;
  document.getElementById('hud-streak').title = s.paused ? 'Pauza (urlop): seria jest zamrożona'
    : `Seria: ${st.weeks} tyg. z rzędu (min. ${st.min_days} dni nauki w tygodniu). Najlepsza: ${st.best}. W tym tygodniu: ${st.this_week_days} dni.`;
  applySettings(s.settings);
  const rv = s.reviews || { due: 0, new: 0 };
  const badge = document.getElementById('nav-reviews');
  if (badge) { const n = rv.due + rv.new; badge.textContent = n ? String(n) : ''; badge.hidden = !n; badge.title = `${rv.due} do powtórzenia, ${rv.new} nowe`; }
  // jeden akcent na ekranie = kolor bieżącego etapu
  if (s.stage_color) document.documentElement.style.setProperty('--accent', s.stage_color);
}

export function applySettings(cfg) {
  if (!cfg) return;
  document.documentElement.style.fontSize = `${cfg.font_size || 17}px`;
  document.body.classList.toggle('calm', !!cfg.calm);
}

function shortcuts(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('.modal-back')) return;
  if (isTyping(e)) return;
  const k = e.key;
  const inLesson = current.name === 'lekcja';
  if (k === 'g') { e.preventDefault(); openGlossary(); return; } // słowniczek działa wszędzie, także w lekcji
  if ((current.name === 'utrwal' || current.name === 'powtorka') && k !== '?') return; // sesje pytań mają własne klawisze (spacja, 1–4)
  if ((k === ' ' || e.code === 'Space') && document.querySelector('[data-space-owner]')) return; // spacja = „Pokaż odpowiedź”
  if (k === ' ' || e.code === 'Space') { e.preventDefault(); togglePause(inLesson ? (current.params.get('day') || null) : null); }
  else if (k === 'n') { e.preventDefault(); if (inLesson) window.dispatchEvent(new CustomEvent('cq:focus-notes')); else openNewNote(); }
  else if (inLesson && k !== '?') return; // w lekcji bez przypadkowych przeskoków
  else if (k === 'd') location.hash = '#/dzis';
  else if (k === 't') location.hash = '#/timer';
  else if (k === 'p') location.hash = '#/plan';
  else if (k === 'r') location.hash = '#/powtorki';
  else if (k === 'l' && !inLesson) location.hash = '#/lekcja';
  else if (k === 'j') openJournal(state.summary?.today_id || '');
  else if (k === 'q') runQuiz();
  else if (k === '?') openHelp();
}

async function init() {
  setEventHandler((ev) => handleEvents(ev, document.activeElement));
  try {
    const [meta, summary] = await Promise.all([GET('/api/meta'), GET('/api/summary')]);
    state.meta = meta;
    setSummary(summary);
  } catch (e) {
    document.getElementById('view').innerHTML = `<div class="empty">Nie mogę połączyć się z serwerem: ${e.message}</div>`;
    return;
  }
  onSummary(renderHud);
  renderHud(state.summary);
  const notices = state.summary.notices || [];
  if (notices.length) {
    setTimeout(() => toast(h('div', {}, h('b', {}, 'Plan zaktualizowany (kopia w data/backups)'),
      h('ul', { class: 'small', style: { margin: '.3rem 0 0', paddingLeft: '1.1rem' } }, notices.map((n) => h('li', {}, n)))),
    { icon: '🆕', color: 'var(--yellow)', timeout: 14000 }), 600);
  }
  await GET('/api/timer').catch(() => {});
  initTimer();
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', shortcuts);
  document.getElementById('btn-quiz').addEventListener('click', runQuiz);
  document.getElementById('btn-commit').addEventListener('click', openCommit);
  document.getElementById('btn-help').addEventListener('click', openHelp);
  document.getElementById('hud-level').addEventListener('click', () => { location.hash = '#/odznaki'; });
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.cqInstallPrompt = e; window.dispatchEvent(new CustomEvent('cq:installable')); });

init();
