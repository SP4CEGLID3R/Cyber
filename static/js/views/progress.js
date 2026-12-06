// Postęp: poziom i XP, seria, tempo kursu; zakładki Przegląd · Czas nauki · Odznaki · Portfolio.
// Nagrody (poziom, odznaki, łupy) mieszkają tutaj i na „Dziś” — nie w trakcie nauki.
import { GET, state } from '../api.js';
import { timeEntriesCard } from '../timeentries.js';
import { fmtDate, h } from '../util.js';
import * as stats from './stats.js';
import * as badges from './badges.js';
import * as portfolio from './portfolio.js';

const TABS = [['przeglad', 'Przegląd'], ['czas', 'Czas nauki'], ['odznaki', 'Odznaki'], ['portfolio', 'Portfolio']];
const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];

export function monthLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Poziom, XP i seria — mały pasek (Dziś) albo karta (Postęp). */
export function levelCard(s, { compact = false } = {}) {
  const L = s.level;
  const st = s.streak;
  const streak = s.paused ? '❄️ pauza — seria zamrożona' : `🔥 ${st.weeks} tyg. serii · ${st.this_week_days}/${st.min_days} dni w tym tygodniu`;
  const bar = h('div', { class: 'lv-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': L.level_span, 'aria-valuenow': L.level_xp,
    'aria-label': `XP do poziomu ${L.level + 1}` }, h('div', { style: { width: `${Math.round(L.progress * 100)}%` } }));
  if (compact) {
    return h('a', { class: 'lv-strip', href: '#/postep', title: `${s.xp} XP łącznie · ${L.level_xp}/${L.level_span} do poziomu ${L.level + 1}` },
      h('span', { class: 'lv-num' }, `Lv ${L.level}`), h('span', { class: 'lv-title' }, L.title), bar,
      h('span', { class: 'lv-xp mono' }, `${s.xp} XP`), h('span', { class: 'lv-streak' }, streak));
  }
  return h('section', { class: 'card lv-card' },
    h('div', { class: 'lv-head' }, h('span', { class: 'lv-big' }, `Lv ${L.level}`),
      h('div', { class: 'lv-body' }, h('div', { class: 'lv-name' }, L.title), bar,
        h('div', { class: 'small muted' }, `${s.xp} XP · ${L.level_xp}/${L.level_span} do poziomu ${L.level + 1}`,
          L.next_title ? ` · „${L.next_title}” od poziomu ${L.next_title_level}` : ''))),
    h('p', { class: 'lv-streak-line' }, streak, ` · najlepsza seria: ${st.best} tyg.`),
    h('p', { class: 'small muted' }, `Odznaki: ${s.badges}/${s.badges_total}`));
}

function paceCard(c) {
  const p = c.pace;
  return h('section', { class: 'card pace-card' },
    h('h3', {}, 'Tempo i prognoza'),
    h('p', {}, h('b', {}, `${Math.round(p.pct * 100)}% kursu`), ` · ${p.done}/${p.total} dni planu`),
    h('p', { class: 'small' }, p.measured
      ? `Ostatnie 4 tygodnie: ${String(p.days_per_week).replace('.', ',')} dnia planu na tydzień. W tym tempie koniec ok. ${monthLabel(p.eta)}.`
      : `Za mało danych o tempie (mniej niż 3 dni w ostatnich 4 tygodniach) — liczę rytm planu: koniec ok. ${monthLabel(p.eta)}.`),
    h('ul', { class: 'cert-list' }, c.certs.map((x) => h('li', {},
      h('b', {}, `🎓 ${x.name}`), ` — tydzień ${x.week}. `,
      x.reached ? 'Jesteś na tym etapie.' : `W tym tempie dojdziesz tam ok. ${monthLabel(x.reach)}.`,
      x.exam_date ? h('span', { class: 'chip' }, x.days_left >= 0 ? `egzamin ${fmtDate(x.exam_date)} · za ${x.days_left} dni` : `egzamin był ${fmtDate(x.exam_date)}`) : null,
      h('div', { class: 'small muted' }, x.why)))),
    h('p', { class: 'small muted' }, 'Datę egzaminu ustawisz w ', h('a', { href: '#/ustawienia' }, 'Ustawieniach'), '.'));
}

export async function render(root, params) {
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'przeglad';
  root.append(h('h1', { class: 'view-title' }, 'Postęp'));
  root.append(h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Postęp' }, TABS.map(([k, label]) =>
    h('a', { class: `tab ${k === tab ? 'on' : ''}`, role: 'tab', 'aria-selected': k === tab ? 'true' : 'false', href: k === 'przeglad' ? '#/postep' : `#/postep?tab=${k}` }, label))));
  const body = h('div', { class: 'tab-body' });
  root.append(body);
  if (tab === 'przeglad') {
    let c = null;
    try { c = await GET('/api/course'); } catch (_) { /* tempo jest dodatkiem */ }
    body.append(h('div', { class: 'grid cols-2 pg-top' }, levelCard(state.summary), c ? paceCard(c) : h('div')));
    const st = h('div');
    body.append(st);
    await stats.render(st, params, { embedded: true });
    return null;
  }
  if (tab === 'czas') {
    const card = timeEntriesCard();
    body.append(h('p', { class: 'muted small' }, 'Czas z timera lekcji i stopera. Popraw wpis, jeśli zapomniałeś zatrzymać timer, albo dodaj naukę poza aplikacją.'), card.el);
    const onRefresh = () => card.refresh();
    window.addEventListener('cq:refresh', onRefresh);
    return () => window.removeEventListener('cq:refresh', onRefresh);
  }
  if (tab === 'odznaki') return badges.render(body, params, { embedded: true });
  return portfolio.render(body, params, { embedded: true });
}
