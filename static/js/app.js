// Cyber Quest — główny moduł: routing, HUD, skróty klawiszowe.
import { GET, onSummary, setEventHandler, setSummary, state, isWeb } from './api.js';
import { handleEvents, toast, toastError } from './fx.js';
import { openHelp, openJournal, openNewNote, runQuiz } from './modals.js';
import { openGlossary } from './ref.js';
import { initTimer, togglePause } from './timercore.js';
import { h, isTyping, tone } from './util.js';
import * as today from './views/today.js';
import * as course from './views/course.js';
import * as plan from './views/plan.js';
import * as notes from './views/notes.js';
import * as progressView from './views/progress.js';
import * as settings from './views/settings.js';
import * as lesson from './views/lesson.js';
import * as patterns from './views/patterns.js';
import * as review from './views/review.js';
import * as reviews from './views/reviews.js';
import * as reviewSession from './views/reviewsession.js';
import * as sleepView from './views/sleep.js';

const ROUTES = { dzis: today, kurs: course, plan, notatki: notes, postep: progressView, ustawienia: settings, lekcja: lesson, utrwal: review, powtorki: reviews, powtorka: reviewSession, sen: sleepView, wzorce: patterns };
// stare adresy (zakładki) → nowe miejsca; ekran timera zniknął: timer jest w lekcji, stoper na „Dziś”
const ALIASES = { timer: 'dzis', statystyki: 'postep', odznaki: 'postep?tab=odznaki', portfolio: 'postep?tab=portfolio' };
const NAV_OF = { plan: 'kurs' };
let current = { name: null, params: new URLSearchParams(), cleanup: null };

function parseHash() {
  let raw = location.hash.replace(/^#\/?/, '') || 'dzis';
  const alias = ALIASES[raw.split('?')[0]];
  if (alias) { raw = alias; history.replaceState(null, '', `#/${alias}`); }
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
  const navName = NAV_OF[name] || name;
  document.querySelectorAll('#nav a').forEach((a) => { const on = a.dataset.route === navName; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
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
  // poziom, XP i seria są na „Dziś” i w „Postępie” — w nagłówku zostaje tylko timer
  applySettings(s.settings);
  const rv = s.reviews || { due: 0, new: 0 };
  const badge = document.getElementById('nav-reviews');
  if (badge) { const n = rv.due + rv.new; badge.textContent = n ? String(n) : ''; badge.hidden = !n; badge.title = `${rv.due} do powtórzenia, ${rv.new} nowe`; }
  // jeden akcent na ekranie = kolor bieżącego etapu
  if (s.stage_color) document.documentElement.style.setProperty('--accent', tone(s.stage_color));
}

const prefersLight = window.matchMedia('(prefers-color-scheme: light)');

/** Motyw: ciemny (domyślny), jasny albo jak w systemie. Zmiana przerysowuje bieżący widok (kolory etapów przez tone()). */
function applyTheme(want) {
  const night = document.body.classList.contains('night'); // powtórka przed snem jest zawsze ciemna
  const eff = !night && (want === 'light' || (want === 'system' && prefersLight.matches)) ? 'light' : 'dark';
  const root = document.documentElement;
  if (root.dataset.theme === eff) return;
  root.dataset.theme = eff;
  try { localStorage.setItem('cq-theme', eff); } catch (_) { /* ignore */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = eff === 'light' ? '#e9e7e1' : '#111317';
  if (state.summary && state.summary.stage_color) root.style.setProperty('--accent', tone(state.summary.stage_color));
  if (current.name) route();
}

export function applySettings(cfg) {
  if (!cfg) return;
  document.documentElement.style.fontSize = `${cfg.font_size || 17}px`;
  document.body.classList.toggle('calm', !!cfg.calm);
  applyTheme(cfg.theme || 'dark');
}
prefersLight.addEventListener('change', () => applyTheme((state.summary && state.summary.settings && state.summary.settings.theme) || 'dark'));

function shortcuts(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('.modal-back')) return;
  if (isTyping(e)) return;
  const k = e.key;
  const inLesson = current.name === 'lekcja';
  if (k === 'g') { e.preventDefault(); openGlossary(); return; } // słowniczek działa wszędzie, także w lekcji
  if (['utrwal', 'powtorka', 'sen'].includes(current.name) && k !== '?') return; // sesje pytań mają własne klawisze (spacja, 1–4)
  if ((k === ' ' || e.code === 'Space') && document.querySelector('[data-space-owner]')) return; // spacja = „Pokaż odpowiedź”
  if (k === ' ' || e.code === 'Space') { e.preventDefault(); togglePause(inLesson ? (current.params.get('day') || null) : null); }
  else if (k === 'n') { e.preventDefault(); if (inLesson) window.dispatchEvent(new CustomEvent('cq:focus-notes')); else openNewNote(); }
  else if (inLesson && k !== '?') return; // w lekcji bez przypadkowych przeskoków
  else if (k === 'd') location.hash = '#/dzis';
  else if (k === 'k') location.hash = '#/kurs';
  else if (k === 'p') location.hash = '#/postep';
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
    setTimeout(() => toast(h('div', {}, h('b', {}, isWeb() ? 'Plan zaktualizowany' : 'Plan zaktualizowany (kopia w data/backups)'),
      h('ul', { class: 'small', style: { margin: '.3rem 0 0', paddingLeft: '1.1rem' } }, notices.map((n) => h('li', {}, n)))),
    { icon: '🆕', color: 'var(--yellow)', timeout: 14000 }), 600);
  }
  await GET('/api/timer').catch(() => {});
  initTimer();
  window.addEventListener('hashchange', route);
  window.addEventListener('cq:settings', (e) => applyTheme((e.detail && e.detail.theme) || 'dark'));
  document.addEventListener('keydown', shortcuts);
  document.getElementById('skip-link').addEventListener('click', (e) => { e.preventDefault(); document.getElementById('view').focus(); });
  document.getElementById('btn-help').addEventListener('click', openHelp);
  document.getElementById('btn-glossary').addEventListener('click', () => openGlossary());
  route();
  // wersja web rejestruje service workera w boot.js (poza emulatorem)
  if ('serviceWorker' in navigator && !isWeb()) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Wersja web: inna karta albo urządzenie zmieniło dane (są już scalone). Odświeżamy widok, ale nie w trakcie
// pisania, okna dialogowego, lekcji i sesji pytań — tam wystarczy nowy stan przy następnym przejściu.
const LIVE_VIEWS = new Set(['dzis', 'kurs', 'plan', 'notatki', 'postep', 'powtorki']);
let remoteRetry = null;
async function onRemoteChange() {
  clearTimeout(remoteRetry);
  try { setSummary(await GET('/api/summary')); } catch (_) { /* odświeży się przy następnej akcji */ }
  const el = document.activeElement;
  const busy = document.querySelector('.modal-back') || (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && document.visibilityState === 'visible');
  if (!LIVE_VIEWS.has(current.name)) return;
  if (busy) { remoteRetry = setTimeout(onRemoteChange, 2000); return; }
  const y = window.scrollY;
  await route();
  window.scrollTo(0, y);
}
window.addEventListener('cq:remote', onRemoteChange);

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.cqInstallPrompt = e; window.dispatchEvent(new CustomEvent('cq:installable')); });

init();
