// Ekran timera: tryb sesji, tryb wolny, wpisy czasu z ręczną korektą.
import { DEL, GET, POST, PUT, state } from '../api.js';
import { toast, toastError } from '../fx.js';
import { nextStep, startFree, startSession, stopTimer, timerNow, togglePause } from '../timercore.js';
import { fmtClock, fmtDate, h, localInputToIso, ring, toLocalInput } from '../util.js';
import { lessonSteps, resourceLinks } from '../lessonview.js';
import { ask } from '../modals.js';

const dayCache = new Map();
async function dayPayload(id) {
  if (!dayCache.has(id)) dayCache.set(id, GET(`/api/day/${encodeURIComponent(id)}`).catch(() => null));
  return dayCache.get(id);
}

let mode = 'session';
let daysCache = null;

async function days() {
  if (!daysCache) daysCache = (await GET('/api/days/list')).days;
  return daysCache;
}

function dayDatalist(id) {
  const dl = h('datalist', { id });
  days().then((ds) => ds.forEach((d) => dl.append(h('option', { value: d.label }))));
  return dl;
}
async function labelToDayId(label) {
  if (!label) return '';
  const d = (await days()).find((x) => x.label === label);
  return d ? d.id : null;
}
async function dayIdToLabel(id) {
  if (!id) return '';
  const d = (await days()).find((x) => x.id === id);
  return d ? d.label : id;
}

export async function render(root, params) {
  daysCache = null;
  dayCache.clear();
  if (params.get('mode') === 'free') mode = 'free';
  const top = h('div');
  const entriesBox = h('div', { class: 'card' });
  root.append(h('h1', { class: 'view-title' }, '⏱️ Timer', h('span', { class: 'sub' }, 'spacja = start / pauza')), top, h('div', { style: { height: '1rem' } }), entriesBox);

  let rg = null;
  let stepList = null;
  let lastKey = '';

  function drawTop() {
    top.innerHTML = '';
    const t = timerNow();
    lastKey = t ? `${t.id}:${t.step_index}:${t.running}` : 'none';
    const accent = (t && t.stage_color) || 'var(--accent)';
    const left = h('div', { class: 'card big-ring', style: { '--accent': accent } });
    const right = h('div', { class: 'card' });
    top.append(h('div', { class: 'timer-wrap' }, left, right));

    if (t) {
      const isSession = t.mode === 'session' && t.step;
      rg = ring(0, { size: 260, stroke: 14, color: accent, label: '00:00', sub: isSession ? t.step.text : (t.topic || 'Tryb wolny') });
      left.append(h('div', { class: 'muted small', style: { textAlign: 'center', marginBottom: '.5rem' } },
        isSession ? `Sesja · ${t.day_title || ''}` : `Tryb wolny · ${t.topic || ''}`), rg,
        h('div', { class: 'muted small mono', id: 'tm-total', style: { textAlign: 'center', margin: '.6rem 0' } }, ''),
        h('div', { class: 'timer-controls' },
          h('button', { class: 'btn solid', style: { '--c': t.running ? 'var(--yellow)' : 'var(--green)' }, onClick: togglePause }, t.running ? '⏸ Pauza' : '▶ Wznów'),
          isSession ? h('button', { class: 'btn ghost', title: 'Odhacz bieżący krok i przejdź dalej', onClick: nextStep }, '⏭ Następny krok') : null,
          isSession && t.day_id ? h('a', { class: 'btn ghost', href: `#/lekcja?day=${encodeURIComponent(t.day_id)}`, title: 'Tylko lekcja i notatnik' }, '📖 Lekcja') : null,
          h('button', { class: 'btn danger', onClick: async () => { if (await ask('Zakończyć i zapisać czas?', { ok: 'Zakończ' })) stopTimer(); } }, '⏹ Stop')));
      if (isSession) {
        stepList = h('ul', { class: 'steps' }, t.steps.map((s, i) => h('li', {
          class: `step st-${s.type} ${i < t.step_index ? 'done' : ''} ${i === t.step_index ? 'current' : ''}`,
        }, h('span', {}, i < t.step_index ? '✓' : i === t.step_index ? '▶' : '·'), h('span', { class: 'step-text' }, s.text), h('span', { class: 'step-min' }, `${s.minutes} min`))));
        const lessonBox = h('div', { class: 'timer-lesson' });
        right.append(h('h3', {}, 'Kroki sesji'), stepList, lessonBox,
          h('p', { class: 'tiny muted' }, 'Po każdym kroku: dźwięk + powiadomienie, krok odhacza się sam i timer przechodzi dalej. Czas jest liczony na serwerze — możesz zamknąć przeglądarkę.'));
        dayPayload(t.day_id).then((d) => {
          if (!d) return;
          const st = d.day.steps.find((x) => x.id === t.step.id);
          if (st && (st.lesson || []).length) lessonBox.append(h('div', { class: 'now-label' }, `TERAZ: ${st.text.toUpperCase()}`), lessonSteps(st.lesson, { cls: 'now-steps' }));
          if (d.lesson && (d.lesson.resources || []).length) lessonBox.append(h('div', { class: 'now-label', style: { marginTop: '.8rem' } }, 'ŹRÓDŁA LEKCJI'), resourceLinks(d.lesson.resources));
        });
      } else {
        right.append(h('h3', {}, 'Stoper'), h('p', { class: 'muted' }, 'Liczę czas nauki na temat: ', h('b', {}, t.topic || '—')),
          h('p', { class: 'tiny muted' }, `Wpis zostanie przypisany do dnia: ${t.day_title || 'brak'}.`));
      }
      updateTick();
      return;
    }
    rg = null;
    // brak aktywnego timera: wybór trybu
    const seg = h('div', { class: 'seg' },
      h('button', { class: mode === 'session' ? 'on' : '', onClick: () => { mode = 'session'; drawTop(); } }, 'Sesja wg planu'),
      h('button', { class: mode === 'free' ? 'on' : '', onClick: () => { mode = 'free'; drawTop(); } }, 'Tryb wolny'));
    left.append(ring(0, { size: 260, stroke: 14, color: 'var(--dim)', label: '00:00', sub: 'gotowy' }));
    right.append(seg, h('div', { style: { height: '1rem' } }));
    if (mode === 'session') {
      const dl = dayDatalist('tm-days');
      const dayIn = h('input', { type: 'text', list: 'tm-days', placeholder: 'Dziś (pierwszy nieukończony dzień)' });
      right.append(h('p', { class: 'muted small' }, 'Timer poprowadzi Cię przez kroki dnia: odlicza każdy krok, gra dźwięk i sam przechodzi dalej.'),
        h('label', { class: 'field' }, 'Dzień planu', dayIn), dl, h('div', { style: { height: '.8rem' } }),
        h('button', { class: 'btn huge solid', onClick: async () => {
          const id = await labelToDayId(dayIn.value.trim());
          if (id === null) { toastError('Nie znalazłem takiego dnia — wybierz z listy.'); return; }
          startSession(id || null);
        } }, '▶ Zacznij sesję'));
    } else {
      const topics = [...new Set((state.meta && Object.keys(state.meta.topic_ideas || {})) || [])];
      const topicIn = h('input', { type: 'text', list: 'tm-topics', placeholder: 'np. Wireshark, książka, CTF…' });
      const dl = h('datalist', { id: 'tm-topics' }, topics.map((x) => h('option', { value: x })));
      right.append(h('p', { class: 'muted small' }, 'Stoper do dowolnej nauki. Wpis trafi do bieżącego dnia „Dziś”.'),
        h('label', { class: 'field' }, 'Temat', topicIn), dl, h('div', { style: { height: '.8rem' } }),
        h('button', { class: 'btn huge solid', style: { '--c': 'var(--purple)' }, onClick: () => startFree(topicIn.value.trim() || 'Nauka własna') }, '▶ Start stopera'));
    }
  }

  function updateTick() {
    const t = timerNow();
    const key = t ? `${t.id}:${t.step_index}:${t.running}` : 'none';
    if (key !== lastKey) { drawTop(); return; }
    if (!t || !rg) return;
    const isSession = t.mode === 'session' && t.step;
    if (isSession) {
      const total = t.step.minutes * 60;
      rg.setPct(total ? Math.min(1, t.stepElapsedNow / total) : 1);
      rg.setLabel(fmtClock(Math.max(0, t.stepRemainingNow)));
    } else {
      rg.setPct((t.elapsedNow % 3600) / 3600);
      rg.setLabel(fmtClock(t.elapsedNow));
    }
    const tot = document.getElementById('tm-total');
    if (tot) tot.textContent = `łącznie ${fmtClock(t.elapsedNow)}`;
  }

  async function drawEntries() {
    let entries;
    try { entries = (await GET('/api/time?limit=60')).entries; } catch (e) { toastError(e.message); return; }
    entriesBox.innerHTML = '';
    const dl = dayDatalist('te-days');
    const save = async (e, changes) => { try { await PUT(`/api/time/${e.id}`, changes); toast('Poprawiono wpis', { icon: '✏️', timeout: 1500 }); } catch (err) { toastError(err.message); } };
    const rows = await Promise.all(entries.map(async (e) => {
      const min = h('input', { type: 'number', min: 0, step: 1, value: Math.round(e.seconds / 60), onChange: () => save(e, { minutes: Number(min.value) }) });
      const start = h('input', { type: 'datetime-local', value: toLocalInput(e.start), onChange: () => save(e, { start: localInputToIso(start.value) }) });
      const topic = h('input', { type: 'text', class: 'inline', value: e.topic || '', onChange: () => save(e, { topic: topic.value }) });
      const day = h('input', { type: 'text', class: 'inline', list: 'te-days', value: await dayIdToLabel(e.day_id), onChange: async () => {
        const id = await labelToDayId(day.value.trim());
        if (id === null) { toastError('Wybierz dzień z listy'); return; }
        save(e, { day_id: id });
      } });
      return h('tr', {},
        h('td', {}, start), h('td', {}, min), h('td', {}, topic), h('td', { style: { minWidth: '220px' } }, day),
        h('td', { class: 'tiny muted' }, e.mode === 'session' ? 'sesja' : e.mode === 'free' ? 'wolny' : 'ręczny'),
        h('td', {}, h('button', { class: 'iconbtn del', title: 'Usuń wpis', onClick: async () => {
          if (!await ask('Usunąć ten wpis czasu?', { ok: 'Usuń', danger: true })) return;
          try { await DEL(`/api/time/${e.id}`); drawEntries(); } catch (err) { toastError(err.message); }
        } }, '🗑')));
    }));
    const mMin = h('input', { type: 'number', min: 1, value: 30 });
    const mStart = h('input', { type: 'datetime-local', value: toLocalInput() });
    const mTopic = h('input', { type: 'text', placeholder: 'Temat' });
    entriesBox.append(h('div', { class: 'row' }, h('h3', { style: { margin: 0 } }, 'Wpisy czasu'), h('span', { class: 'spacer' }),
      h('span', { class: 'tiny muted' }, 'Edytuj pola, by poprawić wpis (zapis automatyczny)')), dl,
      entries.length ? h('div', { class: 'table-scroll' }, h('table', { class: 'entries' },
        h('thead', {}, h('tr', {}, ['Start', 'Min', 'Temat', 'Dzień planu', 'Tryb', ''].map((x) => h('th', {}, x)))),
        h('tbody', {}, rows))) : h('div', { class: 'empty' }, 'Brak wpisów. Uruchom timer albo dodaj czas ręcznie.'),
      h('div', { class: 'row', style: { marginTop: '1rem' } },
        h('b', { class: 'small' }, 'Dodaj ręcznie:'), h('div', { style: { width: '210px' } }, mStart), mMin, h('span', { class: 'small muted' }, 'min'),
        h('div', { style: { flex: 1, minWidth: '140px' } }, mTopic),
        h('button', { class: 'btn small', onClick: async () => {
          try {
            await POST('/api/time', { minutes: Number(mMin.value), start: localInputToIso(mStart.value), topic: mTopic.value, day_id: state.summary.today_id });
            toast('Dodano wpis', { icon: '➕' }); drawEntries();
          } catch (e) { toastError(e.message); }
        } }, '＋ Dodaj')),
      h('div', { class: 'tiny muted', style: { marginTop: '.4rem' } }, `Wyświetlam ostatnie ${entries.length} wpisów. Daty: ${entries.length ? fmtDate(entries[entries.length - 1].start) + ' – ' + fmtDate(entries[0].start) : '—'}`));
  }

  const onTick = () => updateTick();
  const onRefresh = () => { drawTop(); drawEntries(); };
  window.addEventListener('cq:tick', onTick);
  window.addEventListener('cq:refresh', onRefresh);
  drawTop();
  await drawEntries();
  return () => { window.removeEventListener('cq:tick', onTick); window.removeEventListener('cq:refresh', onRefresh); };
}
