// Efekty: dźwięki (WebAudio), konfetti, glitch, toasty, powiadomienia.
import { state } from './api.js';
import { h } from './util.js';

const settings = () => (state.summary && state.summary.settings) || { sounds: true, calm: false, notifications: true };
const calm = () => !!settings().calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- dźwięki
let ctx = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'square', vol = 0.06, slide = 0 } = {}) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + start;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  click: () => tone(880, 0, 0.05, { type: 'triangle', vol: 0.04 }),
  step: () => { tone(660, 0, 0.09, { type: 'triangle' }); tone(990, 0.08, 0.14, { type: 'triangle' }); },
  timer: () => { [0, 0.25, 0.5].forEach((t) => tone(1046, t, 0.16, { type: 'sine', vol: 0.12 })); },
  day: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.09, 0.22, { type: 'square', vol: 0.05 })); tone(1568, 0.5, 0.5, { type: 'triangle', vol: 0.06 }); },
  level: () => { for (let i = 0; i < 6; i++) tone(200 + i * 160, i * 0.06, 0.12, { type: 'sawtooth', vol: 0.04, slide: 300 }); tone(1760, 0.42, 0.6, { type: 'square', vol: 0.05 }); },
  loot: () => { tone(988, 0, 0.08, { type: 'square', vol: 0.05 }); tone(1319, 0.08, 0.25, { type: 'square', vol: 0.05 }); },
  badge: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.18, { type: 'triangle', vol: 0.07 })); },
  hit: () => tone(180, 0, 0.18, { type: 'sawtooth', vol: 0.08, slide: -120 }),
  boss: () => { [196, 247, 294, 392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.1, 0.3, { type: 'sawtooth', vol: 0.05 })); },
};

export function sound(name, force = false) {
  if (!force && !settings().sounds) return;
  try { (SOUNDS[name] || SOUNDS.click)(); } catch (_) { /* brak audio */ }
}

// ---------------------------------------------------------------- toasty
export function toast(content, { icon = '', kind = '', color = '', timeout = 4200 } = {}) {
  const root = document.getElementById('toasts');
  const t = h('div', { class: `toast ${kind}`, style: color ? { '--c': color } : null, role: 'status' },
    icon ? h('span', { class: 'ti' }, icon) : null, h('div', {}, content));
  root.append(t);
  while (root.children.length > 5) root.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, timeout);
  t.addEventListener('click', () => t.remove());
  return t;
}
export const toastError = (msg) => toast(msg, { icon: '⚠️', kind: 'err', timeout: 6000 });

export function floatXP(n, x, y) {
  if (!n) return;
  const el = h('div', { class: 'xp-float', style: { left: (x ?? window.innerWidth / 2) + 'px', top: (y ?? 90) + 'px' } }, `${n > 0 ? '+' : ''}${n} XP`);
  if (n < 0) el.style.color = 'var(--pink)';
  document.body.append(el);
  setTimeout(() => el.remove(), 1400);
}

// ---------------------------------------------------------------- konfetti
const COLORS = ['#00e5ff', '#39ff14', '#ff2e63', '#b15cff', '#ffe600', '#ff8c00'];
export function confetti(amount = 160) {
  if (calm()) return;
  const cv = document.getElementById('confetti');
  const c = cv.getContext('2d');
  cv.width = window.innerWidth; cv.height = window.innerHeight;
  const parts = Array.from({ length: amount }, () => ({
    x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.35,
    vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, s: 4 + Math.random() * 6,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, c: COLORS[(Math.random() * COLORS.length) | 0],
    shape: Math.random() < 0.3 ? 'txt' : 'rect', ch: Math.random() < 0.5 ? '0' : '1',
  }));
  const start = performance.now();
  function frame(now) {
    const t = now - start;
    c.clearRect(0, 0, cv.width, cv.height);
    for (const p of parts) {
      p.vy += 0.42; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      c.save(); c.globalAlpha = Math.max(0, 1 - t / 3000); c.translate(p.x, p.y); c.rotate(p.r);
      c.fillStyle = p.c; c.shadowColor = p.c; c.shadowBlur = 8;
      if (p.shape === 'txt') { c.font = `bold ${p.s * 2.4}px monospace`; c.fillText(p.ch, 0, 0); }
      else c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      c.restore();
    }
    if (t < 3000) requestAnimationFrame(frame); else c.clearRect(0, 0, cv.width, cv.height);
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- glitch
export function glitch(text, sub = '', ms = 2600) {
  const ov = document.getElementById('glitch-overlay');
  if (calm()) { toast(h('div', {}, h('b', {}, text), h('div', { class: 'small' }, sub)), { icon: '⬆️', color: 'var(--green)' }); return; }
  ov.innerHTML = '';
  ov.append(h('div', { class: 'gl', 'data-text': text }, text), h('div', { class: 'gs' }, sub));
  ov.classList.remove('hidden');
  setTimeout(() => ov.classList.add('hidden'), ms);
}

// ---------------------------------------------------------------- powiadomienia
export async function askNotifications() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') return Notification.requestPermission();
  return Notification.permission;
}

export function notify(title, body) {
  if (!settings().notifications || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, { body, icon: '/static/icons/icon-192.png', tag: 'cyber-quest', renotify: true });
    n.onclick = () => { window.focus(); n.close(); };
  } catch (_) {
    navigator.serviceWorker?.ready.then((reg) => reg.showNotification(title, { body, icon: '/static/icons/icon-192.png' })).catch(() => {});
  }
}

// ---------------------------------------------------------------- zdarzenia gry
const RARITY_COLOR = { 'zwykły': 'var(--c-example)', 'rzadki': 'var(--blue)', 'epicki': 'var(--purple)', 'legendarny': 'var(--orange)' };

// W lekcji, utrwaleniu i powtórkach: cisza. Tylko małe „+N XP” przy odhaczonym kroku,
// a łupy, odznaki, nowy poziom i konfetti czekają na ekran końcowy (playRewards).
let quiet = null;
export function setQuiet(on) { quiet = on ? (quiet || { events: [] }) : null; }
export const isQuiet = () => !!quiet;
/** Zabiera zebrane w ciszy zdarzenia (i czyści kolejkę). */
export function takeRewards() { const ev = quiet ? quiet.events : []; if (quiet) quiet.events = []; return ev; }
/**
 * Koniec cichego widoku: nagrody, których nie pokazał ekran końcowy, nie przepadają.
 * Jeśli następny widok też jest cichy (np. lekcja → utrwalenie), czekają na jego ekran końcowy;
 * inaczej odgrywamy je od razu (bez ponownego „+XP”, bo XP już się naliczyło).
 */
export function stopCelebration() {
  celebration.forEach((id) => clearTimeout(id)); celebration.clear();
  const ov = document.getElementById('glitch-overlay');
  if (ov) ov.classList.add('hidden');
}

export function releaseQuiet() {
  stopCelebration();
  const pending = takeRewards().map((ev) => ({ ...ev, xp_gain: 0 }));
  quiet = null;
  if (!pending.length) return;
  setTimeout(() => {
    if (quiet) { quiet.events.push(...pending); return; }
    pending.forEach((ev, i) => setTimeout(() => playEvents(ev), i * 200));
  }, 250);
}

export function inlineXP(n, origin) {
  if (!n || n < 0) return;
  const at = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
  const el = h('div', { class: 'xp-inline', role: 'status', 'aria-live': 'polite',
    style: { left: `${at ? at.right + 8 : window.innerWidth / 2}px`, top: `${at ? at.top + at.height / 2 - 11 : 90}px` } }, `+${n} XP`);
  document.body.append(el);
  setTimeout(() => el.remove(), 1100);
}

export function handleEvents(ev, origin) {
  if (!ev) return;
  if (quiet) {
    if (ev.xp_gain > 0) inlineXP(ev.xp_gain, origin);
    if (ev.loot || ev.day_completed || ev.boss_defeated || ev.level_up || (ev.new_badges || []).length || ev.xp_gain) quiet.events.push(ev);
    return;
  }
  playEvents(ev, origin);
}

/** Pełna oprawa nagród (poza lekcją albo na ekranie końcowym). */
export function playEvents(ev, origin) {
  if (!ev) return;
  const at = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
  if (ev.xp_gain) floatXP(ev.xp_gain, at ? at.left + at.width / 2 : undefined, at ? at.top : undefined);
  let delay = 0;
  if (ev.loot) {
    sound('loot');
    toast(h('div', {}, h('b', {}, 'LOOT! '), `${ev.loot.name} `, h('span', { class: 'chip', style: { '--c': RARITY_COLOR[ev.loot.rarity] } }, ev.loot.rarity), h('div', { class: 'small muted' }, `+${ev.loot.xp} XP bonusu`)),
      { icon: '🎁', color: RARITY_COLOR[ev.loot.rarity] });
    delay += 400;
  }
  if (ev.day_completed) {
    setTimeout(() => { sound('day'); confetti(); toast(h('div', {}, h('b', {}, 'Dzień ukończony!'), h('div', { class: 'small' }, 'Następny czeka w „Dziś”. Dobra robota.')), { icon: '🎉', color: 'var(--green)' }); }, delay);
    delay += 600;
  }
  if (ev.boss_defeated) {
    setTimeout(() => { sound('boss'); confetti(260); glitch('BOSS POKONANY', '+250 XP'); }, delay);
    delay += 2800;
  }
  if (ev.level_up) {
    const L = ev.level_up;
    setTimeout(() => { sound('level'); glitch(`LEVEL ${L.level}`, L.title); }, delay);
    delay += 2800;
  }
  for (const b of ev.new_badges || []) {
    setTimeout(() => { sound('badge'); toast(h('div', {}, h('div', { class: 'tiny muted' }, 'NOWA ODZNAKA'), h('b', {}, b.name), h('div', { class: 'small muted' }, b.desc)), { icon: b.icon, color: 'var(--yellow)', timeout: 5500 }); }, delay);
    delay += 500;
  }
}

const celebration = new Set(); // opóźnione efekty ekranu końcowego — anulowane po wyjściu z ekranu
/** Ekran końcowy lekcji/sesji: zbiera nagrody z kolejki i odpala oprawę (dźwięk, konfetti, glitch). */
export function celebrateRewards(events, { effects = true } = {}) {
  const agg = { xp: 0, loot: [], badges: [], level: null, boss: false, day: false };
  for (const e of events || []) {
    agg.xp += e.xp_gain > 0 ? e.xp_gain : 0;
    if (e.loot) agg.loot.push(e.loot);
    if (e.level_up && (!agg.level || e.level_up.level > agg.level.level)) agg.level = e.level_up;
    agg.badges.push(...(e.new_badges || []));
    agg.boss = agg.boss || !!e.boss_defeated;
    agg.day = agg.day || !!e.day_completed;
  }
  if (!effects) return agg;
  let t = 0;
  const later = (fn, ms) => { const id = setTimeout(() => { celebration.delete(id); fn(); }, ms); celebration.add(id); };
  if (agg.day || agg.boss || agg.loot.length || agg.badges.length || agg.level) {
    sound(agg.boss ? 'boss' : 'day'); confetti(agg.boss ? 260 : 170); t += 700;
  }
  if (agg.loot.length) { later(() => sound('loot'), t); t += 400; }
  if (agg.badges.length) { later(() => sound('badge'), t); t += 500; }
  if (agg.boss) { later(() => glitch('BOSS POKONANY', '+250 XP'), t); t += 2800; }
  if (agg.level) { const L = agg.level; later(() => { sound('level'); glitch(`LEVEL ${L.level}`, L.title); }, t); }
  return agg;
}
