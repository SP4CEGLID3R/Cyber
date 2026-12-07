// Utrwalenie (sesja pytań) po lekcji albo powtórka tygodnia (pytania przeplatane z całego tygodnia).
// Pełny ekran bez menu, jedno pytanie na ekran, licznik „pytanie 4 / 20”. W trakcie cisza (tylko „+N XP”),
// nagrody i wynik na ekranie końcowym. Na końcu „Powtórz błędne”.
import { GET, state } from '../api.js';
import { releaseQuiet, setQuiet, stopCelebration, takeRewards } from '../fx.js';
import { questionCard, rewardsBox } from '../quiz.js';
import { runQuiz } from '../modals.js';
import { renderInline } from '../md.js';
import { h, tone } from '../util.js';

const GRADED = new Set(['closed', 'open', 'cmd', 'recall', 'task']);
const WEEK_ROUND = 15; // spokojna porcja — reszta w następnej rundzie

export async function render(root, params) {
  document.body.classList.add('focus-mode');
  const dayId = params.get('day');
  const weekId = params.get('week');
  const fromLesson = params.get('from') === 'lesson' && dayId;
  const back = fromLesson ? `#/lekcja?day=${encodeURIComponent(dayId)}` : '#/dzis';
  setQuiet(true);
  const xpAtStart = state.summary ? state.summary.xp : 0;

  const titleBox = h('h1', { class: 'fx-title' });
  const counter = h('span', { class: 'fx-count', 'aria-live': 'polite' });
  const topProgress = h('div', { class: 'fx-topprog' }, h('div'));
  const exit = h('a', { class: 'fx-btn', href: back, title: 'Wyjdź (Esc). Odpowiedzi są już zapisane.' }, '← Wyjdź');
  const bar = h('header', { class: 'fx-bar' }, exit, titleBox, counter, h('span', { class: 'spacer' }));
  const col = h('article', { class: 'fx-lesson', tabindex: '-1' });
  const scroll = h('div', { class: 'fx-scroll' }, col);
  root.append(h('div', { class: 'focus' }, bar, topProgress, h('div', { class: 'fx-body' }, scroll)));

  let data = null;
  let round = [];     // pytania w tej rundzie
  let pool = [];      // powtórka tygodnia: pytania na kolejne rundy (po 15)
  let i = 0;
  let card = null;
  const results = new Map(); // id → {q, grade, note_path}
  let rewardsShown = false;

  function header() {
    const N = round.length;
    titleBox.replaceChildren(h('small', {}, data.mode === 'week' ? 'Powtórka tygodnia' : 'Utrwalenie'),
      h('span', {}, data.mode === 'week' ? `Tydzień ${data.week.num}: ${data.week.title}` : data.title));
    counter.textContent = i < N ? `pytanie ${i + 1} / ${N}` : '';
    topProgress.firstChild.style.width = `${N ? (Math.min(i, N) / N) * 100 : 0}%`;
  }

  function show() {
    header();
    col.replaceChildren();
    if (i >= round.length) { col.append(endScreen()); card = null; return; }
    const q = round[i];
    const eyebrow = data.mode === 'week' ? `${q.weekday_label}: ${q.lesson_title}` : '';
    card = questionCard(q, {
      ctx: data.mode === 'week' ? 'tydzien' : 'utrwalenie', eyebrow,
      onDone: (r) => results.set(q.id, { q, ...r }),
      onNext: () => { i += 1; show(); scroll.scrollTop = 0; },
    });
    card.el.classList.add('seg-enter');
    col.append(card.el);
    col.focus({ preventScroll: true });
  }

  function endScreen() {
    const page = h('section', { class: 'fx-end' });
    const all = [...results.values()];
    const graded = all.filter((r) => GRADED.has(r.q.kind) && ['ok', 'partial', 'wrong'].includes(r.grade));
    const ok = graded.filter((r) => r.grade === 'ok').length;
    const partial = graded.filter((r) => r.grade === 'partial').length;
    const wrong = graded.filter((r) => r.grade === 'wrong');
    const notes = all.filter((r) => r.grade === 'note');
    page.append(h('h1', { class: 'fx-h1' }, data.mode === 'week' ? 'Powtórka tygodnia zrobiona' : 'Utrwalenie zrobione'));
    if (!rewardsShown) { page.append(rewardsBox(takeRewards(), xpAtStart, data.mode === 'week' ? 'w tej powtórce' : 'w tym utrwaleniu')); rewardsShown = true; }
    const stats = h('ul', { class: 'q-score' });
    if (graded.length) {
      stats.append(h('li', {}, h('b', {}, `${ok} z ${graded.length}`), ' poprawnie', partial ? ` · ${partial} częściowo` : '', wrong.length ? ` · ${wrong.length} ${wrong.length === 1 ? 'błędna' : 'błędne'}` : ''));
    }
    if (notes.length) {
      const path = notes.map((r) => r.note_path).find(Boolean);
      stats.append(h('li', {}, `${notes.length} ${notes.length === 1 ? 'odpowiedź zapisana' : 'odpowiedzi zapisane'} w notatce`,
        path ? [' — ', h('a', { href: `#/notatki?p=${encodeURIComponent(path)}` }, 'otwórz notatkę')] : null));
    }
    if (stats.children.length) page.append(stats);
    const missed = all.filter((r) => r.grade === 'wrong' || r.grade === 'partial');
    const actions = h('div', { class: 'fx-actions' });
    const more = () => h('button', { class: `btn ${missed.length ? 'ghost' : 'solid'}`, onClick: () => { round = pool.splice(0, WEEK_ROUND); stopCelebration(); results.clear(); i = 0; show(); } },
      `Kolejne pytania (${Math.min(pool.length, WEEK_ROUND)} z ${pool.length})${missed.length ? '' : ' →'}`);
    if (missed.length) {
      actions.append(h('button', { class: 'btn solid', onClick: () => {
        round = missed.map((r) => r.q).sort(() => Math.random() - 0.5);
        stopCelebration(); results.clear(); i = 0; show();
      } }, `Powtórz błędne (${missed.length}) →`));
      if (pool.length) actions.append(more());
      actions.append(h('a', { class: 'btn text', href: back }, fromLesson ? 'Wróć do lekcji' : 'Wróć do „Dziś”'));
    } else if (pool.length) {
      actions.append(more(), h('a', { class: 'btn ghost', href: '#/dzis' }, 'Na dziś wystarczy'));
    } else {
      actions.append(h('a', { class: 'btn solid', href: '#/dzis' }, 'Wróć do „Dziś” →'));
      if (fromLesson) actions.append(h('a', { class: 'btn ghost', href: back }, 'Wróć do lekcji'));
    }
    page.append(actions);
    if (data.mode === 'week') { // zamiast kopiowania promptu — sesja w aplikacji; prompt do AI jako dodatek
      page.append(h('p', { class: 'fx-meta' }, 'Chcesz jeszcze pogadać o tym tygodniu z AI? ',
        h('button', { class: 'btn text small', title: 'Kopiuje prompt z Twoimi notatkami z tygodnia', onClick: () => runQuiz() }, 'Kopiuj prompt do AI')));
    }
    if (missed.length) {
      page.append(h('h2', { class: 'fx-h2' }, `Do poprawy (${missed.length})`),
        h('ol', { class: 'q-missed' }, missed.map((r) => h('li', {},
          h('span', { class: `status ${r.grade === 'wrong' ? 'bad' : 'review'}` }, r.grade === 'wrong' ? 'błędna' : 'częściowo'), ' ',
          renderInline(r.q.text),
          r.q.step_id ? [' ', h('a', { class: 'q-link', href: `#/lekcja?day=${encodeURIComponent(r.q.day_id)}&step=${encodeURIComponent(r.q.step_id)}&view=seg` }, '↩ fragment lekcji')] : null))));
    }
    return page;
  }

  function emptyScreen() {
    return h('section', { class: 'fx-end' },
      h('h1', { class: 'fx-h1' }, 'Brak pytań'),
      h('p', { class: 'fx-meta' }, data && data.mode === 'week'
        ? 'Ten tydzień nie ma jeszcze pytań. Odpowiedz w lekcjach na pytania z „Zanotuj” — wtedy wrócą tutaj jako pytania z pamięci.'
        : 'Ta lekcja nie ma jeszcze pytań do utrwalenia.'),
      h('div', { class: 'fx-actions' }, h('a', { class: 'btn solid', href: back }, 'Wróć')));
  }

  const onKey = (e) => {
    if (document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') {
      const t = e.target;
      if (t && ['INPUT', 'TEXTAREA'].includes(t.tagName)) { t.blur(); return; }
      location.hash = back;
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (card && card.key(e)) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);

  try {
    data = await GET(weekId ? `/api/questions/week/${encodeURIComponent(weekId)}` : `/api/questions/${encodeURIComponent(dayId || state.summary?.today_id || '')}`);
    if (data.stage_color) root.firstChild.style.setProperty('--accent', tone(data.stage_color));
    pool = data.questions.slice();
    round = pool.splice(0, data.mode === 'week' ? WEEK_ROUND : pool.length);
    if (!round.length) { header(); col.append(emptyScreen()); } else show();
  } catch (e) {
    col.append(h('p', { class: 'fx-hint' }, `Nie udało się wczytać pytań: ${e.message}`));
  }

  return () => {
    document.body.classList.remove('focus-mode');
    document.removeEventListener('keydown', onKey);
    releaseQuiet(); // nagrody bez ekranu końcowego nie przepadają
  };
}
