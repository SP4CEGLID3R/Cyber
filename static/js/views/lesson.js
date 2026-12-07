// Tryb lekcji (skupienie). Na ekranie: pasek (wyjście, tytuł, postęp, timer, Segmenty/Lista, notatki) i treść.
// Przebieg: ekran startowy (cele, pojęcia, czas) → segmenty ←/→ albo lista kroków → ekran końcowy z nagrodami.
// W trakcie nauki cisza: zero popupów i konfetti, tylko małe „+N XP” przy odhaczonym kroku.
import { GET, POST, PUT, state } from '../api.js';
import { releaseQuiet, setQuiet, sound, takeRewards, toastError } from '../fx.js';
import { openJournal } from '../modals.js';
import { renderInline, renderMarkdown } from '../md.js';
import { questionCard, rewardsBox } from '../quiz.js';
import { addBesideButtons, besideButton, hintPanel, legalNote } from '../lab.js';
import { cmdBox, commandsIn, decorateGlossary, glossaryUses, loadRef, setGlossaryWeek } from '../ref.js';
import { nextStep, startSession, timerNow, togglePause } from '../timercore.js';
import { callout, dayTypeBadge, debounce, fmtClock, h, isTyping, progressBar, statusBadge } from '../util.js';

const KIND_ICON = { film: '🎬', wideo: '🎬', lab: '🧪', 'ćwiczenie': '🏋️', 'artykuł': '📄', kurs: '🎓', 'narzędzie': '🛠️',
  'książka': '📖', docs: '📚', ctf: '🚩', blog: '✍️', strona: '🌐', podcast: '🎧' };
// Laby i kroki robione w drugim oknie: domyślnie lista z checkboxami. Reszta: segmenty do czytania.
const LAB_TYPES = new Set(['lab', 'maszyna', 'kod', 'prep']);
const REST_HINT = { przerwa: 'Wstań, napij się wody, odejdź od ekranu.', dziennik: 'Krótki wpis: co zrobiłeś, czego się nauczyłeś, co dalej.' };

const pref = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignore */ } },
};
const notesKey = () => (window.innerWidth >= 1200 ? 'cq-fx-notes-wide' : 'cq-fx-notes-narrow');

const plural = (n) => (n === 1 ? 'pytanie' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'pytania' : 'pytań'));

function splitConcept(t) {
  const m = String(t).match(/^(.+?)\s+[—–-]\s+(.+)$/) || String(t).match(/^([^:]{1,40}):\s+(.+)$/);
  return m ? [m[1], m[2]] : [t, ''];
}

export async function render(root, params) {
  document.body.classList.add('focus-mode');
  const dayId = params.get('day') || (state.summary && state.summary.today_id);
  const back = params.get('from') === 'plan' ? '#/plan' : params.get('from') === 'kurs' ? '#/kurs' : '#/dzis';
  if (!dayId) { location.hash = back; return () => document.body.classList.remove('focus-mode'); }

  setQuiet(true);
  const xpAtStart = state.summary ? state.summary.xp : 0;
  let data = null;
  let segs = [];
  let pos = 0;              // 0 = start, 1..N = segmenty, N+1 = koniec
  let view = 'seg';
  let category = 'read';
  let rewardsEl = null;     // ramka nagród — budowana raz, przy pierwszym wejściu na ekran końcowy
  let card = null;          // aktywne pytanie sprawdzające (klawisze 1–4, spacja)
  let glossSeg = new Map(); // indeks segmentu → hasła słowniczka użyte w nim pierwszy raz
  const taskDone = new Map(); // zadania z labu rozwiązane w tej wizycie: qid → wpisana odpowiedź
  const opened = new Set();
  const closed = new Set();

  // ---------- szkielet ----------
  const timerBox = h('div', { class: 'fx-timer' });
  const notesBtn = h('button', { class: 'fx-btn', title: 'Pokaż / ukryj notatnik (n)', 'aria-pressed': 'false', onClick: () => setNotes(!notesOpen) }, '✍️ Notatki');
  const titleBox = h('div', { class: 'fx-title' });
  const counter = h('span', { class: 'fx-count', 'aria-live': 'polite' });
  const segBtn = h('button', { 'data-v': 'seg', onClick: () => setView('seg', true) }, 'Segmenty');
  const listBtn = h('button', { 'data-v': 'list', onClick: () => setView('list', true) }, 'Lista');
  const viewSwitch = h('div', { class: 'fx-switch', role: 'group', 'aria-label': 'Widok lekcji' }, segBtn, listBtn);
  const topProgress = h('div', { class: 'fx-topprog' }, h('div'));
  const bar = h('header', { class: 'fx-bar' },
    h('a', { class: 'fx-btn', href: back, title: 'Wyjdź z lekcji (Esc)' }, '← Wyjdź'), titleBox, counter,
    h('span', { class: 'spacer' }), timerBox, viewSwitch, notesBtn);
  const lessonCol = h('article', { class: 'fx-lesson' });
  const scroll = h('div', { class: 'fx-scroll' }, lessonCol);
  const notesCol = h('aside', { class: 'fx-notes', 'aria-label': 'Notatnik' });
  const body = h('div', { class: 'fx-body' }, scroll, notesCol);
  root.append(h('div', { class: 'focus' }, bar, topProgress, body));

  let notesOpen = pref.get(notesKey(), window.innerWidth >= 1200 ? '1' : '0') === '1';
  function setNotes(open, focus = false) {
    notesOpen = open;
    body.classList.toggle('notes-open', open);
    notesBtn.classList.toggle('on', open);
    notesBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    pref.set(notesKey(), open ? '1' : '0');
    if (open && focus) setTimeout(() => ta.focus(), 30);
  }

  // ---------- notatnik ----------
  const status = h('span', { class: 'fx-status' }, '');
  const ta = h('textarea', { class: 'fx-ta', spellcheck: 'true', 'aria-label': 'Notatki z lekcji',
    placeholder: 'Pisz tutaj w trakcie lekcji — zapisuje się samo.\n\nMarkdown działa: # nagłówek, - punkt, `kod`' });
  const preview = h('div', { class: 'fx-preview hidden' });
  const pathEl = h('div', { class: 'fx-path' });
  let notePath = null;
  let lastSaved = '';
  let saving = Promise.resolve();

  async function save() {
    const text = ta.value;
    if (text === lastSaved) return;
    status.textContent = 'zapisuję…';
    saving = saving.then(async () => {
      try {
        const r = await fetch(`/api/lesson-note/${encodeURIComponent(dayId)}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text, path: notePath }),
        });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `Błąd ${r.status}`);
        const j = await r.json();
        lastSaved = text;
        if (j.path) { notePath = j.path; showPath(); }
        status.textContent = j.path ? 'zapisano ✓' : '';
      } catch (e) { status.textContent = '⚠ nie zapisano'; toastError(`Notatka: ${e.message}`); }
    });
    return saving;
  }
  const saveSoon = debounce(save, 700);
  function showPath() {
    pathEl.innerHTML = '';
    if (notePath) pathEl.append('Plik: ', h('a', { href: `#/notatki?p=${encodeURIComponent(notePath)}`, title: 'Otwórz w zakładce Notatki' }, `vault/${notePath}`));
  }
  ta.addEventListener('input', () => { status.textContent = '…'; saveSoon(); });
  ta.addEventListener('blur', () => saveSoon.flush());
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); ta.blur(); }
    else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en } = ta;
      ta.setRangeText('  ', s, en, 'end');
      ta.dispatchEvent(new Event('input'));
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveSoon.flush(); }
  });

  const prevBtn = h('button', { class: 'fx-btn small', title: 'Podgląd sformatowanej notatki' }, 'Podgląd');
  prevBtn.addEventListener('click', () => {
    const on = preview.classList.contains('hidden');
    if (on) { preview.innerHTML = ''; preview.append(renderMarkdown(ta.value || '_Pusto — zacznij pisać._')); }
    preview.classList.toggle('hidden', !on); ta.classList.toggle('hidden', on);
    prevBtn.classList.toggle('on', on); prevBtn.textContent = on ? 'Edytuj' : 'Podgląd';
  });
  function insertQuestions() {
    const items = (data && data.lesson && data.lesson.notes) || [];
    const missing = items.filter((n) => !ta.value.includes(n));
    if (missing.length) {
      ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, '\n\n') : '') + missing.map((n) => `## ${n}\n\n`).join('');
      ta.dispatchEvent(new Event('input'));
    }
    setNotes(true, true);
  }
  const insertBtn = h('button', { class: 'fx-btn small', title: 'Wstaw pytania z sekcji „Zanotuj” jako nagłówki', onClick: insertQuestions }, '＋ Pytania z lekcji');
  notesCol.append(
    h('div', { class: 'fx-notes-head' }, h('b', {}, 'Notatki'), status, h('span', { style: { flex: 1 } }), insertBtn, prevBtn,
      h('button', { class: 'fx-btn small fx-close', title: 'Ukryj notatnik', 'aria-label': 'Ukryj notatnik', onClick: () => setNotes(false) }, '✕')),
    ta, preview, pathEl);

  // ---------- dane i segmenty ----------
  const steps = () => (data ? data.day.steps : []);
  const allDone = () => steps().length > 0 && steps().every((s) => s.done);
  const inLessonQs = () => ((data && data.questions) || []).filter((q) => q.step_id && q.kind !== 'note');
  function buildSegments() {
    segs = [];
    steps().forEach((st, si) => {
      const items = (st.lesson || []).length ? st.lesson : [null];
      items.forEach((text, ii) => segs.push({ st, si, ii, n: items.length, text }));
      // pytanie sprawdzające zaraz po kroku, którego dotyczy (pole „po:” w sekcji Pytania)
      inLessonQs().filter((q) => q.step_id === st.id).forEach((q) => segs.push({ st, si, ii: items.length - 1, n: items.length, q }));
    });
    glossSeg = glossaryUses(segs.map((sg) => sg.text || ''));
  }
  const isLab = () => data && LAB_TYPES.has(data.day.type);

  /** Tekst punktu lekcji: inline markdown + dymki słowniczka + „⧉ obok” przy linkach w labach. */
  function richText(text, gloss) {
    const el = decorateGlossary(renderInline(text), gloss);
    el.querySelectorAll('code').forEach((c) => { if (c.textContent.length <= 24) c.classList.add('nobr'); }); // „ls -la” nie łamie się w pół
    return isLab() ? addBesideButtons(el) : el;
  }

  /** Rozgrzewka = powtórki FSRS z kolejki (do 10), jeśli jakieś są. */
  function warmupBox(st) {
    const rv = (state.summary && state.summary.reviews) || { due: 0, new: 0 };
    const n = rv.due + rv.new;
    if (!n) return h('p', { class: 'fx-warm muted' }, '🔁 Brak powtórek na dziś — zrób rozgrzewkę z punktów poniżej.');
    const k = Math.min(n, 10);
    return h('div', { class: 'fx-warm' },
      h('div', {}, h('b', {}, '🔁 Rozgrzewka z powtórek'), h('span', { class: 'muted' }, ` · ${k} ${k === 1 ? 'pytanie' : (k < 5 ? 'pytania' : 'pytań')} · ~${Math.max(1, Math.round(k / 3))} min`)),
      h('a', { class: 'btn ghost small', href: `#/powtorka?limit=10&from=lesson&day=${encodeURIComponent(dayId)}&step=${encodeURIComponent(st.id)}` }, 'Zacznij rozgrzewkę →'));
  }

  /** Zadanie z labu: karta z polem odpowiedzi albo — gdy już rozwiązane — krótka linijka. */
  function taskBlock(q) {
    if (taskDone.has(q.id)) {
      return h('div', { class: 'task-done' }, h('span', { class: 'status done' }, 'zadanie'), ' ', renderInline(q.text), ' → ', h('code', {}, taskDone.get(q.id)));
    }
    const c = questionCard(q, { ctx: 'lekcja', showLink: false, eyebrow: 'wpisz, co znalazłeś',
      onDone: (r) => { if (r.grade === 'ok' || r.grade === 'partial' || r.grade === 'wrong') taskDone.set(q.id, c.el.querySelector('input').value || q.answer); },
      onNext: () => {} });
    c.el.classList.add('inline');
    return c.el;
  }

  const savePos = debounce(() => {
    PUT(`/api/lesson-pos/${encodeURIComponent(dayId)}`, { pos, total: segs.length }).catch(() => { /* pozycja to wygoda, nie dane */ });
  }, 400);

  function go(p, { save = true, focus = true } = {}) {
    pos = Math.max(0, Math.min(segs.length + 1, p));
    if (save && pos >= 1 && pos <= segs.length) savePos();
    draw({ animate: true });
    scroll.scrollTop = 0;
    if (focus) lessonCol.focus({ preventScroll: true });
  }

  async function setStepDone(st, done, origin) {
    try {
      await POST(`/api/steps/${st.id}`, { done });
      if (done) sound('step');
      data = await GET(`/api/day/${encodeURIComponent(dayId)}`);
      buildSegments();
    } catch (e) { toastError(e.message); }
    return origin;
  }

  async function setView(v, remember = false) {
    view = v;
    segBtn.classList.toggle('on', v === 'seg'); listBtn.classList.toggle('on', v === 'list');
    segBtn.setAttribute('aria-pressed', v === 'seg'); listBtn.setAttribute('aria-pressed', v === 'list');
    if (remember) PUT('/api/settings', { lesson_view: { [category]: v } }).catch(() => {});
    draw();
  }

  // ---------- rysowanie ----------
  function drawHeader() {
    const { day, lesson, week } = data;
    titleBox.replaceChildren(h('small', {}, `Tydzień ${week.num} · ${day.weekday_label || ''}`), h('span', {}, (lesson && lesson.title) || day.title));
    const N = segs.length;
    const done = steps().filter((s) => s.done).length;
    if (view === 'seg') {
      counter.textContent = pos >= 1 && pos <= N ? `${pos} / ${N}` : (pos > N ? `${N} / ${N}` : '');
      topProgress.firstChild.style.width = `${N ? (Math.min(pos, N) / N) * 100 : 0}%`;
    } else {
      counter.textContent = `${done} / ${steps().length} kroków`;
      topProgress.firstChild.style.width = `${steps().length ? (done / steps().length) * 100 : 0}%`;
    }
  }

  function draw({ animate = false } = {}) {
    if (!data) return;
    drawHeader();
    lessonCol.replaceChildren();
    if (view === 'list') { drawList(); return; }
    const N = segs.length;
    card = null;
    const page = pos === 0 ? startScreen() : (pos > N ? endScreen() : (segs[pos - 1].q ? questionScreen(segs[pos - 1]) : segmentScreen(segs[pos - 1])));
    if (animate) page.classList.add('seg-enter');
    lessonCol.append(page);
  }

  function goalsOf(lesson) {
    if (lesson && (lesson.goals || []).length) return lesson.goals;
    return lesson && lesson.goal ? [lesson.goal] : [];
  }

  function resourcesBlock(lesson, open = false) {
    if (!lesson || !(lesson.resources || []).length) return null;
    return h('details', { class: 'fx-fold', open },
      h('summary', {}, `Źródła (${lesson.resources.length})`),
      h('ul', { class: 'fx-res' }, lesson.resources.map((r) => h('li', {},
        h('a', { href: r.url, target: '_blank', rel: 'noopener', title: r.url }, `${KIND_ICON[r.kind] || '🔗'} ${r.title}`),
        r.paid ? h('span', { title: 'płatne (w abonamencie)' }, ' 💰') : null))));
  }

  function startScreen() {
    const { day, lesson, week, type_meta: tm } = data;
    const N = segs.length;
    const saved = day.lesson_pos && day.lesson_pos.pos >= 1 && day.lesson_pos.pos <= N ? day.lesson_pos.pos : 0;
    const done = steps().filter((s) => s.done).length;
    const goals = goalsOf(lesson);
    const concepts = (lesson && lesson.concepts) || [];
    const q = (data.questions || []).length;
    const page = h('section', { class: 'fx-start' },
      h('div', { class: 'fx-eyebrow' }, `Tydzień ${week.num} · ${day.weekday_label || ''}`, ' ', dayTypeBadge(day.type, { [day.type]: tm }), ' ',
        allDone() ? statusBadge('done') : (done || saved ? statusBadge('doing', { done, total: steps().length }) : statusBadge('todo'))),
      h('h1', { class: 'fx-h1' }, (lesson && lesson.title) || day.title),
      h('p', { class: 'fx-meta' }, `~${day.minutes} min · ${steps().length} ${steps().length === 1 ? 'krok' : 'kroki'} · ${N} segmentów${q ? ` · ${q} pyt. do utrwalenia` : ''}`));
    const legal = legalNote(day, week);
    if (legal) page.append(legal);
    if (goals.length) {
      page.append(h('h2', { class: 'fx-h2' }, 'Po tej lekcji będziesz umieć'),
        h('ul', { class: 'fx-goals' }, goals.map((g) => h('li', {}, renderInline(g)))));
    }
    if (concepts.length) {
      page.append(h('h2', { class: 'fx-h2' }, 'Kluczowe pojęcia'),
        h('dl', { class: 'fx-concepts' }, concepts.flatMap((c) => { const [t, d] = splitConcept(c); return [h('dt', {}, renderInline(t)), h('dd', {}, renderInline(d))]; })));
    }
    page.append(h('h2', { class: 'fx-h2' }, 'Plan lekcji'),
      h('ol', { class: 'fx-plan' }, steps().map((st, i) => {
        const first = segs.findIndex((s) => s.si === i) + 1;
        return h('li', { class: st.done ? 'done' : '' },
          h('a', { class: 'linkish', href: '#', onClick: (e) => { e.preventDefault(); go(first); } }, st.text), ' ',
          h('span', { class: 'fx-min' }, `${st.minutes} min`), st.done ? h('span', { class: 'status done' }, 'zrobione') : null);
      })));
    const res = resourcesBlock(lesson);
    if (res) page.append(res);
    const actions = h('div', { class: 'fx-actions' });
    if (allDone()) {
      actions.append(h('button', { class: 'btn solid', onClick: () => go(N + 1) }, 'Zobacz podsumowanie →'),
        h('button', { class: 'btn ghost', onClick: () => go(1) }, 'Przejrzyj od początku'));
    } else if (saved) {
      actions.append(h('button', { class: 'btn solid', onClick: () => go(saved) }, `Kontynuuj od ${saved} / ${N} →`),
        h('button', { class: 'btn text', onClick: () => go(1) }, 'Zacznij od początku'));
    } else {
      actions.append(h('button', { class: 'btn solid', onClick: () => go(1) }, 'Zacznij lekcję →'));
    }
    page.append(actions, keysHint());
    return page;
  }

  function keysHint() {
    return h('p', { class: 'fx-keys' }, h('kbd', {}, '←'), ' ', h('kbd', {}, '→'), ' segmenty · ', h('kbd', {}, 'spacja'), ' timer · ',
      h('kbd', {}, 'n'), ' notatki · ', h('kbd', {}, 'g'), ' słowniczek · ', h('kbd', {}, 'Esc'), ' wyjście');
  }

  async function reloadNote() {
    try {
      const n = await GET(`/api/lesson-note/${encodeURIComponent(dayId)}`);
      notePath = n.path; ta.value = n.body || ''; lastSaved = ta.value; showPath();
      status.textContent = 'zapisano ✓';
    } catch (_) { /* ignore */ }
  }

  function questionScreen(sg) {
    const { q, si } = sg;
    const answered = new Set();
    const skip = h('button', { class: 'btn text', title: 'Pytanie wróci w utrwaleniu', onClick: () => go(pos + 1) }, 'Pomiń');
    card = questionCard(q, {
      ctx: 'lekcja', eyebrow: `pytanie sprawdzające po kroku ${si + 1}`, showLink: false,
      beforeSend: async () => { saveSoon.flush(); await saving; }, // notatnik nie nadpisze odpowiedzi zapisanej w notatce
      onDone: (r) => { answered.add(q.id); skip.remove(); if (r.note_path) reloadNote(); },
      onNext: () => go(pos + 1),
    });
    const page = h('section', { class: 'fx-seg fx-qseg' }, card.el);
    if (q.kind === 'task') { const hp = hintPanel(sg.st.id, sg.st.hints); if (hp) page.append(hp); }
    page.append(h('div', { class: 'fx-nav' },
      h('button', { class: 'btn ghost', onClick: () => go(pos - 1), 'aria-label': 'Poprzedni segment' }, '← Wstecz'),
      h('span', { class: 'spacer' }),
      skip));
    return page;
  }

  function segmentScreen(sg) {
    const { st, si, ii, n, text } = sg;
    const last = ii === n - 1;
    const total = steps().length;
    const page = h('section', { class: `fx-seg ${st.done ? 'is-done' : ''}` },
      h('div', { class: 'fx-eyebrow' }, `Krok ${si + 1} z ${total} · ${st.minutes} min`, n > 1 ? ` · punkt ${ii + 1} z ${n}` : '',
        st.done ? h('span', { class: 'status done' }, 'zrobione') : null),
      h('h2', { class: 'fx-seg-title' }, st.text));
    const content = h('div', { class: 'fx-seg-body' });
    if (text) content.append(h('p', { class: 'fx-seg-text' }, richText(text, glossSeg.get(pos - 1))));
    else content.append(h('p', { class: 'fx-seg-text' }, st.hint || REST_HINT[st.type] || 'Zrób ten krok i przejdź dalej.'));
    if (st.type === 'rozgrzewka' && ii === 0) { const w = warmupBox(st); if (w) content.append(w); }
    if (ii === 0 && st.link && !(text || '').includes(st.link)) {
      content.append(h('p', { class: 'fx-seg-link' }, h('a', { href: st.link, target: '_blank', rel: 'noopener' }, '↗ Otwórz: ', st.link.replace(/^https?:\/\//, '')),
        ' ', besideButton(st.link)));
    }
    const cmds = text ? cmdBox(commandsIn([text])) : null;
    if (cmds) content.append(cmds);
    if (last) { const hp = hintPanel(st.id, st.hints); if (hp) content.append(hp); }
    page.append(content);
    const backBtn = h('button', { class: 'btn ghost', onClick: () => go(pos - 1), 'aria-label': 'Poprzedni segment' }, '← Wstecz');
    let nextBtn;
    if (last && !st.done) {
      nextBtn = h('button', { class: 'btn solid', onClick: async () => {
        nextBtn.disabled = true;
        await setStepDone(st, true, nextBtn);
        go(allDone() ? segs.length + 1 : pos + 1);
      } }, '✓ Zrobione, dalej →');
    } else {
      nextBtn = h('button', { class: 'btn solid', onClick: () => go(pos + 1) }, pos === segs.length ? 'Podsumowanie →' : 'Dalej →');
    }
    page.append(h('div', { class: 'fx-nav' }, backBtn, h('span', { class: 'spacer' }), nextBtn));
    return page;
  }

  function endScreen() {
    const { lesson, day } = data;
    const page = h('section', { class: 'fx-end' });
    const finished = allDone();
    const left = steps().filter((s) => !s.done);
    page.append(h('h1', { class: 'fx-h1' }, finished ? 'Lekcja ukończona' : 'Koniec materiału'));
    if (!finished) {
      page.append(h('p', { class: 'fx-meta' }, `Nieodhaczone kroki: ${left.length}. Odhacz je, kiedy je zrobisz — wtedy dostaniesz nagrodę za dzień.`),
        h('ul', { class: 'fx-left' }, left.map((st) => h('li', {}, h('a', { class: 'linkish', href: '#', onClick: (e) => { e.preventDefault(); go(segs.findIndex((s) => s.st.id === st.id && s.ii === s.n - 1) + 1); } }, st.text)))));
    }
    if (finished) {
      if (!rewardsEl) rewardsEl = rewardsBox(takeRewards(), xpAtStart);
      page.append(rewardsEl);
    }
    if (lesson && (lesson.remember || []).length) {
      page.append(callout('remember', 'Podsumowanie — zapamiętaj', h('ul', {}, lesson.remember.map((t) => h('li', {}, renderInline(t))))));
    }
    // omówienie i obrona dopiero po zrobieniu labu — nie zdradzają rozwiązania wcześniej
    if (finished && lesson && (lesson.debrief || []).length) {
      page.append(callout('debrief', 'Omówienie — co tu się wydarzyło', h('ul', {}, lesson.debrief.map((t) => h('li', {}, renderInline(t))))));
    }
    if (finished && lesson && (lesson.defense || []).length) {
      page.append(callout('defense', 'Obrona — jak się przed tym chronić', h('ul', {}, lesson.defense.map((t) => h('li', {}, renderInline(t))))));
    }
    const q = data.questions || [];
    const nNote = q.filter((x) => x.kind === 'note').length;
    const weekly = day.type === 'notatki' && data.week && data.week.id;
    const actions = h('div', { class: 'fx-actions' });
    const utrwal = `#/utrwal?day=${encodeURIComponent(day.id)}&from=lesson`;
    if (weekly) {
      actions.append(h('a', { class: 'btn solid', href: `#/utrwal?week=${encodeURIComponent(data.week.id)}` }, '🔀 Powtórka tygodnia →'));
      if (q.length) actions.append(h('a', { class: 'btn ghost', href: utrwal }, `Utrwal tę lekcję (${q.length})`));
    } else if (q.length) {
      actions.append(h('a', { class: 'btn solid', href: utrwal }, `Przejdź do utrwalenia: ${q.length} ${plural(q.length)} →`));
    }
    actions.append(h('a', { class: q.length || weekly ? 'btn ghost' : 'btn solid', href: back }, 'Wróć później'),
      h('button', { class: 'btn text', onClick: () => openJournal(day.id, day.title) }, '📓 Krótki wpis do dziennika'));
    page.append(actions);
    if (nNote) page.append(h('p', { class: 'fx-keys' }, 'Odpowiedzi na pytania z „Zanotuj” zapisują się w notatce z tej lekcji.'));
    return page;
  }

  function drawList() {
    const { day, lesson, week, type_meta: tm } = data;
    const list = h('ol', { class: 'fx-steps' });
    const timerT = timerNow();
    let cur = steps().findIndex((s) => !s.done);
    if (timerT && timerT.mode === 'session' && timerT.day_id === dayId && timerT.step) {
      const i = steps().findIndex((s) => s.id === timerT.step.id);
      if (i >= 0) cur = i;
    }
    lessonCol.append(h('div', { class: 'fx-eyebrow' }, `Tydzień ${week.num} · ${day.weekday_label || ''} · ~${day.minutes} min`, ' ', dayTypeBadge(day.type, { [day.type]: tm })),
      h('h1', { class: 'fx-h1' }, (lesson && lesson.title) || day.title));
    const legal = legalNote(day, week);
    if (legal) lessonCol.append(legal);
    const flat = steps().flatMap((st) => st.lesson || []);
    const glossList = glossaryUses(flat);
    const offsets = []; steps().reduce((a, st, i) => { offsets[i] = a; return a + (st.lesson || []).length; }, 0);
    const goals = goalsOf(lesson);
    if (goals.length) lessonCol.append(h('ul', { class: 'fx-goals compact' }, goals.map((g) => h('li', {}, renderInline(g)))));
    steps().forEach((st, i) => {
      const isCur = i === cur;
      const open = (isCur && !closed.has(st.id)) || opened.has(st.id);
      const chk = h('input', { type: 'checkbox', class: 'chk', checked: st.done, 'aria-label': `Zrobione: ${st.text}`,
        onChange: async () => { await setStepDone(st, chk.checked, chk); draw(); } });
      // pole wyboru i przycisk rozwijania obok siebie (nie zagnieżdżone — czytnik ekranu widzi dwie osobne kontrolki)
      const toggle = h('button', { type: 'button', class: 'fx-step-toggle', 'aria-expanded': open ? 'true' : 'false' },
        h('span', { class: 'fx-step-text' }, st.text), h('span', { class: 'fx-min' }, `${st.minutes} min`));
      const head = h('div', { class: 'fx-step-head' }, chk, toggle);
      const flip = (e) => {
        if (e.target === chk) return;
        if (open) { opened.delete(st.id); if (isCur) closed.add(st.id); } else { opened.add(st.id); closed.delete(st.id); }
        draw();
        const again = document.querySelector(`.fx-steps [data-step="${st.id}"] .fx-step-toggle`);
        if (again && e.detail === 0) again.focus(); // klawiatura: fokus zostaje na tym samym kroku po przerysowaniu
      };
      head.addEventListener('click', flip);
      toggle.addEventListener('keydown', (e) => { if (e.key === ' ') e.stopPropagation(); }); // spacja = rozwiń, nie start/pauza timera
      const li = h('li', { class: `fx-step ${st.done ? 'done' : ''} ${isCur ? 'current' : ''} ${open ? 'open' : ''}`, 'data-step': st.id }, head);
      if (open) {
        const inner = h('div', { class: 'fx-step-body' });
        if (st.type === 'rozgrzewka' && !st.done) { const w = warmupBox(st); if (w) inner.append(w); }
        if ((st.lesson || []).length) inner.append(h('ol', { class: 'fx-items' }, st.lesson.map((t, k) => h('li', {}, richText(t, glossList.get(offsets[i] + k))))));
        else inner.append(h('p', { class: 'fx-hint' }, st.hint || REST_HINT[st.type] || 'Zrób ten krok i odhacz go.'));
        if (st.link) inner.append(h('p', {}, h('a', { href: st.link, target: '_blank', rel: 'noopener' }, '↗ ', st.link), ' ', besideButton(st.link)));
        const cmds = cmdBox(commandsIn(st.lesson || []), { title: 'Komendy w tym kroku' });
        if (cmds) inner.append(cmds);
        const tasks = inLessonQs().filter((x) => x.step_id === st.id && x.kind === 'task');
        tasks.forEach((x) => inner.append(taskBlock(x)));
        const hp = hintPanel(st.id, st.hints);
        if (hp) inner.append(hp);
        if (isCur && !st.done) {
          const b = h('button', { class: 'btn small fx-done', onClick: async () => { await setStepDone(st, true, b); draw(); } }, '✓ Zrobione, dalej');
          inner.append(b);
        }
        li.append(inner);
      }
      list.append(li);
    });
    lessonCol.append(list);
    if (allDone()) lessonCol.append(endScreen());
    else {
      const res = resourcesBlock(lesson);
      if (res) lessonCol.append(res);
      if (lesson && (lesson.remember || []).length) {
        lessonCol.append(h('details', { class: 'fx-fold' }, h('summary', {}, 'Zapamiętaj'),
          h('ul', {}, lesson.remember.map((t) => h('li', {}, renderInline(t))))));
      }
    }
  }

  // ---------- timer w pasku: bieżący krok, pozostały czas, pauza ----------
  let timerKey = '';
  function drawTimer() {
    const t = timerNow();
    const mine = t && t.mode === 'session' && t.day_id === dayId && t.step;
    const key = !t ? 'none' : `${t.id}:${t.step_index}:${t.running}:${mine ? 1 : 0}`;
    if (key !== timerKey) {
      timerKey = key;
      timerBox.replaceChildren();
      if (!t) {
        timerBox.append(h('button', { class: 'fx-btn', title: 'Timer poprowadzi Cię przez kroki (spacja)', onClick: async () => {
          await startSession(dayId); drawTimer(); load();
        } }, '▶ Start z timerem'));
      } else {
        timerBox.append(...[
          mine ? h('span', { class: 'fx-tstep', title: t.step.text }, t.step.text) : h('span', { class: 'fx-tstep' }, t.topic || 'Timer'),
          h('span', { class: `fx-clock ${t.running ? '' : 'paused'}`, title: mine ? 'Pozostało w tym kroku' : 'Czas' }, ''),
          h('button', { class: 'fx-btn icon', title: 'Pauza / wznów (spacja)', 'aria-label': t.running ? 'Pauza' : 'Wznów', onClick: () => togglePause(dayId) }, t.running ? '⏸' : '▶'),
          mine ? h('button', { class: 'fx-btn icon', title: 'Odhacz bieżący krok i przejdź dalej', 'aria-label': 'Następny krok', onClick: nextStep }, '⏭') : null].filter(Boolean));
      }
    }
    const clock = timerBox.querySelector('.fx-clock');
    if (clock && t) clock.textContent = mine ? fmtClock(t.stepRemainingNow) : fmtClock(t.elapsedNow);
  }

  async function load() {
    try {
      data = await GET(`/api/day/${encodeURIComponent(dayId)}`);
      buildSegments();
      draw();
      drawTimer();
    } catch (e) {
      lessonCol.replaceChildren(h('p', { class: 'fx-hint' }, `Nie udało się wczytać lekcji: ${e.message}`));
    }
  }

  // ---------- zdarzenia ----------
  let lastStepIdx = null;
  const onTick = () => {
    drawTimer();
    const t = timerNow();
    const idx = t && t.day_id === dayId ? t.step_index : null;
    if (idx !== lastStepIdx) { lastStepIdx = idx; if (data && view === 'list') draw(); }
  };
  const onRefresh = async () => { // np. timer odhaczył krok
    if (!data) return;
    try { data = await GET(`/api/day/${encodeURIComponent(dayId)}`); buildSegments(); draw(); } catch (_) { /* ignore */ }
  };
  const onFocusNotes = () => (notesOpen ? setNotes(false) : setNotes(true, true)); // klawisz n: pokaż / schowaj
  const onKey = (e) => {
    if (document.querySelector('.modal-back')) return;
    if (e.key === 'Escape') {
      const t = e.target;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) { t.blur(); return; }
      location.hash = back;
      return;
    }
    if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey || view !== 'seg' || !data) return;
    if (card && e.key !== 'ArrowLeft' && card.key(e)) { e.preventDefault(); return; }
    if (card && !card.answered() && e.key === 'ArrowRight') return; // najpierw odpowiedz albo „Pomiń”
    if (e.key === 'ArrowRight') { e.preventDefault(); const b = lessonCol.querySelector('.fx-nav .btn.solid, .fx-actions .btn.solid'); if (pos >= 1 && pos <= segs.length && b) b.click(); else if (pos === 0) go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (pos > 0) go(pos - 1); }
  };
  const onUnload = () => {
    if (ta.value === lastSaved) return;
    try {
      fetch(`/api/lesson-note/${encodeURIComponent(dayId)}`, { method: 'PUT', keepalive: true,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: ta.value, path: notePath }) });
    } catch (_) { /* ignore */ }
  };
  window.addEventListener('cq:tick', onTick);
  window.addEventListener('cq:refresh', onRefresh);
  window.addEventListener('cq:focus-notes', onFocusNotes);
  window.addEventListener('beforeunload', onUnload);
  document.addEventListener('keydown', onKey);

  setNotes(notesOpen);
  lessonCol.tabIndex = -1;
  try {
    const n = await GET(`/api/lesson-note/${encodeURIComponent(dayId)}`);
    notePath = n.path; ta.value = n.body || ''; lastSaved = ta.value; showPath();
  } catch (_) { /* notatnik utworzy plik przy pierwszym zapisie */ }

  try {
    [data] = await Promise.all([GET(`/api/day/${encodeURIComponent(dayId)}`), loadRef()]);
    setGlossaryWeek(data.week && data.week.id);
    buildSegments();
    category = LAB_TYPES.has(data.day.type) ? 'lab' : 'read';
    const lv = (state.summary && state.summary.settings && state.summary.settings.lesson_view) || {};
    view = params.get('view') || lv[category] || (category === 'lab' ? 'list' : 'seg');
    // wznowienie dokładnie w miejscu przerwania (gdy lekcja nie jest jeszcze skończona)
    const lp = data.day.lesson_pos;
    pos = !allDone() && lp && lp.pos >= 1 && lp.pos <= segs.length ? lp.pos : 0;
    if (params.get('seg')) pos = Math.max(0, Math.min(segs.length + 1, Number(params.get('seg')) || 0));
    if (params.get('after')) { // po rozgrzewce z powtórek: następny krok
      const si = steps().findIndex((st) => st.id === params.get('after'));
      const k = segs.findIndex((sg) => sg.si === si + 1);
      if (k >= 0) { pos = k + 1; view = 'seg'; }
    }
    if (params.get('step')) { // „Wróć do fragmentu lekcji” z pytania
      const k = segs.findIndex((sg) => sg.st.id === params.get('step') && !sg.q);
      if (k >= 0) { pos = k + 1; view = 'seg'; }
    }
    setView(view);
    drawTimer();
  } catch (e) {
    lessonCol.replaceChildren(h('p', { class: 'fx-hint' }, `Nie udało się wczytać lekcji: ${e.message}`));
  }

  return () => {
    document.body.classList.remove('focus-mode');
    saveSoon.cancel();
    savePos.flush();
    if (ta.value !== lastSaved) save();
    releaseQuiet(); // nagrody bez ekranu końcowego nie przepadają
    setGlossaryWeek(null);
    window.removeEventListener('cq:tick', onTick);
    window.removeEventListener('cq:refresh', onRefresh);
    window.removeEventListener('cq:focus-notes', onFocusNotes);
    window.removeEventListener('beforeunload', onUnload);
    document.removeEventListener('keydown', onKey);
  };
}
