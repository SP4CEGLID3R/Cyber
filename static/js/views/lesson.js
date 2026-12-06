// Tryb lekcji (skupienie): na ekranie tylko lekcja i notatnik obok. Bez menu, HUD-u i ozdobników.
import { GET, POST, state } from '../api.js';
import { sound, toastError } from '../fx.js';
import { openJournal } from '../modals.js';
import { renderInline, renderMarkdown } from '../md.js';
import { nextStep, startSession, timerNow, togglePause } from '../timercore.js';
import { callout, debounce, fmtClock, h } from '../util.js';

const KIND_ICON = { film: '🎬', wideo: '🎬', lab: '🧪', 'ćwiczenie': '🏋️', 'artykuł': '📄', kurs: '🎓', 'narzędzie': '🛠️',
  'książka': '📖', docs: '📚', ctf: '🚩', blog: '✍️', strona: '🌐', podcast: '🎧' };

const pref = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignore */ } },
};

export async function render(root, params) {
  document.body.classList.add('focus-mode');
  const dayId = params.get('day') || (state.summary && state.summary.today_id);
  const back = params.get('from') === 'plan' ? '#/plan' : '#/dzis';
  if (!dayId) { location.hash = back; return () => document.body.classList.remove('focus-mode'); }

  let data = null;
  const opened = new Set();      // kroki rozwinięte ręcznie
  const closed = new Set();      // bieżący krok zwinięty ręcznie

  // ---------- szkielet ----------
  const timerBox = h('div', { class: 'fx-timer' });
  const notesBtn = h('button', { class: 'fx-btn', title: 'Pokaż / ukryj notatnik (n)', onClick: () => setNotes(!notesOpen) }, '✍️ Notatki');
  const titleBox = h('div', { class: 'fx-title' });
  const bar = h('header', { class: 'fx-bar' },
    h('a', { class: 'fx-btn', href: back, title: 'Wyjdź z lekcji (Esc)' }, '← Wyjdź'), titleBox, timerBox, notesBtn);
  const lessonCol = h('article', { class: 'fx-lesson' });
  const notesCol = h('aside', { class: 'fx-notes' });
  const body = h('div', { class: 'fx-body' }, h('div', { class: 'fx-scroll' }, lessonCol), notesCol);
  root.append(h('div', { class: 'focus' }, bar, body));

  let notesOpen = pref.get('cq-fx-notes', window.innerWidth > 900 ? '1' : '0') === '1';
  function setNotes(open, focus = false) {
    notesOpen = open;
    body.classList.toggle('notes-open', open);
    notesBtn.classList.toggle('on', open);
    pref.set('cq-fx-notes', open ? '1' : '0');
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
    else if (e.key === 'Tab' && !e.shiftKey) { // wcięcie zamiast skoku do kolejnego pola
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
  const insertBtn = h('button', { class: 'fx-btn small', title: 'Wstaw pytania z sekcji „Zanotuj” jako nagłówki' }, '＋ Pytania z lekcji');
  insertBtn.addEventListener('click', () => {
    const items = (data && data.lesson && data.lesson.notes) || [];
    const missing = items.filter((n) => !ta.value.includes(n));
    if (!missing.length) return;
    const add = missing.map((n) => `## ${n}\n\n`).join('');
    ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, '\n\n') : '') + add;
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  });
  notesCol.append(
    h('div', { class: 'fx-notes-head' }, h('b', {}, 'Notatki'), status, h('span', { style: { flex: 1 } }), insertBtn, prevBtn,
      h('button', { class: 'fx-btn small fx-close', title: 'Ukryj notatnik', onClick: () => setNotes(false) }, '✕')),
    ta, preview, pathEl);

  // ---------- lekcja ----------
  function currentIndex(steps) {
    const t = timerNow();
    if (t && t.mode === 'session' && t.day_id === dayId && t.step) {
      const i = steps.findIndex((s) => s.id === t.step.id);
      if (i >= 0) return i;
    }
    return steps.findIndex((s) => !s.done);
  }

  async function toggleStep(step, done) {
    try { await POST(`/api/steps/${step.id}`, { done }); if (done) sound('step'); await load(); } catch (e) { toastError(e.message); }
  }

  function drawLesson() {
    const { day, lesson, week } = data;
    titleBox.innerHTML = '';
    titleBox.append(h('small', {}, `Tydzień ${week.num} · ${day.weekday_label || ''}`), h('span', {}, (lesson && lesson.title) || day.title));

    lessonCol.innerHTML = '';
    const steps = day.steps;
    const cur = currentIndex(steps);
    const done = steps.filter((s) => s.done).length;

    lessonCol.append(h('h1', { class: 'fx-h1' }, (lesson && lesson.title) || day.title));
    if (lesson && lesson.goal) lessonCol.append(h('p', { class: 'fx-goal' }, renderInline(lesson.goal)));
    lessonCol.append(h('div', { class: 'fx-progress', title: `${done}/${steps.length} kroków` },
      h('div', { style: { width: `${steps.length ? (done / steps.length) * 100 : 0}%` } })));

    const list = h('ol', { class: 'fx-steps' });
    steps.forEach((st, i) => {
      const isCur = i === cur;
      const open = (isCur && !closed.has(st.id)) || opened.has(st.id);
      const chk = h('input', { type: 'checkbox', class: 'chk', checked: st.done, 'aria-label': `Zrobione: ${st.text}`,
        onChange: () => toggleStep(st, chk.checked) });
      const head = h('div', { class: 'fx-step-head', role: 'button', tabindex: '0', 'aria-expanded': open ? 'true' : 'false' },
        chk, h('span', { class: 'fx-step-text' }, st.text), h('span', { class: 'fx-min' }, `${st.minutes} min`));
      const flip = (e) => {
        if (e.target === chk) return;
        if (open) { opened.delete(st.id); if (isCur) closed.add(st.id); } else { opened.add(st.id); closed.delete(st.id); }
        drawLesson();
      };
      head.addEventListener('click', flip);
      head.addEventListener('keydown', (e) => { if (e.key === 'Enter') flip(e); });
      const li = h('li', { class: `fx-step ${st.done ? 'done' : ''} ${isCur ? 'current' : ''} ${open ? 'open' : ''}` }, head);
      if (open) {
        const inner = h('div', { class: 'fx-step-body' });
        if ((st.lesson || []).length) inner.append(h('ol', { class: 'fx-items' }, st.lesson.map((t) => h('li', {}, renderInline(t)))));
        else if (st.hint) inner.append(h('p', { class: 'fx-hint' }, st.hint));
        else inner.append(h('p', { class: 'fx-hint' }, st.type === 'przerwa' ? 'Wstań, napij się wody, odejdź od ekranu.' : 'Zrób ten krok i odhacz go.'));
        if (st.link) inner.append(h('p', {}, h('a', { href: st.link, target: '_blank', rel: 'noopener' }, '↗ ', st.link)));
        if (isCur && !st.done) inner.append(h('button', { class: 'fx-btn fx-done', onClick: () => toggleStep(st, true) }, '✓ Zrobione, dalej'));
        li.append(inner);
      }
      list.append(li);
    });
    lessonCol.append(list);

    if (done === steps.length && steps.length) {
      lessonCol.append(h('div', { class: 'fx-finish' }, h('div', { class: 'fx-finish-t' }, '🎉 Lekcja zrobiona'),
        h('button', { class: 'fx-btn', onClick: () => openJournal(day.id, day.title) }, '📓 Krótki wpis do dziennika'),
        h('a', { class: 'fx-btn', href: back }, 'Wróć')));
    }

    if (lesson && (lesson.resources || []).length) {
      lessonCol.append(h('section', { class: 'fx-sec' }, h('h2', {}, 'Źródła'),
        h('ul', { class: 'fx-res' }, lesson.resources.map((r) => h('li', {},
          h('a', { href: r.url, target: '_blank', rel: 'noopener', title: r.url }, `${KIND_ICON[r.kind] || '🔗'} ${r.title}`),
          r.paid ? h('span', { class: 'fx-paid', title: 'płatne (w abonamencie)' }, ' 💰') : null)))));
    }
    if (lesson && (lesson.remember || []).length) {
      lessonCol.append(h('section', { class: 'fx-sec' }, callout('remember', 'Zapamiętaj',
        h('ul', {}, lesson.remember.map((t) => h('li', {}, renderInline(t)))))));
    }
    if (lesson && (lesson.notes || []).length) {
      lessonCol.append(h('section', { class: 'fx-sec' }, h('h2', {}, 'Zanotuj'),
        h('ul', {}, lesson.notes.map((t) => h('li', {}, renderInline(t)))),
        h('button', { class: 'fx-btn small', onClick: () => { setNotes(true); insertBtn.click(); } }, '＋ Wstaw te pytania do notatek')));
    }
  }

  // ---------- timer w pasku ----------
  let timerKey = '';
  function drawTimer() {
    const t = timerNow();
    const mine = t && t.mode === 'session' && t.day_id === dayId && t.step;
    const key = !t ? 'none' : `${t.id}:${t.step_index}:${t.running}:${mine ? 1 : 0}`;
    if (key !== timerKey) {
      timerKey = key;
      timerBox.innerHTML = '';
      if (!t) {
        timerBox.append(h('button', { class: 'fx-btn', title: 'Timer poprowadzi Cię przez kroki i sam je odhaczy', onClick: async () => {
          await startSession(dayId); drawTimer(); load();
        } }, '▶ Start z timerem'));
      } else {
        timerBox.append(h('span', { class: `fx-clock ${t.running ? '' : 'paused'}` }, ''),
          h('button', { class: 'fx-btn icon', title: 'Pauza / wznów (spacja)', onClick: togglePause }, t.running ? '⏸' : '▶'),
          mine ? h('button', { class: 'fx-btn icon', title: 'Odhacz bieżący krok i przejdź dalej', onClick: nextStep }, '⏭') : null);
      }
    }
    const clock = timerBox.querySelector('.fx-clock');
    if (clock && t) clock.textContent = mine ? `${fmtClock(t.stepRemainingNow)}` : `${fmtClock(t.elapsedNow)}`;
  }

  async function load() {
    try {
      data = await GET(`/api/day/${encodeURIComponent(dayId)}`);
      drawLesson();
      drawTimer();
    } catch (e) {
      lessonCol.innerHTML = '';
      lessonCol.append(h('p', { class: 'fx-hint' }, `Nie udało się wczytać lekcji: ${e.message}`));
    }
  }

  // ---------- zdarzenia ----------
  let lastStepIdx = null;
  const onTick = () => {
    drawTimer();
    const t = timerNow();
    const idx = t && t.day_id === dayId ? t.step_index : null;
    if (idx !== lastStepIdx) { lastStepIdx = idx; if (data) drawLesson(); }
  };
  const onRefresh = () => load();
  const onFocusNotes = () => setNotes(true, true);
  const onKey = (e) => {
    if (e.key !== 'Escape' || document.querySelector('.modal-back')) return;
    const t = e.target;
    if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) { t.blur(); return; }
    location.hash = back;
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
  try {
    const n = await GET(`/api/lesson-note/${encodeURIComponent(dayId)}`);
    notePath = n.path; ta.value = n.body || ''; lastSaved = ta.value; showPath();
  } catch (_) { /* notatnik zadziała i bez tego — utworzy plik przy pierwszym zapisie */ }
  await load();

  return () => {
    document.body.classList.remove('focus-mode');
    saveSoon.cancel();
    if (ta.value !== lastSaved) save();
    window.removeEventListener('cq:tick', onTick);
    window.removeEventListener('cq:refresh', onRefresh);
    window.removeEventListener('cq:focus-notes', onFocusNotes);
    window.removeEventListener('beforeunload', onUnload);
    document.removeEventListener('keydown', onKey);
  };
}
