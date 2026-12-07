// Postęp: opanowanie materiału, najsłabsze tematy („Ćwicz ten temat”), moduły, kalendarz aktywności, czas nauki,
// tempo i prognoza. Zakładki: Przegląd · Czas nauki (wpisy) · Odznaki · Portfolio.
// Bez rankingów i ozdobników; poziom i XP — mały pasek, seria — opcjonalna (Ustawienia).
import { GET, state } from '../api.js';
import { timeEntriesCard } from '../timeentries.js';
import { fmtDate, h, tone } from '../util.js';
import { timeSection, xpSection } from './stats.js';
import * as badges from './badges.js';
import * as portfolio from './portfolio.js';

const TABS = [['przeglad', 'Przegląd'], ['czas', 'Czas nauki'], ['odznaki', 'Odznaki'], ['portfolio', 'Portfolio']];
const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const WD = ['pn', '', 'śr', '', 'pt', '', 'nd'];

export function monthLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
const pct = (x) => `${Math.round((x || 0) * 100)}%`;

function streakText(s) {
  const st = s.streak;
  if (s.paused) return '❄️ pauza — seria zamrożona';
  return `🔥 ${st.weeks} tyg. serii · ${st.this_week_days}/${st.min_days} dni w tym tygodniu`;
}

/** Poziom, XP i (opcjonalnie) seria — mały pasek (Dziś, Postęp). */
export function levelCard(s) {
  const L = s.level;
  const showStreak = !s.settings || s.settings.show_streak !== false;
  const bar = h('div', { class: 'lv-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': L.level_span, 'aria-valuenow': L.level_xp,
    'aria-label': `XP do poziomu ${L.level + 1}` }, h('div', { style: { width: `${Math.round(L.progress * 100)}%` } }));
  return h('a', { class: 'lv-strip', href: '#/postep?tab=odznaki', title: `${s.xp} XP łącznie · ${L.level_xp}/${L.level_span} do poziomu ${L.level + 1}` +
      (L.next_title ? ` · „${L.next_title}” od poziomu ${L.next_title_level}` : '') },
    h('span', { class: 'lv-num' }, `Lv ${L.level}`), h('span', { class: 'lv-title' }, L.title), bar,
    h('span', { class: 'lv-xp mono' }, `${s.xp} XP`), showStreak ? h('span', { class: 'lv-streak' }, streakText(s)) : null);
}

function bar(value, label, cls = '') {
  return h('span', { class: `pg-bar ${cls}`, role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round((value || 0) * 100) },
    h('span', { style: { width: `${Math.min(100, (value || 0) * 100)}%` } }));
}

// ------------------------------------------------------------ sekcje
function summarySection(m, c) {
  const t = m.total;
  const cal = m.calendar;
  return h('section', { class: 'pg-sec' },
    h('div', { class: 'pg-kpis' },
      h('div', {}, h('b', {}, pct(c.pace.pct)), h('span', {}, `kursu przerobione · ${c.pace.done}/${c.pace.total} dni`)),
      h('div', { title: 'Pytania, których ostatnia ocena z pamięci to „Dobrze” albo „Łatwo”' },
        h('b', {}, `${t.mastered}`), h('span', {}, `z ${t.total} pytań opanowanych (${pct(t.pct)})`)),
      h('div', { title: 'Średnia szansa (z algorytmu powtórek), że pamiętasz pytania, które już widziałeś' },
        h('b', {}, t.memory === null ? '—' : pct(t.memory)), h('span', {}, 'pamięć teraz (widziane pytania)')),
      h('div', {}, h('b', {}, String(cal.active_30)), h('span', {}, `aktywnych dni z 30 · ${String(Math.round(cal.minutes_30 / 6) / 10).replace('.', ',')} h`))));
}

function weakestSection(m) {
  const sec = h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, 'Najsłabsze tematy'));
  if (!m.weakest.length) {
    sec.append(h('p', { class: 'muted' }, m.rated_topics
      ? 'Brak słabych tematów — wszystko, co powtarzałeś, oceniłeś ostatnio na „Dobrze” albo „Łatwo”. ✓'
      : 'Za mało danych. Ukończ lekcję i jej utrwalenie albo zrób powtórki — tematy, które idą Ci najsłabiej, pojawią się tutaj.'));
    return sec;
  }
  sec.append(h('p', { class: 'small muted' }, 'Lekcje z najniższym odsetkiem odpowiedzi „Dobrze/Łatwo” przy ostatnim przypomnieniu. Ćwiczenie zaczyna od pytań, które idą najgorzej.'));
  sec.append(h('ol', { class: 'weak-list' }, m.weakest.map((t) => h('li', {},
    h('div', { class: 'wk-main' },
      h('a', { class: 'wk-title', href: `#/lekcja?day=${encodeURIComponent(t.day_id)}` }, t.title),
      h('span', { class: 'small muted' }, `T${t.week_num} · ${t.week_title}`),
      h('div', { class: 'wk-meta' }, bar(t.recall_pct, `${t.title}: ${pct(t.recall_pct)} dobrze`, 'warnbar'),
        h('span', { class: 'small' }, `${t.mastered} z ${t.recalled} dobrze`, t.weak ? ` · ${t.weak} do poprawy` : '', t.lapses ? ` · zapomniane ${t.lapses}×` : ''))),
    h('a', { class: 'btn ghost small', href: `#/powtorka?practice=1&day=${encodeURIComponent(t.day_id)}` }, 'Ćwicz ten temat')))));
  return sec;
}

function modulesSection(m) {
  const sec = h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, 'Opanowanie według modułów'),
    h('p', { class: 'small muted' }, 'Moduł = tydzień planu. Pierwszy pasek: przerobione dni. Drugi: opanowane pytania (ostatnia ocena z pamięci „Dobrze/Łatwo”).'));
  const list = h('div', { class: 'mod-list' });
  for (const s of m.stages) {
    const days = s.weeks.reduce((a, w) => a + w.days_total, 0);
    const daysDone = s.weeks.reduce((a, w) => a + w.days_done, 0);
    const det = h('details', { class: 'mod-stage', style: { '--c': tone(s.color) } });
    det.open = s.started;
    det.append(h('summary', {}, h('span', { class: 'cs-snum' }, `Etap ${s.num}`), h('span', { class: 'mod-stitle' }, s.title),
      h('span', { class: 'mod-nums small muted' }, s.started ? `${daysDone}/${days} dni · ${s.mastered}/${s.total} pytań` : 'nie zaczęty')));
    const rows = s.weeks.filter((w) => w.started);
    if (!rows.length) det.append(h('p', { class: 'small muted mod-empty' }, 'Jeszcze nic tu nie przerobiłeś.'));
    else {
      det.append(h('div', { class: 'mod-scroll', tabindex: '0', role: 'region', 'aria-label': `Etap ${s.num}: tygodnie` }, h('table', { class: 'mod-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Moduł'), h('th', {}, 'Przerobione'), h('th', {}, 'Opanowane'), h('th', { class: 'num' }, h('span', { class: 'sr-only' }, 'Ćwiczenie')))),
        h('tbody', {}, rows.map((w) => h('tr', {},
          h('td', {}, h('span', { class: 'mono small muted' }, `T${w.num} `), w.title),
          h('td', {}, bar(w.days_done / (w.days_total || 1), `T${w.num}: dni ${w.days_done} z ${w.days_total}`), h('span', { class: 'small muted' }, ` ${w.days_done}/${w.days_total} dni`)),
          h('td', {}, bar(w.pct, `T${w.num}: opanowane ${w.mastered} z ${w.total}`, 'okbar'), h('span', { class: 'small muted' }, ` ${w.mastered}/${w.total}`)),
          h('td', { class: 'num' }, w.recalled ? h('a', { class: 'small', href: `#/powtorka?practice=1&week=${encodeURIComponent(w.id)}` }, 'ćwicz') : null)))))));
    }
    list.append(det);
  }
  sec.append(list);
  return sec;
}

function calendarSection(m, s) {
  const cal = m.calendar;
  const lvl = (d) => (!d.minutes && !d.actions ? 0 : d.minutes < 20 ? 1 : d.minutes < 45 ? 2 : d.minutes < 90 ? 3 : 4);
  const weeks = [];
  cal.days.forEach((d, i) => { if (i % 7 === 0) weeks.push([]); weeks[weeks.length - 1].push(d); });
  let lastMonth = -1;
  const months = weeks.map((w) => {
    const mo = new Date(`${w[0].date}T12:00:00`).getMonth();
    const lab = mo !== lastMonth ? MONTHS[mo] : '';
    lastMonth = mo;
    return h('span', {}, lab);
  });
  const grid = h('div', { class: 'cal', role: 'img', 'aria-label': `Kalendarz aktywności: ${cal.active_30} aktywnych dni w ostatnich 30` },
    h('div', { class: 'cal-months', 'aria-hidden': 'true' }, months),
    h('div', { class: 'cal-wd', 'aria-hidden': 'true' }, WD.map((x) => h('span', {}, x))),
    h('div', { class: 'cal-grid' }, weeks.map((w) => h('div', { class: 'cal-col' }, w.map((d) => h('span', {
      class: `c${lvl(d)}`,
      title: `${fmtDate(d.date)}: ${d.minutes} min${d.reviews ? ` · ${d.reviews} powtórek` : ''}${d.lessons ? ` · ukończone lekcje: ${d.lessons}` : ''}${!d.minutes && d.actions ? ` · ${d.actions} działań` : ''}`,
    }))))));
  const showStreak = s.show_streak;
  return h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, 'Kalendarz aktywności'),
    h('div', { class: 'card cal-card', tabindex: '0', role: 'region', 'aria-label': 'Kalendarz aktywności — przewiń w poziomie' }, grid,
      h('div', { class: 'cal-legend small muted' }, 'mniej', [0, 1, 2, 3, 4].map((i) => h('span', { class: `c${i}` })), 'więcej',
        h('span', { class: 'spacer' }), 'minuty: timer + powtórki (~20 s na pytanie)'),
      showStreak ? h('p', { class: 'small', style: { margin: '.6rem 0 0' } }, streakText(state.summary), ` · najlepsza: ${m.streak.best} tyg. `,
        h('span', { class: 'muted' }, `Seria liczy tygodnie z min. ${m.streak.min_days} dniami nauki — dni wolne jej nie przerywają.`)) : null));
}

function paceSection(c) {
  const p = c.pace;
  return h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, 'Tempo i prognoza'),
    h('div', { class: 'card pace-card' },
      h('p', {}, p.measured
        ? `Ostatnie 4 tygodnie: ${String(p.days_per_week).replace('.', ',')} dnia planu na tydzień. W tym tempie koniec kursu ok. ${monthLabel(p.eta)}.`
        : `Za mało danych o tempie (mniej niż 3 ukończone dni w ostatnich 4 tygodniach) — liczę rytm planu: koniec ok. ${monthLabel(p.eta)}.`),
      h('ul', { class: 'cert-list' }, c.certs.map((x) => h('li', {},
        h('b', {}, `🎓 ${x.name}`), ` — tydzień ${x.week}. `,
        x.reached ? 'Jesteś na tym etapie.' : `W tym tempie dojdziesz tam ok. ${monthLabel(x.reach)}.`,
        x.exam_date ? h('span', { class: 'chip' }, x.days_left >= 0 ? `egzamin ${fmtDate(x.exam_date)} · za ${x.days_left} dni` : `egzamin był ${fmtDate(x.exam_date)}`) : null,
        h('div', { class: 'small muted' }, x.why)))),
      h('p', { class: 'small muted' }, 'Datę egzaminu ustawisz w ', h('a', { href: '#/ustawienia' }, 'Ustawieniach'), '.')));
}

export async function render(root, params) {
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'przeglad';
  root.append(h('h1', { class: 'view-title' }, 'Postęp'));
  root.append(h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Postęp' }, TABS.map(([k, label]) =>
    h('a', { class: `tab ${k === tab ? 'on' : ''}`, role: 'tab', 'aria-selected': k === tab ? 'true' : 'false', href: k === 'przeglad' ? '#/postep' : `#/postep?tab=${k}` }, label))));
  const body = h('div', { class: 'tab-body progress-page' });
  root.append(body);
  if (tab === 'przeglad') {
    const [m, c, st] = await Promise.all([GET('/api/mastery'), GET('/api/course'), GET('/api/stats')]);
    body.append(levelCard(state.summary), summarySection(m, c), weakestSection(m), modulesSection(m), calendarSection(m, m), timeSection(st), paceSection(c));
    return null;
  }
  if (tab === 'czas') {
    const card = timeEntriesCard();
    body.append(h('p', { class: 'muted small' }, 'Czas z timera lekcji i stopera. Popraw wpis, jeśli zapomniałeś zatrzymać timer, albo dodaj naukę poza aplikacją.'), card.el);
    const onRefresh = () => card.refresh();
    window.addEventListener('cq:refresh', onRefresh);
    return () => window.removeEventListener('cq:refresh', onRefresh);
  }
  if (tab === 'odznaki') {
    const cleanup = await badges.render(body, params, { embedded: true });
    try { body.append(xpSection(await GET('/api/stats'))); } catch (_) { /* dodatek */ }
    return cleanup;
  }
  return portfolio.render(body, params, { embedded: true });
}
