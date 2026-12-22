// Kurs: etapy → tygodnie → lekcje (akordeon). Przy każdej lekcji status, czas i postęp kroków,
// pod nią wcięte „Utrwalenie”. Przełącznik „Mapa umiejętności”. Edycja planu — osobny ekran (#/plan).
import { GET, state } from '../api.js';
import { runQuiz } from '../modals.js';
import { h, tone } from '../util.js';
import { monthLabel } from './progress.js';

const LESSON_STATUS = {
  done: ['✓', 'Ukończona', 'ok'],
  doing: ['◐', 'W toku', 'doing'],
  new: ['○', 'Nowa', 'new'],
};
const UTR_STATUS = {
  done: ['✓', 'zrobione', 'ok'],
  partial: ['◐', 'w toku', 'doing'],
  todo: ['!', 'do zrobienia', 'todo'],
  later: ['○', 'po lekcji', 'new'],
};

function loadOpen() {
  try { return new Set(JSON.parse(localStorage.getItem('cq-course-open') || '[]')); } catch (_) { return new Set(); }
}
function saveOpen(set) {
  try { localStorage.setItem('cq-course-open', JSON.stringify([...set])); } catch (_) { /* ignore */ }
}

function bar(done, total, label) {
  return h('span', { class: 'cs-bar', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': done },
    h('span', { style: { width: `${total ? (done / total) * 100 : 0}%` } }));
}

function typeTag(type) {
  const t = ((state.meta && state.meta.day_types) || {})[type] || { icon: '📌', label: type || '', color: '#888' };
  return h('span', { class: 'dtype', style: { '--c': tone(t.color) } }, h('span', { 'aria-hidden': 'true' }, t.icon), ' ', t.label.toLowerCase());
}

function lessonRow(d, week, todayId) {
  const [ico, txt, cls] = LESSON_STATUS[d.status];
  const wd = ((state.meta && state.meta.weekday_labels) || {})[d.weekday] || '';
  const statusTxt = d.status === 'doing' ? `${txt} · ${d.steps_done}/${d.steps_total} kroków` : txt;
  const li = h('li', { class: `cs-lesson st-${cls} ${d.id === todayId ? 'is-today' : ''}` },
    h('div', { class: 'cs-lrow' },
      h('span', { class: `cs-status s-${cls}`, title: statusTxt }, h('span', { class: 'cs-ico', 'aria-hidden': 'true' }, ico), h('span', { class: 'cs-stxt' }, statusTxt)),
      h('span', { class: 'cs-wd' }, wd),
      h('a', { class: 'cs-title', href: `#/lekcja?day=${encodeURIComponent(d.id)}&from=kurs` }, d.title),
      d.id === todayId ? h('span', { class: 'chip cs-now' }, 'teraz') : null,
      typeTag(d.type),
      h('span', { class: 'cs-min mono' }, `${d.minutes} min`),
      bar(d.steps_done, d.steps_total, `Kroki: ${d.steps_done} z ${d.steps_total}`)));
  const u = d.utr;
  if (u.total) {
    const [uico, utxt, ucls] = UTR_STATUS[u.status];
    const label = u.status === 'partial' ? `${u.answered}/${u.total} · ${utxt}` : `${u.total} ${u.total === 1 ? 'pytanie' : 'pytań'} · ${utxt}`;
    const href = `#/utrwal?day=${encodeURIComponent(d.id)}`;
    li.append(h('div', { class: `cs-utr s-${ucls}` },
      h('span', { class: 'cs-ico', 'aria-hidden': 'true' }, uico),
      u.status === 'later' ? h('span', { class: 'cs-utitle' }, 'Utrwalenie') : h('a', { class: 'cs-utitle', href }, 'Utrwalenie'),
      h('span', { class: 'cs-stxt' }, label)));
  }
  if (d.type === 'notatki') {
    li.append(h('div', { class: 'cs-utr cs-weekrev' },
      h('span', { class: 'cs-ico', 'aria-hidden': 'true' }, '🔀'),
      h('a', { class: 'cs-utitle', href: `#/utrwal?week=${encodeURIComponent(week.id)}` }, 'Powtórka tygodnia'),
      h('span', { class: 'cs-stxt' }, 'pytania z całego tygodnia, przemieszane'),
      h('button', { class: 'btn text small', title: 'Skopiuj prompt z notatkami tygodnia do czatu z AI', onClick: () => runQuiz() }, 'Kopiuj prompt do AI')));
  }
  return li;
}

function areaName(id, areas) {
  const a = areas.find((x) => x.id === id);
  return a ? `${a.icon} ${a.label}` : id;
}

function listView(c, todayId) {
  const open = loadOpen();
  const remember = (el, id) => el.addEventListener('toggle', () => { if (el.open) open.add(id); else open.delete(id); saveOpen(open); });
  const certAt = new Map(c.certs.map((x) => [x.week, x]));
  const wrap = h('div', { class: 'cs-list' });
  for (const s of c.stages) {
    const st = h('details', { class: `cs-stage ${s.current ? 'current' : ''}`, style: { '--c': tone(s.color) } });
    st.open = s.current || open.has(s.id);
    remember(st, s.id);
    st.append(h('summary', {},
      h('span', { class: 'cs-snum' }, `Etap ${s.num}`), h('span', { class: 'cs-stitle' }, s.title),
      s.current ? h('span', { class: 'chip cs-now' }, 'teraz') : null,
      h('span', { class: 'cs-count mono' }, `${s.done}/${s.total} dni`), bar(s.done, s.total, `Etap ${s.num}: ${s.done} z ${s.total} dni`)));
    const weeks = h('div', { class: 'cs-weeks' });
    for (const w of s.weeks) {
      const cert = certAt.get(w.num);
      if (cert) {
        weeks.append(h('div', { class: 'cs-cert' }, h('b', {}, `🎓 Kamień milowy: ${cert.name}`),
          ` — w tym tempie ok. ${monthLabel(cert.reach)}`, cert.exam_date ? ` · egzamin ${cert.exam_date}` : '',
          h('div', { class: 'small muted' }, cert.why)));
      }
      const wk = h('details', { class: `cs-week ${w.current ? 'current' : ''}` });
      wk.open = w.current || open.has(w.id);
      remember(wk, w.id);
      wk.append(h('summary', {},
        h('span', { class: 'cs-wnum mono' }, `T${w.num}`), h('span', { class: 'cs-wtitle' }, w.title),
        w.areas.length ? h('span', { class: 'cs-areas' }, w.areas.map((a) => h('span', { class: 'chip small' }, areaName(a, c.areas)))) : null,
        w.current ? h('span', { class: 'chip cs-now' }, 'teraz') : null,
        h('span', { class: 'cs-count mono' }, `${w.done}/${w.total}`), bar(w.done, w.total, `Tydzień ${w.num}: ${w.done} z ${w.total} dni`)));
      const body = h('div', { class: 'cs-wbody' });
      if (w.can_do) body.append(h('p', { class: 'small muted cs-cando' }, 'Po tygodniu umiesz: ', w.can_do));
      body.append(h('ol', { class: 'cs-lessons' }, w.days.map((d) => lessonRow(d, w, todayId))));
      wk.append(body);
      weeks.append(wk);
    }
    st.append(weeks);
    wrap.append(st);
  }
  return wrap;
}

function mapView(c, mastery) {
  const ms = new Map(((mastery && mastery.areas) || []).map((a) => [a.id, a]));
  return h('div', { class: 'skill-map' },
    h('p', { class: 'muted small' }, 'Obszar = tygodnie, których temat lub lekcje dotyczą tej dziedziny (jeden tydzień może należeć do kilku). ',
      'Opanowanie = pytania z tych tygodni, które ostatnio oceniłeś z pamięci na „Dobrze/Łatwo”. Luki widać po niskim opanowaniu.'),
    h('div', { class: 'sk-grid' }, c.areas.map((a) => {
      const m = ms.get(a.id);
      return h('section', { class: `sk-card ${a.total ? '' : 'empty'}` },
        h('div', { class: 'sk-head' }, h('span', { class: 'sk-ico', 'aria-hidden': 'true' }, a.icon), h('h2', { class: 'sk-name' }, a.label),
          h('span', { class: 'sk-pct mono', title: 'opanowanie' }, m && m.total ? `${Math.round(m.pct * 100)}%` : '—')),
        a.total ? [
          h('div', { class: 'sk-row small' }, h('span', {}, 'Opanowanie'), bar(m ? m.mastered : 0, m ? m.total : 0, `${a.label}: opanowane ${m ? m.mastered : 0} z ${m ? m.total : 0} pytań`),
            h('span', { class: 'mono muted' }, m ? `${m.mastered}/${m.total}` : '0')),
          h('div', { class: 'sk-row small' }, h('span', {}, 'Przerobione'), bar(a.done, a.total, `${a.label}: ${a.done} z ${a.total} dni`),
            h('span', { class: 'mono muted' }, `${a.done}/${a.total} dni`)),
          h('p', { class: 'small muted' }, `Tygodnie ${a.weeks.join(', ')}`)]
          : h('p', { class: 'small muted' }, 'Brak tygodni w planie, które skupiają się na tym obszarze.'));
    })));
}

// Meta: co dziś daje największą szansę na pracę — krótko, z miejscem w planie i datą sprawdzenia.
function marketView(m) {
  const old = new Date().toISOString().slice(0, 7) >= m.next_check;
  return h('div', { class: 'mk' },
    h('section', { class: 'mk-plan' }, h('h2', {}, 'Co robić'),
      h('ol', {}, m.plan.map((x) => h('li', {}, x))),
      h('details', {}, h('summary', {}, 'Dlaczego dwa kierunki naraz?'), h('p', { class: 'small muted' }, m.why_two))),
    m.tiers.map((t) => h('section', { class: `mk-tier t-${t.id}` },
      h('div', { class: 'mk-badge', 'aria-hidden': 'true' }, t.id),
      h('div', { class: 'mk-body' }, h('h2', {}, h('span', { class: 'sr-only' }, `Poziom ${t.id}: `), t.label),
        h('ul', {}, t.items.map((i) => h('li', {}, h('b', {}, i.name), h('span', { class: 'mk-where mono' }, i.where), h('p', { class: 'small muted' }, i.why))))))),
    h('details', { class: 'mk-src' }, h('summary', {}, 'Źródła'),
      h('ul', {}, m.sources.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title))))),
    h('p', { class: `small ${old ? 'mk-old' : 'muted'}` }, old ? `Sprawdzone: ${monthLabel(`${m.checked}-01`)}. Pora odświeżyć: rynek mógł się zmienić.`
      : `Sprawdzone: ${monthLabel(`${m.checked}-01`)}. Następny przegląd: ${monthLabel(`${m.next_check}-01`)}.`));
}

export async function render(root, params) {
  const view = ['mapa', 'meta'].includes(params.get('view')) ? params.get('view') : 'lista';
  const [c, mastery] = await Promise.all([GET('/api/course'), view === 'mapa' ? GET('/api/mastery').catch(() => null) : null]);
  const todayId = state.summary.today_id;
  const p = c.pace;
  const allWeeks = c.stages.flatMap((s) => s.weeks);
  const cur = allWeeks.findIndex((w) => w.current);
  root.append(h('h1', { class: 'view-title' }, 'Kurs'),
    h('p', { class: 'cs-summary' }, h('b', {}, `${Math.round(p.pct * 100)}% kursu`),
      cur >= 0 ? ` · tydzień ${cur + 1} z ${allWeeks.length}` : '',
      ` · ${p.measured ? 'w tym tempie' : 'według rytmu planu'} koniec ok. ${monthLabel(p.eta)}`),
    h('div', { class: 'toolbar cs-toolbar' },
      h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Widok kursu' },
        h('a', { class: view === 'lista' ? 'on' : '', role: 'tab', 'aria-selected': String(view === 'lista'), href: '#/kurs' }, 'Lekcje'),
        h('a', { class: view === 'mapa' ? 'on' : '', role: 'tab', 'aria-selected': String(view === 'mapa'), href: '#/kurs?view=mapa' }, 'Mapa umiejętności'),
        h('a', { class: view === 'meta' ? 'on' : '', role: 'tab', 'aria-selected': String(view === 'meta'), href: '#/kurs?view=meta', title: 'Co się opłaca umieć na rynku pracy' }, 'Meta')),
      h('span', { class: 'spacer' }),
      h('a', { class: 'btn ghost small', href: '#/plan', title: 'Edytor planu: etapy, tygodnie, dni, kroki i treść lekcji' }, '✏️ Edytuj plan')),
    view === 'mapa' ? mapView(c, mastery) : view === 'meta' ? marketView(c.market) : listView(c, todayId));
  if (view === 'lista') {
    const now = root.querySelector('.cs-lesson.is-today');
    if (now) setTimeout(() => now.scrollIntoView({ block: 'center' }), 0);
  }
  return null;
}
