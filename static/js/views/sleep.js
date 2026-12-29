// Przed snem i rano: dwie bardzo krótkie sesje (do 5 pytań). Wieczorem tylko materiał z dzisiaj, przyciemniony ekran,
// bez punktów, bez pisania i bez zmiany terminów; na końcu miejsce na myśli „na jutro”. Rano te same pytania, już po śnie.
import { GET, POST, state } from '../api.js';
import { releaseQuiet, setQuiet, takeRewards } from '../fx.js';
import { rewardsBox } from '../quiz.js';
import { YES_NO, reviewCard } from '../srs.js';
import { h, tone } from '../util.js';

const isRecap = (q) => q.id.startsWith('zap-');

export async function render(root, params) {
  const night = params.get('pora') !== 'rano';
  document.body.classList.add('focus-mode');
  const themeBefore = document.documentElement.dataset.theme;
  if (night) { document.body.classList.add('night'); document.documentElement.dataset.theme = 'dark'; }
  setQuiet(true);
  const xpAtStart = state.summary ? state.summary.xp : 0;

  const counter = h('span', { class: 'fx-count', 'aria-live': 'polite' });
  const prog = h('div', { class: 'fx-topprog' }, h('div'));
  const col = h('article', { class: 'fx-lesson', tabindex: '-1' });
  const scroll = h('div', { class: 'fx-scroll' }, col);
  root.append(h('div', { class: 'focus' },
    h('header', { class: 'fx-bar' }, h('a', { class: 'fx-btn', href: '#/dzis', title: 'Wyjdź (Esc). Odpowiedzi są już zapisane.' }, '← Wyjdź'),
      h('h1', { class: 'fx-title' }, h('small', {}, night ? 'Przed snem' : 'Rano'), h('span', {}, night ? 'Tylko to, co już znasz' : 'Te same pytania, już po śnie')),
      counter, h('span', { class: 'spacer' })),
    prog, h('div', { class: 'fx-body' }, scroll)));

  let round = [], i = 0, card = null, data = null, firstOk = 0, score = null;
  const again = new Set();
  const focusMain = () => setTimeout(() => { const b = col.querySelector('.btn.solid'); if (b) b.focus({ preventScroll: true }); }, 0);

  function header() {
    counter.textContent = i < round.length ? `${i + 1} / ${round.length}` : '';
    prog.firstChild.style.width = `${round.length ? (Math.min(i, round.length) / round.length) * 100 : 0}%`;
  }

  async function save(q, n) {
    if (night) {
      await POST('/api/sleep/evening', { qid: q.id, day_id: q.day_id, ok: n === 2 });
      if (n === 2 && !again.has(q.id)) firstOk += 1;
      return n === 1;
    }
    const r = await POST('/api/sleep/morning', { qid: q.id, rating: isRecap(q) ? (n === 2 ? 3 : 1) : n });
    score = r.score;
    if (n === 1) q.preview = r.preview;
    return n === 1;
  }

  function show() {
    header();
    col.replaceChildren();
    if (i >= round.length) { card = null; if (night) nightEnd(); else morningEnd(); return; }
    const q = round[i];
    if (!night && q.stage_color) root.firstChild.style.setProperty('--accent', tone(q.stage_color));
    card = reviewCard(q, {
      eyebrow: `T${q.week_num} ${q.weekday_label}: ${q.lesson_title}`,
      grades: night || isRecap(q) ? YES_NO : undefined, gentle: night, quietNew: true,
      onRate: async (n) => {
        const failed = await save(q, n);
        if (failed && !again.has(q.id)) { again.add(q.id); round.push({ ...q }); }
        i += 1; show(); scroll.scrollTop = 0;
      },
    });
    card.el.classList.add('seg-enter');
    col.append(card.el);
    col.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ koniec wieczoru
  async function nightEnd() {
    const box = h('textarea', { rows: 3, maxlength: 1000, id: 'sleep-todo', placeholder: 'np. zadzwonić do dentysty, dokończyć blok 2' });
    box.value = data.todo || '';
    const page = h('section', { class: 'fx-end' }, h('h2', { class: 'fx-h1' }, 'Na dziś koniec'),
      h('p', {}, data.rated || data.done ? 'Powtórka przed snem zrobiona.' : `Pamiętałeś ${firstOk} z ${data.items.length}.`,
        ' Rano wrócą te same pytania, ~2 min.'),
      h('p', { class: 'fx-meta' }, 'Teraz już nic nowego do nauki, żeby nie mieszało się z dzisiejszym.'),
      h('label', { class: 'field sleep-todo' }, 'Coś siedzi Ci w głowie na jutro? Zapisz i puść (opcjonalnie)', box),
      h('div', { class: 'fx-actions' }, h('button', { class: 'btn solid', onClick: async (e) => {
        e.currentTarget.disabled = true;
        try { if (box.value.trim() !== (data.todo || '')) await POST('/api/sleep/evening', { todo: box.value }); goodnight(!!box.value.trim()); } catch (err) {
          e.target.disabled = false;
          page.append(h('p', { class: 'q-err' }, `⚠ Nie zapisało się: ${err.message}`));
        }
      } }, 'Dobranoc')));
    col.replaceChildren(page);
    focusMain();
    if (!data.done) { try { await POST('/api/sleep/evening', { done: true }); } catch (_) { /* odpowiedzi są już zapisane */ } }
  }

  function goodnight(saved) {
    col.replaceChildren(h('section', { class: 'fx-end' }, h('h2', { class: 'fx-h1' }, 'Dobranoc'),
      h('p', {}, saved ? 'Zapisane, zobaczysz to rano na „Dziś”. ' : '', 'Możesz zamknąć tę kartę i odłożyć ekran.'),
      h('div', { class: 'fx-actions' }, h('a', { class: 'btn ghost', href: '#/dzis' }, 'Wróć do „Dziś”'))));
    col.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ koniec poranka
  function todoBox() {
    return data.todo ? h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Z wieczora, na dziś'), h('p', { class: 'sleep-text' }, data.todo)) : null;
  }
  function morningEnd() {
    const s = score || data.score;
    col.replaceChildren(h('section', { class: 'fx-end' },
      h('h2', { class: 'fx-h1' }, `Po śnie pamiętasz ${s.morning} z ${s.total}`),
      h('p', { class: 'fx-meta' }, `Wieczorem było ${s.evening} z ${s.total}. `, s.morning < s.total ? 'To, co uciekło, wróci w powtórkach.' : 'Pytania wrócą dopiero wtedy, gdy zaczniesz je zapominać.'),
      rewardsBox(takeRewards(), xpAtStart, 'rano'), todoBox(),
      h('div', { class: 'fx-actions' }, h('a', { class: 'btn solid', href: '#/dzis' }, 'Do planu dnia →'))));
    focusMain();
  }

  function empty() {
    header();
    const text = night ? 'Nie ma jeszcze czego powtarzać. Ukończ pierwszą lekcję, a wieczorem czekają tu pytania z niej.'
      : data.cards ? 'Wszystkie pytania z wczoraj są już zrobione.' : 'Wczoraj nie było powtórki przed snem. Zrób ją dziś wieczorem, a jutro rano zobaczysz tu te same pytania.';
    col.replaceChildren(h('section', { class: 'fx-end' }, h('h2', { class: 'fx-h1' }, night ? 'Na dziś nic' : 'Rano nic nie czeka'),
      h('p', { class: 'fx-meta' }, text), todoBox(), h('div', { class: 'fx-actions' }, h('a', { class: 'btn solid', href: '#/dzis' }, 'Wróć do „Dziś”'))));
    focusMain();
  }

  const onKey = (e) => {
    if (document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && !e.target.readOnly) { e.target.blur(); return; }
      location.hash = '#/dzis';
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (card && card.key(e)) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  try {
    data = await GET(night ? '/api/sleep/evening' : '/api/sleep/morning');
    round = data.items.slice();
    if (round.length) show(); else if (night && (data.done || data.rated)) nightEnd(); else empty();
  } catch (e) {
    col.replaceChildren(h('p', { class: 'fx-hint' }, `Nie udało się wczytać pytań: ${e.message}`));
  }

  return () => {
    document.body.classList.remove('focus-mode', 'night');
    if (night) document.documentElement.dataset.theme = themeBefore;
    document.removeEventListener('keydown', onKey);
    if (night) takeRewards(); // bez fanfar przed snem — odznaka i tak jest w Postępie
    releaseQuiet();
  };
}
