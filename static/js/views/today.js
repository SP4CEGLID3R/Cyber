// Ekran „Dziś”: jedna rzecz do zrobienia teraz.
import { GET, POST, state } from '../api.js';
import { sound, toast, toastError } from '../fx.js';
import { ask, openJournal } from '../modals.js';
import { startSession, timerNow } from '../timercore.js';
import { debounce, h } from '../util.js';
import { renderInline } from '../md.js';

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
        h('div', {}, h('b', {}, 'Z dziennika, na dziś: '), s.next_step)));
    }
    const rv = s.reviews || { due: 0, new: 0 };
    if (rv.due + rv.new > 0) { // zaległe powtórki mają pierwszeństwo — krótka sesja przed lekcją
      const n = rv.due + rv.new;
      const first = Math.min(n, 15);
      wrap.append(h('a', { class: 'rv-banner', href: '#/powtorka?limit=15' },
        h('span', { class: 'rv-ico', 'aria-hidden': 'true' }, '🔁'),
        h('span', {}, h('b', {}, `Powtórki na dziś: ${n}`), h('span', { class: 'muted' }, ` · ~${Math.max(1, Math.round(first / 3))} min`),
          n > 15 ? h('span', { class: 'muted' }, ` · zacznijmy od ${first}`) : null),
        h('span', { class: 'rv-go' }, 'Zacznij →')));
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

    const lessonHref = `#/lekcja?day=${encodeURIComponent(day.id)}`;
    const meta = [`Tydzień ${t.week.num}`, day.weekday_label, `${t.type_meta.icon} ${t.type_meta.label}`, `${day.minutes} min`].filter(Boolean).join(' · ');
    wrap.append(h('section', { class: 'today-card', style: { '--accent': t.stage.color } },
      h('div', { class: 'tc-meta' }, meta),
      h('h1', { class: 'tc-title' }, (t.lesson && t.lesson.title) || day.title),
      t.lesson && t.lesson.goal ? h('p', { class: 'tc-goal' }, renderInline(t.lesson.goal)) : null,
      h('div', { class: 'tc-progress', title: `${done}/${steps.length} kroków` }, h('div', { style: { width: `${steps.length ? (done / steps.length) * 100 : 0}%` } })),
      h('div', { class: 'tc-now' }, cur ? [h('span', { class: 'muted' }, 'Teraz: '), cur.text] : 'Wszystkie kroki zrobione 🎉'),
      h('div', { class: 'tc-actions' },
        h('a', { class: 'btn huge solid', href: lessonHref, style: { '--c': t.stage.color }, title: 'Tylko lekcja i notatnik — bez rozpraszaczy (skrót: l)' },
          done && cur ? '📖 Wróć do lekcji' : cur ? '📖 Otwórz lekcję' : '📖 Zobacz lekcję'),
        active
          ? h('a', { class: 'btn ghost', href: lessonHref }, tm.running ? '⏱ Trwa sesja' : '⏯ Sesja wstrzymana')
          : cur ? h('button', { class: 'btn ghost', title: 'Timer odlicza kroki i sam je odhacza', onClick: async () => { await startSession(day.id); location.hash = lessonHref; } }, '▶ Z timerem') : null)));

    wrap.append(h('ul', { class: 'steps' }, steps.map((st, i) => stepRow(st, { onToggle: toggle, onWhat: saveWhat, current: i === curIdx, compact: true }))));

    // wszystko inne — schowane
    const more = h('div', { class: 'fold-body more-body' });
    const icons = (state.meta && state.meta.day_types) || {};
    more.append(h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, `Tydzień ${t.week.num}: ${t.week.title}`),
      h('div', { class: 'week-dots' }, t.week.days.map((d) => h('div', {
        class: `wdot dt-${d.type} ${d.done ? 'done' : ''} ${d.id === day.id ? 'is-today' : ''}`, title: `${d.title}${d.done ? ' ✓' : ''}`,
      }, h('span', { class: 'i' }, d.done ? '✓' : (icons[d.type] || {}).icon || '•'), (state.meta?.weekday_labels || {})[d.weekday] || ''))),
      t.week.can_do ? h('div', { class: 'small muted', style: { marginTop: '.6rem' } }, 'Po tygodniu umiesz: ', t.week.can_do) : null));
    const mats = [...t.materials, ...t.always_materials];
    if (mats.length) {
      more.append(h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, `Materiały etapu (${mats.length})`),
        h('div', { class: 'links' }, mats.map((m) => h('a', { href: m.url, target: '_blank', rel: 'noopener', title: m.paid ? `${m.url} (płatne)` : m.url, class: m.paid ? 'paid' : '' }, m.title || m.url, m.paid ? ' 💰' : '')))));
    }
    const notesBox = h('div', { class: 'more-sec' }, h('div', { class: 'more-h' }, 'Notatki tego dnia'), h('span', { class: 'muted small' }, 'Ładuję…'));
    more.append(notesBox);
    more.append(h('div', { class: 'more-sec today-foot' },
      h('button', { class: 'btn ghost small', onClick: () => openJournal(day.id, day.title) }, '📓 Dziennik'),
      h('a', { class: 'btn ghost small', href: '#/timer?mode=free' }, '⏱ Tryb wolny'),
      h('button', { class: 'btn ghost small', title: 'Oznacza dzień jako ukończony bez odhaczania kroków', onClick: async () => {
        if (!await ask('Oznaczyć cały dzień jako ukończony?')) return;
        try { await POST(`/api/days/${day.id}`, { done: true }); load(); } catch (e) { toastError(e.message); }
      } }, '✓ Dzień zrobiony'),
      !s.paused ? h('button', { class: 'btn ghost small', title: 'Urlop/choroba: zamraża serię', onClick: async () => {
        await POST('/api/pause', { on: true }); toast('Pauza włączona. Seria zamrożona ❄️', { icon: '🏖️' }); load();
      } }, '❄️ Pauza (urlop)') : null));
    const moreFold = h('details', { class: 'fold more-fold' }, h('summary', {}, 'Więcej'), more);
    try { moreFold.open = localStorage.getItem('cq-today-more') === '1'; } catch (_) { /* ignore */ }
    const loadNotes = async () => {
      try {
        const r = await GET(`/api/notes/for-day/${encodeURIComponent(day.id)}`);
        notesBox.lastChild.remove();
        notesBox.append(r.notes.length
          ? h('div', { class: 'links' }, r.notes.map((n) => h('a', { href: `#/notatki?p=${encodeURIComponent(n.path)}` }, n.name)))
          : h('span', { class: 'muted small' }, 'Brak — notatki piszesz w lekcji (📖), zapisują się same.'));
      } catch (e) { toastError(e.message); }
    };
    let notesLoaded = false;
    const onToggleMore = () => {
      try { localStorage.setItem('cq-today-more', moreFold.open ? '1' : '0'); } catch (_) { /* ignore */ }
      if (moreFold.open && !notesLoaded) { notesLoaded = true; loadNotes(); }
    };
    moreFold.addEventListener('toggle', onToggleMore);
    if (moreFold.open) { notesLoaded = true; loadNotes(); }
    wrap.append(moreFold);
  }

  const onRefresh = () => load();
  const onFocusOut = () => { if (pendingReload) { pendingReload = false; setTimeout(load, 50); } };
  window.addEventListener('cq:refresh', onRefresh);
  root.addEventListener('focusout', onFocusOut);
  await load();
  return () => { window.removeEventListener('cq:refresh', onRefresh); root.removeEventListener('focusout', onFocusOut); };
}
