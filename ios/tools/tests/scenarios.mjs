// Scenariusze dla silnika JS w aplikacji iPhone. Zegar podajemy jako chwilę UTC; strefę daje system (TZ), jak na telefonie.
import parity from '../../../web-tests/parity/scenario.mjs';

const G = (url, save) => ({ req: ['GET', url, null], ...(save ? { save } : {}) });
const P = (url, body, save) => ({ req: ['POST', url, body], ...(save ? { save } : {}) });
const U = (url, body) => ({ req: ['PUT', url, body] });
const T = (iso) => ({ clock: iso });

const lesson = [
  G('/api/day/t0-d1', { s0: 'day.steps.0.id', s1: 'day.steps.1.id' }),
  G('/api/questions/t0-d1', { q0: 'questions.0.id', q1: 'questions.1.id', q2: 'questions.2.id' }),
  P('/api/answers', { day_id: 't0-d1', qid: '{q0}', grade: 'ok', text: '', ctx: 'utrwalenie' }),
  P('/api/answers', { day_id: 't0-d1', qid: '{q1}', grade: 'wrong', text: 'zażółć gęślą jaźń 🦆', ctx: 'utrwalenie' }),
  P('/api/days/t0-d1', { done: true }),
];
const evening = [G('/api/today'), G('/api/sleep'), G('/api/sleep/evening', { e0: 'items.0.id', d0: 'items.0.day_id', e1: 'items.1.id', d1: 'items.1.day_id' }),
  P('/api/sleep/evening', { qid: '{e0}', day_id: '{d0}', ok: true }), P('/api/sleep/evening', { qid: '{e1}', day_id: '{d1}', ok: false }),
  P('/api/sleep/evening', { done: true, todo: '  kupić mleko ąę  ' }), G('/api/today'), G('/api/sleep')];
const look = [G('/api/today'), G('/api/sleep'), G('/api/sleep/morning'), G('/api/summary')];
const morning = [...look, P('/api/sleep/morning', { qid: '{e1}', rating: 1 }), P('/api/sleep/morning', { qid: '{e0}', rating: 3 }), P('/api/sleep/morning', { qid: 'nie-ma', rating: 3 }), ...look, G('/api/reviews')];
const timer = (from, mid, to) => [T(from), P('/api/timer/start', { mode: 'free', topic: 'x', day_id: 't0-d1' }), T(mid), G('/api/timer'), P('/api/timer/pause'),
  T(to), P('/api/timer/resume'), P('/api/timer/stop'), G('/api/time'), G('/api/stats')];

export const SCENARIOS = {
  parity: { tz: 'Europe/Warsaw', rng: parity.rng, start: parity.clock, steps: parity.steps },
  // doba nauki od 4:00: sesja po północy należy do poprzedniego dnia, 3:59 to jeszcze noc, 4:00 już rano
  noc: { tz: 'Europe/Warsaw', rng: [0.5], start: '2027-01-12T19:00:00Z', steps: [...lesson, G('/api/today'), T('2027-01-12T23:30:00Z'), ...evening, T('2027-01-13T02:59:59Z'), ...look, T('2027-01-13T03:00:00Z'), ...morning, T('2027-01-14T03:00:01Z'), ...look] },
  // noc krótsza i dłuższa o godzinę (28.03 i 31.10.2027)
  wiosna: { tz: 'Europe/Warsaw', rng: [0.5], start: '2027-03-27T18:00:00Z', steps: [...lesson, T('2027-03-27T21:10:00Z'), ...evening, T('2027-03-28T00:59:00Z'), ...look, T('2027-03-28T01:30:00Z'), ...look, T('2027-03-28T02:30:00Z'), ...morning, ...timer('2027-03-28T00:50:00Z', '2027-03-28T01:10:00Z', '2027-03-28T01:20:00Z')] },
  jesien: { tz: 'Europe/Warsaw', rng: [0.5], start: '2027-10-30T17:00:00Z', steps: [...lesson, T('2027-10-30T20:10:00Z'), ...evening, T('2027-10-31T01:30:00Z'), ...look, T('2027-10-31T02:30:00Z'), ...look, T('2027-10-31T03:05:00Z'), ...morning, ...timer('2027-10-31T00:50:00Z', '2027-10-31T01:10:00Z', '2027-10-31T01:20:00Z')] },
  nowyjork: { tz: 'America/New_York', rng: [0.5], start: '2027-01-13T01:00:00Z', steps: [...lesson, T('2027-01-13T03:30:00Z'), ...evening, T('2027-01-13T08:59:00Z'), ...look, T('2027-01-13T09:00:00Z'), ...morning] },
  kathmandu: { tz: 'Asia/Kathmandu', rng: [0.5], start: '2027-01-12T14:00:00Z', steps: [...lesson, T('2027-01-12T16:30:00Z'), ...evening, T('2027-01-12T22:14:00Z'), ...look, T('2027-01-12T22:15:00Z'), ...morning] },
  ustawienia: { tz: 'Europe/Warsaw', rng: [0.5], start: '2027-01-12T19:00:00Z', steps: [...[0, 17, 23, 5, 'x', null].flatMap((v) => [U('/api/settings', { evening_from: v }), G('/api/settings'), G('/api/today')])] },
};

/** Podmienia Date (bieżąca chwila) i Math.random w kontekście, w którym zostanie wykonane. */
export const MOCK = `(() => {
  const D = Date; let now = 0; let seq = [0.5], i = 0;
  class MockDate extends D { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  globalThis.Date = MockDate; Math.random = () => seq[i++ % seq.length];
  return { set: (ms) => { now = ms; }, rng: (s) => { seq = s; i = 0; } };
})()`;

const getPath = (o, p) => p.split('.').reduce((a, k) => (Array.isArray(a) ? a[Number(k) < 0 ? a.length + Number(k) : Number(k)] : a[k]), o);

/** Wykonuje scenariusz. call(method, url, body) → odpowiedź albo rzuca {status, detail}; note(path, content) — zapis pliku „z zewnątrz”. */
export async function drive(sc, { clock, call, note }) {
  clock.set(Date.parse(sc.start));
  clock.rng(sc.rng);
  const saved = {};
  const out = [];
  for (const st of sc.steps) {
    if (st.clock) { clock.set(Date.parse(st.clock)); continue; }
    if (st.note) { await note(st.note, st.content); continue; }
    let [m, url, body] = st.req;
    for (const [k, v] of Object.entries(saved)) {
      url = url.split(`{${k}}`).join(String(v));
      if (body != null) body = JSON.parse(JSON.stringify(body).split(`{${k}}`).join(String(v)));
    }
    let data;
    try { data = await call(m, url, body ?? undefined); } catch (e) {
      if (!e.status) throw new Error(`${m} ${url}: ${e.message}\n${e.stack}`);
      data = { __status: e.status, detail: e.detail };
    }
    for (const [k, p] of Object.entries(st.save || {})) { try { saved[k] = getPath(data, p); } catch (_) { saved[k] = null; } }
    out.push({ req: `${m} ${url}`, data });
  }
  return out;
}
