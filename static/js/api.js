// Klient API + wspólny stan aplikacji.

export const state = {
  summary: null,
  meta: null,
  timer: null,          // widok timera z serwera
  timerAt: 0,           // performance.now() w chwili odebrania
  listeners: new Set(),
};

/** Wersja web (Firebase): dane na koncie, bez lokalnego serwera, vaulta na dysku i gita. */
export const isWeb = () => (state.meta && state.meta.platform) === 'web';

export function onSummary(fn) { state.listeners.add(fn); return () => state.listeners.delete(fn); }

export function setSummary(s) {
  if (!s) return;
  state.summary = s;
  if (s.timer) setTimer(s.timer);
  for (const fn of state.listeners) { try { fn(s); } catch (e) { console.error(e); } }
}

// Wersja web nie ma gita: „Dziennik + commit” to po prostu „Dziennik”, a notatki zapisują się same.
const WEB_TEXTS = [['Dziennik + commit', 'Dziennik'], ['Kliknij „Commit”, żeby zapisać notatki w Git.', 'Gotowe. Notatki i postęp zapisują się same na Twoim koncie.']];
function webTexts(url, data) {
  if (!/^\/api\/(day\/|today)/.test(url)) return data;
  let s = JSON.stringify(data);
  for (const [a, b] of WEB_TEXTS) s = s.replaceAll(a, b);
  return JSON.parse(s);
}

export function setTimer(t) {
  if (t && t.step && isWeb()) t.step.text = t.step.text.replace(...WEB_TEXTS[0]);
  state.timer = t;
  state.timerAt = performance.now();
}

let eventHandler = () => {};
export function setEventHandler(fn) { eventHandler = fn; }

// Wersja web (Firebase): logika działa w przeglądarce — boot.js ustawia globalThis.CQ_BACKEND
// z metodą handle(method, url, body) zwracającą dane (lub rzucającą Error z komunikatem).
function backend() { return globalThis.CQ_BACKEND || null; }

function applyData(data) {
  if (data && typeof data === 'object') {
    if (data.timer) setTimer(data.timer);
    if (data.summary) setSummary(data.summary);
    if (data.events) eventHandler(data.events);
  }
  return data;
}

export async function api(method, url, body) {
  const be = backend();
  if (be) return applyData(webTexts(url, await be.handle(method, url, body === undefined ? undefined : JSON.parse(JSON.stringify(body)))));
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, opts);
  } catch (e) {
    throw new Error('Brak połączenia z serwerem Cyber Quest. Czy aplikacja działa?');
  }
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  if (!res.ok) {
    let msg = (data && data.detail) || `Błąd ${res.status}`;
    if (Array.isArray(msg)) msg = msg.map((m) => m.msg).join('; ');
    throw new Error(msg);
  }
  return applyData(data);
}

// Zapis przy zamykaniu karty: na serwerze lokalnym fetch z keepalive, w wersji web — backend w przeglądarce.
export function apiBeacon(method, url, body) {
  const be = backend();
  if (be) { be.handle(method, url, body).catch(() => {}); return; }
  try {
    fetch(url, { method, keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (_) { /* ignore */ }
}

export const GET = (u) => api('GET', u);
export const POST = (u, b = {}) => api('POST', u, b);
export const PUT = (u, b = {}) => api('PUT', u, b);
export const DEL = (u) => api('DELETE', u);
