// Ekran „Dziś”: jedna rzecz do zrobienia teraz.
import { GET, POST, state } from '../api.js';
import { sound, toast, toastError } from '../fx.js';
import { openJournal, openNewNote } from '../modals.js';
import { startSession, timerNow } from '../timercore.js';
import { debounce, h, ring } from '../util.js';
import { lessonFull, lessonSteps, noteFromLesson, resourceLinks } from '../lessonview.js';

const STEP_LABEL = { rozgrzewka: 'Rozgrzewka', blok: 'Blok', przerwa: 'Przerwa', dziennik: 'Dziennik', zadanie: 'Zadanie' };

export function stepRow(step, { onToggle, onWhat, current = false, compact = false } = {}) {
  const chk = h('input', { type: 'checkbox', class: 'chk', checked: step.done, 'aria-label': `Zrobione: ${step.text}`,
    onChange: () => onToggle && onToggle(step, chk.checked, chk) });
  const sub = h('div', { class: 'step-sub' });
  if (step.note) sub.append(h('div', { class: 'step-note' }, step.note));
  if (step.type === 'blok' && !compact) {
    const save = debounce((v) => onWhat && onWhat(step, v), 600);
    const inp = h('input', { type: 'text', class: 'inline step-what', value: step.what || '', placeholder: `Co konkretnie robię? ${step.hint || ''}`,
      'aria-label': 'Co konkretnie robię', onInput: () => save(inp.value), onBlur: () => save.flush(inp.value) });
    sub.append(inp);
  } else if (step.what) sub.append(h('div', { class: 'step-what muted' }, '→ ', step.what));
  if (step.loot) sub.append(h('div', { class: 'step-loot muted' }, `🎁 ${step.loot.name} (+${step.loot.xp} XP)`));
  return h('li', { class: `step st-${step.type} ${step.done ? 'done' : ''} ${current ? 'current' : ''}` },
    chk,
    h('div', {}, h('span', { class: 'step-text' }, step.text), ' ',
      step.link ? h('a', { href: step.link, target: '_blank', rel: 'noopener', title: step.link }, '↗') : null),
    h('span', { class: 'step-min', title: STEP_LABEL[step.type] || '' }, `${step.minutes} min`),
    sub.children.length ? sub : null);
}

export async function render(root) {
  let data = null;
  let pendingReload = false;

  async function load() {
    const el = document.activeElement;
    if (el && root.contains(el) && el.tagName === 'INPUT' && el.type === 'text') { pendingReload = true; return; }
    try { data = await GET('/api/today'); draw(); } catch (e) { toastError(e.message); }
  }

  async function toggle(step, done) {
    try {
      await POST(`/api/steps/${step.id}`, { done });
      if (done) sound('step');
      load();
    } catch (e) { toastError(e.message); }
  }
  async function saveWhat(step, what) {
    try { await POST(`/api/steps/${step.id}/what`, { what }); step.what = what; } catch (e) { toastError(e.message); }
  }

  function draw() {
    root.innerHTML = '';
    const s = state.summary;
    const wrap = h('div', { class: 'today' });
    root.append(wrap);
    if (s.paused) {
      wrap.append(h('div', { class: 'banner pause' }, h('span', { style: { fontSize: '1.4rem' } }, '❄️'),
        h('div', { style: { flex: 1 } }, h('b', {}, 'Pauza (urlop). '), 'Seria jest zamrożona — odpoczywaj bez wyrzutów.'),
        h('button', { class: 'btn small', style: { '--c': 'var(--yellow)' }, onClick: async () => { await POST('/api/pause', { on: false }); toast('Witaj z powrotem! 🔥', { icon: '⚡' }); load(); } }, 'Wracam do nauki')));
    }
    if (s.next_step) {
      wrap.append(h('div', { class: 'banner next' }, h('span', { style: { fontSize: '1.3rem' } }, '➡️'),
        h('div', {}, h('b', {}, 'Następny krok: '), s.next_step)));
    }
    const t = data.today;
    if (!t) {
      wrap.append(h('div', { class: 'hero', style: { '--accent': 'var(--green)' } },
        h('h1', {}, '🏁 Plan ukończony!'), h('p', {}, 'Wszystkie dni odhaczone. Czas na nowy plan — dodaj tygodnie w zakładce „Plan” albo zaimportuj je z Markdown.'),
        h('a', { class: 'btn solid', href: '#/plan' }, 'Otwórz plan')));
      return;
    }
    const day = t.day;
    const steps = day.steps;
    const done = steps.filter((x) => x.done).length;
    const curIdx = steps.findIndex((x) => !x.done);
    const cur = curIdx >= 0 ? steps[curIdx] : null;
    const tm = timerNow();
    const active = tm && tm.day_id === day.id && tm.mode === 'session';

    const pct = steps.length ? done / steps.length : 0;
    const rg = ring(pct, { size: 104, color: t.stage.color, label: `${done}/${steps.length}`, sub: 'kroki' });
    const startBtn = active
      ? h('a', { class: 'btn huge solid', href: '#/timer', style: { '--c': t.stage.color } }, tm.running ? '⏱ Trwa sesja' : '⏯ Wznów sesję')
      : h('button', { class: 'btn huge solid', style: { '--c': t.stage.color }, onClick: async () => { await startSession(day.id); location.hash = '#/timer'; } },
        done ? '▶ Kontynuuj sesję' : '▶ Zacznij sesję');

    wrap.append(h('section', { class: `hero dt-${day.type}`, style: { '--accent': t.stage.color } },
      h('div', { class: 'hero-top' },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { class: 'hero-meta' },
            h('span', { class: 'chip', style: { '--c': t.stage.color } }, `ETAP ${t.stage.num}`),
            h('span', { class: 'chip' }, `TYDZIEŃ ${t.week.num}`),
            day.weekday_label ? h('span', { class: 'chip' }, day.weekday_label.toUpperCase()) : null,
            h('span', { class: 'chip', style: { '--c': t.type_meta.color } }, `${t.type_meta.icon} ${t.type_meta.label}`),
            h('span', { class: 'chip', title: 'Pozycja w planie' }, `#${t.position.index}/${t.position.total}`)),
          h('h1', {}, day.title),
          h('div', { class: 'muted small' }, `${t.stage.title}${t.week.title !== t.stage.title ? ' · ' + t.week.title : ''} · ${day.minutes} min`)),
        rg),
      h('div', { class: 'now-box' },
        h('div', { class: 'now-label' }, cur ? 'TERAZ' : 'GOTOWE'),
        cur ? [h('div', { class: 'now-text' }, cur.text, h('span', { class: 'muted small' }, `  ${cur.minutes} min`)),
          (cur.lesson || []).length ? lessonSteps(cur.lesson, { cls: 'now-steps' }) : h('div', { class: 'now-what' }, cur.what ? `→ ${cur.what}` : cur.hint),
          cur.what && (cur.lesson || []).length ? h('div', { class: 'now-what' }, `→ ${cur.what}`) : null,
          cur.link ? h('a', { href: cur.link, target: '_blank', rel: 'noopener' }, cur.link) : null]
          : h('div', { class: 'now-text' }, 'Wszystkie kroki odhaczone 🎉')),
      t.lesson && (t.lesson.resources || []).length ? h('div', { class: 'now-res' }, h('div', { class: 'now-label' }, 'ŹRÓDŁA LEKCJI'), resourceLinks(t.lesson.resources)) : null,
      h('div', { class: 'hero-actions' }, startBtn,
        h('a', { class: 'btn ghost', href: '#/timer?mode=free' }, '⏱ Tryb wolny'))));

    if (t.lesson) {
      const lf = h('details', { class: 'fold lesson-fold' }, h('summary', {}, `📖 Cała lekcja krok po kroku${t.lesson.title ? ': ' + t.lesson.title : ''}`),
        h('div', { class: 'fold-body' }, lessonFull(t.lesson, { dayId: day.id, currentLabel: cur ? cur.text : '' })));
      try { lf.open = localStorage.getItem('cq-lesson-open') === '1'; } catch (_) { /* ignore */ }
      lf.addEventListener('toggle', () => { try { localStorage.setItem('cq-lesson-open', lf.open ? '1' : '0'); } catch (_) { /* ignore */ } });
      wrap.append(lf);
    }

    wrap.append(h('ul', { class: 'steps' }, steps.map((st, i) => stepRow(st, { onToggle: toggle, onWhat: saveWhat, current: i === curIdx }))));

    // tydzień w kropkach
    const icons = (state.meta && state.meta.day_types) || {};
    wrap.append(h('details', { class: 'fold', open: true },
      h('summary', {}, `Tydzień ${t.week.num}: ${t.week.title}`),
      h('div', { class: 'fold-body' },
        h('div', { class: 'week-dots' }, t.week.days.map((d) => h('div', {
          class: `wdot dt-${d.type} ${d.done ? 'done' : ''} ${d.id === day.id ? 'is-today' : ''}`, title: `${d.title}${d.done ? ' ✓' : ''}`,
        }, h('span', { class: 'i' }, d.done ? '✓' : (icons[d.type] || {}).icon || '•'), (state.meta?.weekday_labels || {})[d.weekday] || ''))),
        t.week.can_do ? h('div', { class: 'small', style: { marginTop: '.7rem' } }, h('b', { style: { color: 'var(--green)' } }, 'Umiem po tygodniu: '), t.week.can_do) : null)));

    const mats = [...t.materials, ...t.always_materials];
    if (mats.length) {
      wrap.append(h('details', { class: 'fold' }, h('summary', {}, `📚 Materiały etapu (${mats.length})`),
        h('div', { class: 'fold-body links' }, mats.map((m) => h('a', { href: m.url, target: '_blank', rel: 'noopener', title: m.paid ? `${m.url} (płatne)` : m.url, class: m.paid ? 'paid' : '' }, m.title || m.url, m.paid ? ' 💰' : '')))));
    }
    const notesBody = h('div', { class: 'fold-body' }, h('span', { class: 'muted small' }, 'Ładuję…'));
    const notesFold = h('details', { class: 'fold' }, h('summary', {}, '🗒️ Notatki tego dnia'), notesBody);
    notesFold.addEventListener('toggle', async () => {
      if (!notesFold.open) return;
      try {
        const r = await GET(`/api/notes/for-day/${encodeURIComponent(day.id)}`);
        notesBody.innerHTML = '';
        notesBody.append(r.notes.length
          ? h('div', { class: 'links' }, r.notes.map((n) => h('a', { href: `#/notatki?p=${encodeURIComponent(n.path)}` }, n.name)))
          : h('span', { class: 'muted small' }, 'Brak notatek powiązanych z tym dniem.'),
        h('div', { style: { marginTop: '.6rem' } }, h('button', { class: 'btn small ghost', onClick: () => openNewNote({ planDay: day.id }) }, '＋ Notatka do tego dnia')));
      } catch (e) { toastError(e.message); }
    });
    wrap.append(notesFold);

    wrap.append(h('div', { class: 'today-foot' },
      h('button', { class: 'btn ghost small', onClick: () => openJournal(day.id, day.title) }, '📓 Dziennik'),
      t.lesson ? h('button', { class: 'btn ghost small', onClick: () => noteFromLesson(day.id) }, '🗒️ Notatka z lekcji') : h('button', { class: 'btn ghost small', onClick: () => openNewNote({ planDay: day.id }) }, '🗒️ Nowa notatka'),
      h('button', { class: 'btn ghost small', title: 'Oznacza dzień jako ukończony bez odhaczania kroków', onClick: async () => {
        if (!confirm('Oznaczyć cały dzień jako ukończony?')) return;
        try { await POST(`/api/days/${day.id}`, { done: true }); load(); } catch (e) { toastError(e.message); }
      } }, '✓ Dzień zrobiony'),
      !s.paused ? h('button', { class: 'btn ghost small', title: 'Urlop/choroba: zamraża serię', onClick: async () => {
        await POST('/api/pause', { on: true }); toast('Pauza włączona. Seria zamrożona ❄️', { icon: '🏖️' }); load();
      } }, '❄️ Pauza (urlop)') : null));
  }

  const onRefresh = () => load();
  const onFocusOut = () => { if (pendingReload) { pendingReload = false; setTimeout(load, 50); } };
  window.addEventListener('cq:refresh', onRefresh);
  root.addEventListener('focusout', onFocusOut);
  await load();
  return () => { window.removeEventListener('cq:refresh', onRefresh); root.removeEventListener('focusout', onFocusOut); };
}
