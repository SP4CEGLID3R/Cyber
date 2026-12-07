// Sesja powtórek (FSRS): pełny ekran bez menu, jedna karta na ekran, ocena 1–4 z terminem następnej powtórki.
// „Nie pamiętam” wraca jeszcze raz na końcu tej rundy. Rozgrzewka w lekcji to ta sama sesja z małym limitem.
import { GET, POST, state } from '../api.js';
import { releaseQuiet, setQuiet, stopCelebration, takeRewards } from '../fx.js';
import { rewardsBox } from '../quiz.js';
import { RATINGS, reviewCard } from '../srs.js';
import { h, tone } from '../util.js';

const ROUND = 15;

export async function render(root, params) {
  document.body.classList.add('focus-mode');
  const week = params.get('week') || '';
  const limit = Math.max(1, Math.min(50, Number(params.get('limit')) || ROUND));
  const practice = params.get('practice') === '1';       // „Ćwicz ten temat” z ekranu Postęp
  const topicDay = practice ? (params.get('day') || '') : '';
  const warmDay = !practice && params.get('from') === 'lesson' ? params.get('day') : null;
  const warmStep = params.get('step');
  const back = practice ? '#/postep' : warmDay ? `#/lekcja?day=${encodeURIComponent(warmDay)}` : `#/powtorki${week ? `?week=${encodeURIComponent(week)}` : ''}`;
  const practiceUrl = () => `/api/practice?limit=${limit}${topicDay ? `&day=${encodeURIComponent(topicDay)}` : `&week=${encodeURIComponent(week)}`}`;
  setQuiet(true);
  let xpAtStart = state.summary ? state.summary.xp : 0;

  const titleBox = h('h1', { class: 'fx-title' });
  const counter = h('span', { class: 'fx-count', 'aria-live': 'polite' });
  const topProgress = h('div', { class: 'fx-topprog' }, h('div'));
  const bar = h('header', { class: 'fx-bar' }, h('a', { class: 'fx-btn', href: back, title: 'Wyjdź (Esc). Oceny są już zapisane.' }, '← Wyjdź'),
    titleBox, counter, h('span', { class: 'spacer' }));
  const col = h('article', { class: 'fx-lesson', tabindex: '-1' });
  const scroll = h('div', { class: 'fx-scroll' }, col);
  root.append(h('div', { class: 'focus' }, bar, topProgress, h('div', { class: 'fx-body' }, scroll)));

  let round = [];
  let i = 0;
  let card = null;
  let firstCount = 0;
  const again = new Set();             // karty, które już raz wróciły w tej rundzie
  const tally = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let rewardsShown = false;

  function header() {
    const topic = practice && round[0] ? (topicDay ? round[0].lesson_title : `Tydzień ${round[0].week_num}`) : '';
    titleBox.replaceChildren(h('small', {}, practice ? 'Ćwiczenie tematu' : warmDay ? 'Rozgrzewka' : 'Powtórki'),
      h('span', {}, practice ? topic : warmDay ? 'Powtórki przed lekcją' : 'Powtórki rozłożone w czasie'));
    counter.textContent = i < round.length ? `${i + 1} / ${round.length}` : '';
    topProgress.firstChild.style.width = `${round.length ? (Math.min(i, round.length) / round.length) * 100 : 0}%`;
  }

  function show() {
    header();
    col.replaceChildren();
    if (i >= round.length) { card = null; endScreen(); return; }
    const q = round[i];
    if (q.stage_color) root.firstChild.style.setProperty('--accent', tone(q.stage_color));
    card = reviewCard(q, {
      eyebrow: practice && topicDay ? '' : `T${q.week_num} ${q.weekday_label}: ${q.lesson_title}`,
      onRate: async (n) => {
        const r = await POST(`/api/reviews/${encodeURIComponent(q.id)}`, { rating: n, day_id: q.day_id, ctx: practice ? 'cwiczenie' : warmDay ? 'rozgrzewka' : 'powtorki' });
        tally[n] += 1;
        if (n === 1 && !again.has(q.id)) { again.add(q.id); round.push({ ...q, is_new: false, preview: r.preview }); }
        i += 1; show(); scroll.scrollTop = 0;
      },
    });
    card.el.classList.add('seg-enter');
    col.append(card.el);
    col.focus({ preventScroll: true });
  }

  async function endScreen() {
    const page = h('section', { class: 'fx-end' });
    col.append(page);
    const done = Object.values(tally).reduce((a, b) => a + b, 0);
    page.append(h('h1', { class: 'fx-h1' }, practice ? 'Ćwiczenie zrobione' : warmDay ? 'Rozgrzewka zrobiona' : 'Runda powtórek zrobiona'));
    if (!rewardsShown) { page.append(rewardsBox(takeRewards(), xpAtStart, practice ? 'w tym ćwiczeniu' : warmDay ? 'w rozgrzewce' : 'w tych powtórkach')); rewardsShown = true; }
    page.append(h('ul', { class: 'q-score' },
      h('li', {}, h('b', {}, `${firstCount} ${firstCount === 1 ? 'pytanie' : 'pytań'}`), ` · ${done} ${done === 1 ? 'ocena' : 'ocen'}`),
      h('li', { class: 'r-tally' }, RATINGS.map(([n, label, cls]) => h('span', { class: `r-chip ${cls}` }, `${label}: ${tally[n]}`)))));
    const actions = h('div', { class: 'fx-actions' });
    page.append(actions);
    if (practice) {
      actions.append(h('a', { class: 'btn solid', href: '#/postep' }, 'Wróć do Postępu →'),
        h('button', { class: 'btn ghost', onClick: () => { stopCelebration(); start(); } }, 'Ćwicz jeszcze raz'));
      page.append(h('p', { class: 'fx-meta' }, 'Oceny trafiły do powtórek — algorytm przesunie terminy tych pytań.'));
      setTimeout(() => { const b = actions.querySelector('.btn.solid'); if (b) b.focus({ preventScroll: true }); }, 0);
      return;
    }
    let rest = null;
    try { rest = await GET(`/api/reviews?limit=1${week ? `&week=${encodeURIComponent(week)}` : ''}`); } catch (_) { /* ignore */ }
    if (warmDay) {
      actions.append(h('button', { class: 'btn solid', onClick: async (e) => {
        e.currentTarget.disabled = true;
        if (warmStep) { try { await POST(`/api/steps/${encodeURIComponent(warmStep)}`, { done: true }); } catch (_) { /* krok mógł być już odhaczony */ } }
        location.hash = `#/lekcja?day=${encodeURIComponent(warmDay)}${warmStep ? `&after=${encodeURIComponent(warmStep)}` : ''}`;
      } }, '✓ Wróć do lekcji →'));
      if (rest && rest.total) page.append(h('p', { class: 'fx-meta' }, `Zostało jeszcze ${rest.total} powtórek na dziś — zrobisz je po lekcji.`));
    } else if (rest && rest.total) {
      const n = Math.min(rest.total, ROUND);
      actions.append(h('button', { class: 'btn solid', onClick: () => { stopCelebration(); start(); } }, `Kolejne ${n} →`),
        h('a', { class: 'btn ghost', href: '#/dzis' }, 'Na dziś wystarczy'));
      page.append(h('p', { class: 'fx-meta' }, `Zostało na dziś: ${rest.total}. Możesz zrobić je teraz albo później — nic nie przepada.`));
    } else {
      const tomorrow = rest && rest.forecast && rest.forecast[1] ? rest.forecast[1].count : 0;
      actions.append(h('a', { class: 'btn solid', href: '#/dzis' }, 'Wróć do „Dziś” →'));
      page.append(h('p', { class: 'fx-meta' }, `Na dziś wszystko powtórzone ✓${tomorrow ? ` Jutro: ${tomorrow}.` : ''}`));
    }
    setTimeout(() => { const b = actions.querySelector('.btn.solid'); if (b) b.focus({ preventScroll: true }); }, 0);
  }

  function emptyScreen(data) {
    header();
    const page = h('section', { class: 'fx-end' }, h('h1', { class: 'fx-h1' }, practice ? 'Nie ma tu jeszcze czego ćwiczyć' : warmDay ? 'Brak powtórek na rozgrzewkę' : 'Na teraz nie ma powtórek'));
    if (practice) {
      page.append(h('p', { class: 'fx-meta' }, 'Ten temat nie ma pytań, na które już odpowiadałeś. Zrób lekcję i jej utrwalenie.'),
        h('div', { class: 'fx-actions' }, h('a', { class: 'btn solid', href: back }, 'Wróć')));
      col.replaceChildren(page);
      return;
    }
    page.append(h('p', { class: 'fx-meta' }, data && data.cards
      ? 'Wszystko powtórzone. Kolejne pytania wrócą wtedy, gdy zaczniesz je zapominać.'
      : 'Nie masz jeszcze powtórek — ukończ lekcję i jej utrwalenie. Każda odpowiedź trafia tutaj.'));
    if (warmDay) page.append(h('p', { class: 'fx-meta' }, 'Na rozgrzewkę przeczytaj „Zapamiętaj” z poprzedniej lekcji i powiedz każdy punkt własnymi słowami.'));
    page.append(h('div', { class: 'fx-actions' }, h('a', { class: 'btn solid', href: back }, warmDay ? 'Wróć do lekcji' : 'Wróć')));
    col.replaceChildren(page);
  }

  async function start() {
    try {
      const data = await GET(practice ? practiceUrl() : `/api/reviews?limit=${limit}${week ? `&week=${encodeURIComponent(week)}` : ''}`);
      round = data.items.slice();
      firstCount = round.length;
      again.clear(); Object.keys(tally).forEach((k) => { tally[k] = 0; }); i = 0;
      rewardsShown = false; xpAtStart = state.summary ? state.summary.xp : 0;
      if (!round.length) emptyScreen(data); else show();
    } catch (e) {
      col.replaceChildren(h('p', { class: 'fx-hint' }, `Nie udało się wczytać powtórek: ${e.message}`));
    }
  }

  const onKey = (e) => {
    if (document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') {
      const t = e.target;
      if (t && ['INPUT', 'TEXTAREA'].includes(t.tagName) && !t.readOnly) { t.blur(); return; }
      location.hash = back;
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (card && card.key(e)) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  await start();

  return () => {
    document.body.classList.remove('focus-mode');
    document.removeEventListener('keydown', onKey);
    releaseQuiet();
  };
}
