// Wpisy czasu (dawniej na ekranie timera, teraz w „Postępie”): lista z ręczną korektą i dodawaniem.
import { DEL, GET, POST, PUT, state } from './api.js';
import { toast, toastError } from './fx.js';
import { ask } from './modals.js';
import { fmtDate, h, localInputToIso, toLocalInput } from './util.js';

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

export function timeEntriesCard() {
  const entriesBox = h('div', { class: 'card' });
  async function drawEntries() {
    daysCache = null;
    let entries;
    try { entries = (await GET('/api/time?limit=60')).entries; } catch (e) { toastError(e.message); return; }
    entriesBox.innerHTML = '';
    const dl = dayDatalist('te-days');
    const save = async (e, changes) => { try { await PUT(`/api/time/${e.id}`, changes); toast('Poprawiono wpis', { icon: '✏️', timeout: 1500 }); } catch (err) { toastError(err.message); } };
    const rows = await Promise.all(entries.map(async (e) => {
      const min = h('input', { type: 'number', min: 0, step: 1, 'aria-label': 'Minuty', value: Math.round(e.seconds / 60), onChange: () => save(e, { minutes: Number(min.value) }) });
      const start = h('input', { type: 'datetime-local', 'aria-label': 'Początek', value: toLocalInput(e.start), onChange: () => save(e, { start: localInputToIso(start.value) }) });
      const topic = h('input', { type: 'text', class: 'inline', 'aria-label': 'Temat', value: e.topic || '', onChange: () => save(e, { topic: topic.value }) });
      const day = h('input', { type: 'text', class: 'inline', list: 'te-days', 'aria-label': 'Dzień planu', value: await dayIdToLabel(e.day_id), onChange: async () => {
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
    const mMin = h('input', { type: 'number', min: 1, value: 30, 'aria-label': 'Minuty nowego wpisu' });
    const mStart = h('input', { type: 'datetime-local', value: toLocalInput(), 'aria-label': 'Początek nowego wpisu' });
    const mTopic = h('input', { type: 'text', placeholder: 'Temat', 'aria-label': 'Temat nowego wpisu' });
    entriesBox.append(h('div', { class: 'row' }, h('h2', { class: 'card-h', style: { margin: 0 } }, 'Wpisy czasu'), h('span', { class: 'spacer' }),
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

  drawEntries();
  return { el: entriesBox, refresh: drawEntries };
}
