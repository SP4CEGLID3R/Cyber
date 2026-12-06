// Statystyki: godziny, wykres tygodniowy, podział wg typu dnia i etapu, ukończenie etapów, kalendarz aktywności.
import { GET } from '../api.js';
import { fmtHours, h, ring } from '../util.js';

function weeklyChart(weekly) {
  const W = 720, H = 220, pad = { l: 34, r: 8, t: 14, b: 26 };
  const max = Math.max(1, ...weekly.map((w) => w.hours));
  const step = Math.ceil(max / 4) || 1;
  const top = step * 4;
  const bw = (W - pad.l - pad.r) / weekly.length;
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Godziny nauki w ostatnich tygodniach"><defs><linearGradient id="gb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#00e5ff"/><stop offset="1" stop-color="#b15cff"/></linearGradient></defs>`;
  for (let i = 0; i <= 4; i++) {
    const v = step * i;
    svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#1d2836" stroke-dasharray="${i ? '3 4' : ''}"/><text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end">${v}h</text>`;
  }
  weekly.forEach((w, i) => {
    const x = pad.l + i * bw + bw * 0.18, bwid = bw * 0.64, yy = y(w.hours);
    const d = new Date(w.week_start);
    const lab = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    const cur = i === weekly.length - 1;
    svg += `<rect class="bar" x="${x}" y="${yy}" width="${bwid}" height="${Math.max(0, H - pad.b - yy)}" rx="3" fill="${cur ? '#39ff14' : 'url(#gb)'}" style="filter:drop-shadow(0 0 4px ${cur ? '#39ff14' : '#00e5ff'})"><title>Tydzień od ${lab}: ${w.hours} h</title></rect>`;
    if (weekly.length <= 16 || i % 2 === 0) svg += `<text x="${x + bwid / 2}" y="${H - 8}" text-anchor="middle">${lab}</text>`;
    if (w.hours > 0) svg += `<text x="${x + bwid / 2}" y="${yy - 4}" text-anchor="middle" style="fill:#d8e4f2">${w.hours}</text>`;
  });
  return h('div', { class: 'chart', html: svg + '</svg>' });
}

function hbars(items, labelKey, fmt = fmtHours) {
  const max = Math.max(0.01, ...items.map((i) => i.hours));
  if (!items.length) return h('div', { class: 'muted small' }, 'Brak danych — uruchom timer.');
  return h('div', {}, items.map((i) => h('div', { class: 'hbar', style: { '--c': i.color } },
    h('span', {}, i[labelKey]), h('div', { class: 'track' }, h('div', { style: { width: `${(i.hours / max) * 100}%` } })), h('span', { class: 'num' }, fmt(i.hours)))));
}

function heatmap(days) {
  const lvl = (m) => (m <= 0 ? '' : m < 30 ? 'l1' : m < 60 ? 'l2' : m < 120 ? 'l3' : 'l4');
  return h('div', { class: 'heat', role: 'img', 'aria-label': 'Kalendarz aktywności' },
    days.map((d) => h('div', { class: lvl(d.minutes), title: `${d.date}: ${d.minutes} min` })));
}

export async function render(root, params, opts = {}) {
  const s = await GET('/api/stats');
  const st = s.streak;
  root.append(h(opts.embedded ? 'h2' : 'h1', { class: opts.embedded ? 'view-title sec-title' : 'view-title' }, 'Statystyki'),
    h('div', { class: 'grid cols-4' },
      h('div', { class: 'stat' }, h('div', { class: 'v' }, fmtHours(s.total_hours)), h('div', { class: 'l' }, 'łącznie nauki')),
      h('div', { class: 'stat', style: { '--c': 'var(--green)' } }, h('div', { class: 'v' }, fmtHours(s.this_week_hours)), h('div', { class: 'l' }, 'w tym tygodniu')),
      h('div', { class: 'stat', style: { '--c': 'var(--orange)' } }, h('div', { class: 'v' }, `🔥 ${st.weeks}`), h('div', { class: 'l' }, `tyg. serii (rekord ${st.best}) · ${st.this_week_days}/${st.min_days} dni teraz`)),
      h('div', { class: 'stat', style: { '--c': 'var(--purple)' } }, h('div', { class: 'v' }, `${s.days_done}/${s.days_total}`), h('div', { class: 'l' }, 'dni planu ukończone')),
      h('div', { class: 'stat', style: { '--c': 'var(--yellow)' } }, h('div', { class: 'v' }, s.xp.total), h('div', { class: 'l' }, 'XP łącznie')),
      h('div', { class: 'stat', style: { '--c': 'var(--pink)' } }, h('div', { class: 'v' }, s.sessions), h('div', { class: 'l' }, 'wpisów czasu'))),
    h('div', { style: { height: '1rem' } }),
    h('div', { class: 'card' }, h('h3', {}, 'Godziny na tydzień (ostatnie 16)'), weeklyChart(s.weekly)),
    h('div', { class: 'grid cols-2', style: { marginTop: '1rem' } },
      h('div', { class: 'card' }, h('h3', {}, 'Wg typu dnia'), hbars(s.by_type, 'label')),
      h('div', { class: 'card' }, h('h3', {}, 'Wg etapu'), hbars(s.by_stage.map((x) => ({ ...x, label: x.num !== null && x.num !== undefined ? `Etap ${x.num}` : x.title })), 'label'))),
    h('div', { class: 'card', style: { marginTop: '1rem' } }, h('h3', {}, 'Ukończenie etapów'),
      h('div', { class: 'rings' }, s.stages.map((x) => h('div', { class: 'ring-item' },
        ring(x.pct, { size: 100, color: x.color, label: `${Math.round(x.pct * 100)}%`, sub: `etap ${x.num}` }),
        h('div', { style: { marginTop: '.3rem' } }, x.title), h('div', { class: 'tiny' }, `${x.done}/${x.days} dni`))))),
    h('div', { class: 'card', style: { marginTop: '1rem' } }, h('h3', {}, 'Aktywność (ostatni rok)'), heatmap(s.heatmap),
      h('div', { class: 'row tiny muted', style: { marginTop: '.4rem' } }, 'mniej', h('div', { class: 'heat', style: { gridTemplateRows: '12px' } }, ['', 'l1', 'l2', 'l3', 'l4'].map((c) => h('div', { class: c }))), 'więcej')),
    h('div', { class: 'card', style: { marginTop: '1rem' } }, h('h3', {}, 'Skąd XP'),
      hbars(Object.entries(s.xp.parts).map(([k, v], i) => ({ label: k, hours: v, color: ['#00e5ff', '#39ff14', '#b15cff', '#ffe600', '#ff8c00', '#ff2e63', '#3a86ff', '#9fb3c8'][i % 8] })), 'label', (v) => `${v} XP`)));
}
