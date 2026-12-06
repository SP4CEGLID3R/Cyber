// Czas nauki (sekcja „Postępu”): godziny łącznie i w tym tygodniu, wykres tygodniowy, podział wg typu dnia.
// Jeden akcent (kolor etapu); kolor mają tylko typy dni, bo niosą znaczenie (ikona + etykieta + kolor).
import { state } from '../api.js';
import { fmtHours, h } from '../util.js';

export function weeklyBars(weekly) {
  const max = Math.max(1, ...weekly.map((w) => w.hours));
  const top = Math.ceil(max);
  return h('div', { class: 'wk-chart', role: 'img', 'aria-label': `Godziny nauki w ostatnich ${weekly.length} tygodniach` },
    h('div', { class: 'wk-axis', 'aria-hidden': 'true' }, h('span', {}, `${top} h`), h('span', {}, `${Math.round(top / 2 * 10) / 10} h`), h('span', {}, '0')),
    h('ol', { class: 'wk-bars' }, weekly.map((w, i) => {
      const d = new Date(`${w.week_start}T12:00:00`);
      const lab = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
      return h('li', { class: i === weekly.length - 1 ? 'cur' : '', title: `Tydzień od ${lab}: ${fmtHours(w.hours)}` },
        h('span', { class: 'wk-val' }, i === weekly.length - 1 && w.hours ? String(Math.round(w.hours * 10) / 10).replace('.', ',') : ''), // wartość tylko dla bieżącego tygodnia, reszta w dymku
        h('span', { class: 'wk-bar' }, h('span', { style: { height: `${(w.hours / top) * 100}%` } })),
        h('span', { class: 'wk-lab' }, i % 2 === (weekly.length - 1) % 2 ? lab : ''));
    })));
}

export function hbars(items, labelKey, fmt = fmtHours) {
  const max = Math.max(0.01, ...items.map((i) => i.hours));
  if (!items.length) return h('p', { class: 'muted small' }, 'Brak danych — czas liczy timer lekcji i stoper.');
  return h('div', {}, items.map((i) => h('div', { class: 'hbar', style: { '--c': i.color || 'var(--accent)' } },
    h('span', {}, i[labelKey]), h('div', { class: 'track' }, h('div', { style: { width: `${(i.hours / max) * 100}%` } })), h('span', { class: 'num' }, fmt(i.hours)))));
}

/** Sekcja „Czas nauki” z danych /api/stats. */
export function timeSection(s) {
  const types = (state.meta && state.meta.day_types) || {};
  return h('section', { class: 'pg-sec' },
    h('h2', { class: 'pg-h' }, 'Czas nauki'),
    h('div', { class: 'pg-kpis' },
      h('div', {}, h('b', {}, fmtHours(s.total_hours)), h('span', {}, 'łącznie')),
      h('div', {}, h('b', {}, fmtHours(s.this_week_hours)), h('span', {}, 'w tym tygodniu')),
      h('div', {}, h('b', {}, String(s.sessions)), h('span', {}, 'wpisów czasu'))),
    h('div', { class: 'grid cols-2' },
      h('div', { class: 'card' }, h('h3', {}, 'Godziny w tygodniu (ostatnie 16)'), weeklyBars(s.weekly)),
      h('div', { class: 'card' }, h('h3', {}, 'Według typu dnia'),
        hbars(s.by_type.map((x) => ({ ...x, label: `${(types[x.type] || {}).icon || ''} ${x.label.toLowerCase()}`.trim() })), 'label'))));
}

/** „Skąd XP” — w zakładce Odznaki (nagrody mieszkają razem). */
export function xpSection(s) {
  const parts = Object.entries(s.xp.parts).filter(([, v]) => v > 0);
  return h('section', { class: 'card', style: { marginTop: '1.5rem' } }, h('h3', {}, 'Skąd XP'),
    parts.length ? hbars(parts.map(([k, v]) => ({ label: k, hours: v })), 'label', (v) => `${v} XP`)
      : h('p', { class: 'muted small' }, 'Jeszcze nic — XP dostajesz głównie za lekcje, utrwalenie i powtórki.'));
}
