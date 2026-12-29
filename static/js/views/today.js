// Ekran „Dziś”: jedna karta główna (zaległe powtórki → lekcja w toku → utrwalenie → następna lekcja),
// pod nią plan dnia (2–4 pozycje), cel dzienny w minutach, postęp kursu i poziom. Stoper (tryb wolny) startuje stąd.
import { GET, POST, state } from '../api.js';
import { toast, toastError } from '../fx.js';
import { ask, modal, openJournal, runQuiz } from '../modals.js';
import { startFree, startSession, stopTimer, timerNow, togglePause } from '../timercore.js';
import { fmtClock, h, tone } from '../util.js';
import { renderInline } from '../md.js';
import { levelCard, monthLabel } from './progress.js';

const PLAN_ICON = { reviews: '🔁', lesson: '📖', utr: '🧠', week: '🔀', sleep: '🌙' };

const lessonHref = (id) => `#/lekcja?day=${encodeURIComponent(id)}`;
const utrHref = (id) => `#/utrwal?day=${encodeURIComponent(id)}`;

function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
}

function openStopwatch() {
  const topics = [...new Set(Object.keys((state.meta && state.meta.topic_ideas) || {}))];
  const inp = h('input', { type: 'text', list: 'sw-topics', placeholder: 'np. Wireshark, książka, CTF…', 'aria-label': 'Temat' });
  const go = () => { close(); startFree(inp.value.trim() || 'Nauka własna', state.summary.today_id); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const close = modal('Stoper (tryb wolny)', h('div', { class: 'grid' },
    h('p', { class: 'small muted' }, 'Liczy czas dowolnej nauki poza lekcją. Wpis trafi do bieżącego dnia i do celu dziennego. Spacja = pauza.'),
    h('label', { class: 'field' }, 'Temat', inp), h('datalist', { id: 'sw-topics' }, topics.map((x) => h('option', { value: x })))),
  { actions: [h('button', { class: 'btn ghost', onClick: () => close() }, 'Anuluj'), h('button', { class: 'btn solid', onClick: go }, '▶ Start')] });
  setTimeout(() => inp.focus(), 0);
}

export async function render(root) {
  let data = null;

  let loadedAt = 0;
  async function load() {
    try { data = await GET('/api/today'); loadedAt = Date.now(); draw(); } catch (e) { toastError(e.message); }
  }

  // ------------------------------------------------------------ karta główna
  function lessonMeta(t) {
    const day = t.day;
    return [`Tydzień ${t.week.num}`, day.weekday_label, `${t.type_meta.icon} ${t.type_meta.label.toLowerCase()}`, `${day.minutes} min`].filter(Boolean).join(' · ');
  }

  function lessonCard(t, resume) {
    const day = t.day;
    const steps = day.steps;
    const done = steps.filter((x) => x.done).length;
    const cur = steps.find((x) => !x.done);
    const tm = timerNow();
    const active = tm && tm.day_id === day.id && tm.mode === 'session';
    const href = lessonHref(day.id);
    return h('section', { class: 'today-card', style: { '--accent': tone(t.stage.color) } },
      h('div', { class: 'tc-meta' }, resume ? `W toku · ${lessonMeta(t)}` : lessonMeta(t)),
      h('h1', { class: 'tc-title' }, (t.lesson && t.lesson.title) || day.title),
      t.lesson && t.lesson.goal ? h('p', { class: 'tc-goal' }, renderInline(t.lesson.goal)) : null,
      h('div', { class: 'tc-progress', role: 'progressbar', 'aria-label': 'Kroki lekcji', 'aria-valuemin': 0, 'aria-valuemax': steps.length, 'aria-valuenow': done },
        h('div', { style: { width: `${steps.length ? (done / steps.length) * 100 : 0}%` } })),
      h('div', { class: 'tc-now' }, cur ? [h('span', { class: 'muted' }, resume ? 'Teraz: ' : 'Zaczynasz od: '), cur.text, h('span', { class: 'muted' }, ` · ${done}/${steps.length} kroków`)] : 'Wszystkie kroki zrobione'),
      h('div', { class: 'tc-actions' },
        h('a', { class: 'btn huge solid', href, title: 'Lekcja w trybie skupienia (skrót: l)' }, resume ? 'Wróć do lekcji →' : 'Zacznij lekcję →'),
        active
          ? h('a', { class: 'btn ghost', href }, tm.running ? '⏱ Trwa sesja' : '⏯ Sesja wstrzymana')
          : cur ? h('button', { class: 'btn ghost', title: 'Timer odlicza kroki lekcji i sam je odhacza', onClick: async () => { await startSession(day.id); location.hash = href; } }, '▶ Z timerem') : null));
  }

  // Sen: wieczorem powtórka dzisiejszego materiału, rano te same pytania; po wieczorze już nic nowego.
  function sleepCard(m, t) {
    const n = `${m.count} ${plural(m.count, 'pytanie', 'pytania', 'pytań')}`;
    const lesson = (label) => (t ? h('a', { class: 'btn ghost', href: lessonHref(t.day.id) }, label) : null);
    if (m.kind === 'night') {
      return h('section', { class: 'today-card main-sleep' }, h('div', { class: 'tc-meta' }, 'Przed snem ✓'),
        h('h1', { class: 'tc-title' }, 'Na dziś koniec'),
        h('p', { class: 'tc-goal' }, 'Rano czekają te same pytania, ~2 min. Nowe rzeczy zostaw na jutro.'),
        h('div', { class: 'tc-actions' }, h('a', { class: 'btn ghost', href: '#/sen' }, 'Zapisz myśl na jutro'), lesson('Mimo to otwórz lekcję')));
    }
    const am = m.kind === 'morning';
    return h('section', { class: `today-card ${am ? 'main-morning' : 'main-sleep'}` },
      h('div', { class: 'tc-meta' }, am ? 'Rano, zanim zaczniesz coś nowego' : 'Przed snem'),
      h('h1', { class: 'tc-title' }, am ? `${n} z wczoraj` : `${n} z dzisiaj`),
      h('p', { class: 'tc-goal' }, am ? `~${m.minutes} min. Te same pytania co wieczorem, już po śnie.`
        : `~${m.minutes} min, jako ostatnia rzecz przed snem. Tylko to, co już znasz: bez pisania i bez punktów.`),
      h('div', { class: 'tc-actions' }, h('a', { class: 'btn huge solid', href: `#/sen?pora=${am ? 'rano' : 'wieczor'}` }, am ? 'Przypomnij sobie →' : 'Zacznij →'),
        lesson(am ? 'Najpierw lekcja' : 'Jeszcze się uczę')));
  }

  function mainCard(home, t) {
    const m = home.main;
    if (['morning', 'evening', 'night'].includes(m.kind)) return sleepCard(m, t);
    if (m.kind === 'reviews') {
      const n = m.due + m.new;
      const first = Math.min(n, 15);
      return h('section', { class: 'today-card main-reviews' },
        h('div', { class: 'tc-meta' }, 'Najpierw powtórki', m.new ? ` · ${m.due} do powtórzenia, ${m.new} ${plural(m.new, 'nowe', 'nowe', 'nowych')}` : ''),
        h('h1', { class: 'tc-title' }, `Powtórki: ${first} ${plural(first, 'pytanie', 'pytania', 'pytań')}`),
        h('p', { class: 'tc-goal' }, n > 15 ? `~${m.minutes} min i na dziś wystarczy — potem lekcja. W kolejce czeka ${n}, ale rozłożą się na kolejne dni. Nic nie przepada.`
          : `~${m.minutes} min. Krótka runda przed nauką nowego — pytania wracają wtedy, gdy zaczynasz je zapominać.`),
        t ? h('div', { class: 'tc-now' }, h('span', { class: 'muted' }, 'Potem: '), (t.lesson && t.lesson.title) || t.day.title) : null,
        h('div', { class: 'tc-actions' },
          h('a', { class: 'btn huge solid', href: '#/powtorka?limit=15' }, `Zacznij powtórki (${first}) →`),
          t ? h('a', { class: 'btn ghost', href: lessonHref(t.day.id) }, 'Najpierw lekcja') : null));
    }
    if (m.kind === 'utr') {
      const d = m.day;
      const left = d.utr.total - d.utr.answered;
      return h('section', { class: 'today-card main-utr' },
        h('div', { class: 'tc-meta' }, 'Utrwalenie ukończonej lekcji'),
        h('h1', { class: 'tc-title' }, `Utrwal: ${d.title}`),
        h('p', { class: 'tc-goal' }, `${left} ${plural(left, 'pytanie', 'pytania', 'pytań')} · ~${Math.max(1, Math.round(left * 40 / 60))} min. Odpowiadanie z pamięci zaraz po lekcji to najlepszy sposób, żeby ją zapamiętać.`),
        t ? h('div', { class: 'tc-now' }, h('span', { class: 'muted' }, 'Potem: '), (t.lesson && t.lesson.title) || t.day.title) : null,
        h('div', { class: 'tc-actions' },
          h('a', { class: 'btn huge solid', href: utrHref(d.id) }, 'Zacznij utrwalenie →'),
          t ? h('a', { class: 'btn ghost', href: lessonHref(t.day.id) }, 'Następna lekcja') : null));
    }
    if (m.kind === 'finished' || !t) {
      return h('section', { class: 'today-card' }, h('h1', { class: 'tc-title' }, 'Plan ukończony'),
        h('p', { class: 'tc-goal' }, 'Wszystkie dni odhaczone. Dodaj kolejne tygodnie w edytorze planu albo zaimportuj je z Markdown.'),
        h('div', { class: 'tc-actions' }, h('a', { class: 'btn solid', href: '#/plan' }, 'Edytuj plan')));
    }
    return lessonCard(t, m.kind === 'resume');
  }

  // Słaby dzień: najmniejsza wersja, która nadal liczy się jako dzień nauki.
  function lowEnergy(home, t) {
    const n = Math.min(5, state.summary.reviews.due + state.summary.reviews.new);
    const step = t && t.day.steps.find((x) => !x.done);
    if (!n && !step) return h('span');
    return h('p', { class: 'low-energy small muted' }, h('span', { 'aria-hidden': 'true' }, '🪫 '), 'Słaby dzień? ',
      n ? h('a', { href: `#/powtorka?limit=${n}` }, `Zrób tylko ${n} ${plural(n, 'pytanie', 'pytania', 'pytań')}`)
        : h('a', { href: lessonHref(t.day.id) }, 'Zrób tylko jeden krok lekcji'),
      ' i koniec. Taki dzień też liczy się do serii.');
  }

  // ------------------------------------------------------------ plan dnia
  function planItem(it) {
    let title = '', href = '#/dzis', extra = null;
    if (it.kind === 'reviews') { title = it.done ? 'zrobione na dziś' : `${it.count} ${plural(it.count, 'pytanie', 'pytania', 'pytań')}`; href = '#/powtorka?limit=15'; }
    if (it.kind === 'lesson') { title = it.day.title; href = lessonHref(it.day.id); }
    if (it.kind === 'utr') {
      title = `${it.day.title} · ${it.count} ${plural(it.count, 'pytanie', 'pytania', 'pytań')}`;
      href = it.day.status === 'done' ? utrHref(it.day.id) : lessonHref(it.day.id);
      if (it.day.status !== 'done') extra = h('span', { class: 'muted small' }, ' · po lekcji');
    }
    if (it.kind === 'week') {
      title = `Tydzień ${it.week_num}: ${it.title}`;
      href = `#/utrwal?week=${encodeURIComponent(it.week_id)}`;
      extra = h('button', { class: 'btn text small', title: 'Skopiuj prompt z notatkami tygodnia do czatu z AI', onClick: (e) => { e.preventDefault(); runQuiz(); } }, 'Kopiuj prompt do AI');
    }
    if (it.kind === 'sleep') { title = it.done ? 'zrobione, rano ciąg dalszy' : `pytania z dzisiaj · od ${it.from}:00`; href = '#/sen'; }
    return h('li', { class: `dp-item ${it.done ? 'done' : ''}` },
      h('span', { class: 'dp-ico', 'aria-hidden': 'true' }, it.done ? '✓' : PLAN_ICON[it.kind] || '•'),
      h('a', { class: 'dp-main', href }, h('b', {}, it.label), h('span', { class: 'dp-title' }, title), extra && it.kind !== 'week' ? extra : null),
      it.kind === 'week' ? extra : null,
      h('span', { class: 'dp-min mono' }, it.done ? '' : `~${it.minutes} min`));
  }

  // ------------------------------------------------------------ cel dzienny i kurs
  const goalNum = h('span', { class: 'goal-num' });
  const goalFill = h('div');
  const goalSub = h('div', { class: 'small muted' });
  function drawGoal() {
    if (!data) return;
    const g = data.home.goal;
    const t = timerNow();
    const live = t ? t.elapsedNow / 60 : 0; // trwający timer — wpis powstaje dopiero po zatrzymaniu
    const total = Math.round(g.total + live);
    goalNum.textContent = `${total} / ${g.minutes} min`;
    goalFill.style.width = `${Math.min(100, (total / g.minutes) * 100)}%`;
    goalFill.parentElement && goalFill.parentElement.setAttribute('aria-valuenow', String(total));
    goalSub.textContent = total >= g.minutes ? 'Cel na dziś osiągnięty ✓' : `timer ${Math.round(g.timer + live)} min${g.review_count ? ` · powtórki ~${g.reviews} min` : ''}`;
  }
  function goalCard(g) {
    return h('section', { class: 'card w-goal' },
      h('div', { class: 'w-head' }, h('h2', { class: 'w-h' }, 'Cel dzienny'), goalNum),
      h('div', { class: 'lv-bar', role: 'progressbar', 'aria-label': 'Minuty nauki dziś', 'aria-valuemin': 0, 'aria-valuemax': g.minutes }, goalFill),
      h('div', { class: 'w-foot' }, goalSub, h('a', { class: 'small', href: '#/ustawienia' }, 'zmień cel')));
  }
  function courseCard(c) {
    const exam = c.certs.filter((x) => x.exam_date && x.days_left >= 0).sort((a, b) => a.days_left - b.days_left)[0];
    const next = c.certs.find((x) => !x.reached);
    return h('a', { class: 'card w-course', href: '#/kurs' },
      h('div', { class: 'w-head' }, h('h2', { class: 'w-h' }, `Kurs ${Math.round(c.pct * 100)}%`), h('span', { class: 'mono small' }, `tydzień ${c.week_pos} z ${c.weeks_total}`)),
      h('div', { class: 'lv-bar' }, h('div', { style: { width: `${c.pct * 100}%` } })),
      h('div', { class: 'small muted' },
        exam ? `do egzaminu ${exam.name.split(' (')[0]}: ${exam.days_left} ${plural(exam.days_left, 'dzień', 'dni', 'dni')}`
          : next ? `${next.name.split(' (')[0]} (tydz. ${next.week}): ok. ${monthLabel(next.reach)}`
            : `koniec ok. ${monthLabel(c.eta)}`,
        c.measured ? '' : ' · tempo: rytm planu'));
  }

  // ------------------------------------------------------------ stoper
  const swBox = h('div');
  let swKey = '';
  function drawStopwatch() {
    const t = timerNow();
    const key = t && t.mode === 'free' ? `${t.id}:${t.running}` : '';
    if (key !== swKey) {
      swKey = key;
      swBox.replaceChildren();
      if (key) {
        swBox.append(h('section', { class: 'sw-panel', 'aria-live': 'off' },
          h('span', { class: 'sw-dot', 'aria-hidden': 'true' }), h('b', {}, 'Stoper'), h('span', { class: 'muted' }, ` · ${t.topic || 'nauka'}`),
          h('span', { class: 'sw-time mono' }), h('span', { class: 'spacer' }),
          h('button', { class: 'btn ghost small', onClick: () => togglePause() }, t.running ? '⏸ Pauza' : '▶ Wznów'),
          h('button', { class: 'btn ghost small', onClick: async () => { if (await ask('Zatrzymać stoper i zapisać czas?', { ok: 'Zatrzymaj' })) stopTimer(); } }, '⏹ Stop')));
      }
    }
    const el = swBox.querySelector('.sw-time');
    if (el && t) el.textContent = fmtClock(t.elapsedNow);
  }

  // ------------------------------------------------------------ rysowanie
  function draw() {
    root.innerHTML = '';
    swKey = '';
    const s = state.summary;
    const home = data.home;
    const t = data.today;
    const wrap = h('div', { class: 'today' });
    root.append(wrap);
    if (s.paused) {
      wrap.append(h('div', { class: 'banner pause' }, h('span', { 'aria-hidden': 'true' }, '❄️'),
        h('div', { style: { flex: 1 } }, h('b', {}, 'Pauza (urlop). '), 'Seria jest zamrożona — odpoczywaj bez wyrzutów.'),
        h('button', { class: 'btn small', onClick: async () => { await POST('/api/pause', { on: false }); toast('Witaj z powrotem!', { icon: '⚡' }); load(); } }, 'Wracam do nauki')));
    }
    if (home.gap_days && !s.paused) {
      wrap.append(h('div', { class: 'banner next' }, h('span', { 'aria-hidden': 'true' }, '👋'),
        h('div', {}, h('b', {}, 'Dobrze, że jesteś. '), 'Nic nie przepadło: plan czeka tam, gdzie go zostawiłeś, i nie masz zaległych dni. Na dziś wystarczy jedna mała rzecz.')));
    }
    if (s.next_step) wrap.append(h('div', { class: 'banner next' }, h('span', { 'aria-hidden': 'true' }, '➡️'), h('div', {}, h('b', {}, 'Z dziennika, na dziś: '), s.next_step)));
    const sl = home.sleep || {};
    if (sl.todo) wrap.append(h('div', { class: 'banner next' }, h('span', { 'aria-hidden': 'true' }, '🌙'), h('div', { class: 'sleep-text' }, h('b', {}, 'Z wieczora, na dziś: '), sl.todo)));
    wrap.append(swBox);
    drawStopwatch();
    if (sl.phase === 'evening' && home.main.kind !== 'evening') { // lekcja w toku albo dziś bez nauki: tylko podpowiedź
      wrap.append(h('div', { class: 'banner sleepy' }, h('span', { 'aria-hidden': 'true' }, '🌙'),
        h('div', { style: { flex: 1 } }, h('b', {}, 'Kończysz na dziś? '), `Przed snem ${sl.count} ${plural(sl.count, 'pytanie', 'pytania', 'pytań')}, ~${sl.minutes} min.`),
        h('a', { class: 'btn small', href: '#/sen' }, 'Przed snem →')));
    }
    wrap.append(mainCard(home, t));
    const bedtime = ['evening', 'night'].includes(home.main.kind);
    if (!bedtime && (t || home.main.kind === 'reviews')) wrap.append(lowEnergy(home, t));

    if (home.plan.length && home.main.kind !== 'night') {
      wrap.append(h('section', { class: 'day-plan' }, h('h2', { class: 'fx-h2' }, 'Plan na dziś'),
        h('ol', { class: 'dp-list' }, home.plan.map(planItem))));
    }
    wrap.append(h('div', { class: 'grid cols-2 today-widgets' }, goalCard(home.goal), courseCard(home.course)));
    drawGoal();
    wrap.append(levelCard(s, { compact: true }));

    const day = t && t.day;
    wrap.append(h('div', { class: 'today-foot' },
      h('button', { class: 'btn ghost small', title: 'Stoper do nauki poza lekcją', onClick: openStopwatch, disabled: !!timerNow() }, '⏱ Stoper (tryb wolny)'),
      day ? h('button', { class: 'btn ghost small', onClick: () => openJournal(day.id, day.title) }, '📓 Dziennik') : null,
      day ? h('button', { class: 'btn ghost small', title: 'Oznacza dzień jako ukończony bez odhaczania kroków', onClick: async () => {
        if (!await ask('Oznaczyć cały dzień jako ukończony?')) return;
        try { await POST(`/api/days/${day.id}`, { done: true }); load(); } catch (e) { toastError(e.message); }
      } }, '✓ Dzień zrobiony') : null,
      !s.paused ? h('button', { class: 'btn ghost small', title: 'Urlop/choroba: zamraża serię', onClick: async () => {
        await POST('/api/pause', { on: true }); toast('Pauza włączona. Seria zamrożona', { icon: '❄️' }); load();
      } }, '❄️ Pauza (urlop)') : null));
    if (t) wrap.append(moreFold(t));
  }

  function moreFold(t) {
    const day = t.day;
    const more = h('div', { class: 'fold-body more-body' });
    const icons = (state.meta && state.meta.day_types) || {};
    more.append(h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, `Tydzień ${t.week.num}: ${t.week.title}`),
      h('div', { class: 'week-dots' }, t.week.days.map((d) => h('a', {
        class: `wdot dt-${d.type} ${d.done ? 'done' : ''} ${d.id === day.id ? 'is-today' : ''}`, title: `${d.title}${d.done ? ' ✓' : ''}`, href: lessonHref(d.id),
      }, h('span', { class: 'i', 'aria-hidden': 'true' }, d.done ? '✓' : (icons[d.type] || {}).icon || '•'), (state.meta?.weekday_labels || {})[d.weekday] || ''))),
      t.week.can_do ? h('div', { class: 'small muted', style: { marginTop: '.6rem' } }, 'Po tygodniu umiesz: ', t.week.can_do) : null));
    const mats = [...t.materials, ...t.always_materials];
    if (mats.length) {
      more.append(h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, `Materiały etapu (${mats.length})`),
        h('div', { class: 'links' }, mats.map((m) => h('a', { href: m.url, target: '_blank', rel: 'noopener', title: m.paid ? `${m.url} (płatne)` : m.url, class: m.paid ? 'paid' : '' }, m.title || m.url, m.paid ? ' 💰' : '')))));
    }
    const notesBox = h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, 'Notatki tego dnia'), h('span', { class: 'muted small' }, 'Ładuję…'));
    more.append(notesBox);
    const fold = h('details', { class: 'fold more-fold' }, h('summary', {}, 'Więcej: tydzień, materiały, notatki'), more);
    try { fold.open = localStorage.getItem('cq-today-more') === '1'; } catch (_) { /* ignore */ }
    let notesLoaded = false;
    const loadNotes = async () => {
      if (notesLoaded) return;
      notesLoaded = true;
      try {
        const r = await GET(`/api/notes/for-day/${encodeURIComponent(day.id)}`);
        notesBox.lastChild.remove();
        notesBox.append(r.notes.length
          ? h('div', { class: 'links' }, r.notes.map((n) => h('a', { href: `#/notatki?p=${encodeURIComponent(n.path)}` }, n.name)))
          : h('span', { class: 'muted small' }, 'Brak — notatki piszesz w lekcji, zapisują się same.'));
      } catch (e) { toastError(e.message); }
    };
    fold.addEventListener('toggle', () => {
      try { localStorage.setItem('cq-today-more', fold.open ? '1' : '0'); } catch (_) { /* ignore */ }
      if (fold.open) loadNotes();
    });
    if (fold.open) loadNotes();
    return fold;
  }

  const onRefresh = () => load();
  const onTick = () => { drawStopwatch(); drawGoal(); };
  window.addEventListener('cq:refresh', onRefresh);
  window.addEventListener('cq:tick', onTick);
  // karta zostawiona na noc: po powrocie ma pokazać poranek, a nie wczorajszy wieczór
  const onBack = () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt > 10 * 60000 && !document.querySelector('.modal-back')) load(); };
  document.addEventListener('visibilitychange', onBack);
  await load();
  return () => { window.removeEventListener('cq:refresh', onRefresh); window.removeEventListener('cq:tick', onTick); document.removeEventListener('visibilitychange', onBack); };
}

