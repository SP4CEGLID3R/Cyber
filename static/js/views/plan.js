// Edytor planu: etapy → tygodnie → dni → kroki, przeciąganie, sprawdzian jako walka z bossem.
import { GET, POST, PUT, state } from '../api.js';
import { sound, toastError } from '../fx.js';
import { ask, askText, modal, openImport } from '../modals.js';
import { startSession } from '../timercore.js';
import { debounce, download, h, sortable, tone, uid } from '../util.js';

const WEEKDAYS = ['pon', 'wt', 'sr', 'czw', 'pt', 'sob', 'ndz'];
const BOSS_FACES = ['🔧', '👾', '🐉', '💀', '👹', '🤖', '🕴️'];
const hintCache = new Map();

async function hintsFor(type, topic) {
  const key = `${type}|${topic}`;
  if (!hintCache.has(key)) hintCache.set(key, GET(`/api/hints?day_type=${encodeURIComponent(type)}&topic=${encodeURIComponent(topic)}`).catch(() => ({})));
  return hintCache.get(key);
}

export async function render(root) {
  let plan, done;
  let selStage = 0;
  const openWeeks = new Set();
  const openDays = new Set();
  const meta = state.meta;
  const indicator = h('span', { class: 'save-ind' }, '');
  const body = h('div');

  async function load() {
    const r = await GET('/api/plan');
    plan = r.plan;
    done = { steps: new Set(r.done.steps), days: new Set(r.done.days), exam: new Set(r.done.exam), bosses: new Set(r.done.bosses) };
    const todayId = state.summary.today_id;
    plan.stages.forEach((s, si) => s.weeks.forEach((w) => w.days.forEach((d) => {
      if (d.id === todayId) { selStage = si; openWeeks.add(w.id); openDays.add(d.id); }
    })));
  }

  // ---------------------------------------------------------- zapis
  let saving = Promise.resolve();
  const doSave = async () => {
    indicator.textContent = 'zapisuję…'; indicator.className = 'save-ind';
    saving = PUT('/api/plan', { plan }).then(() => { indicator.textContent = 'zapisano ✓'; indicator.className = 'save-ind ok'; })
      .catch((e) => { indicator.textContent = 'błąd zapisu'; indicator.className = 'save-ind err'; toastError(e.message); });
    return saving;
  };
  const save = debounce(doSave, 700);
  const touch = () => { indicator.textContent = '…'; indicator.className = 'save-ind'; save(); };
  const flush = async () => { save.cancel(); await doSave(); };
  const structural = () => { touch(); drawStage(); };

  // ---------------------------------------------------------- pomocnicze
  const KEY_LABEL = { num: 'Numer', title: 'Tytuł', boss: 'Boss etapu', text: 'Treść', url: 'Adres materiału', what: 'Co konkretnie robię', minutes: 'Minuty', link: 'Link', note: 'Notatka' };
  const inp = (obj, key, attrs = {}) => {
    // każde pole ma nazwę dla czytnika ekranu (aria-label), nawet gdy wizualnie etykietą jest kontekst
    const el = h('input', { type: 'text', class: 'inline', value: obj[key] ?? '', 'aria-label': attrs.title || attrs.placeholder || KEY_LABEL[key] || key, ...attrs });
    el.addEventListener('input', () => { obj[key] = attrs.type === 'number' ? Math.max(0, parseInt(el.value || '0', 10)) : el.value; touch(); });
    return el;
  };
  const del = (title, fn) => h('button', { class: 'iconbtn del', title, onClick: fn }, '🗑');
  const handle = () => h('span', { class: 'handle', title: 'Przeciągnij, by zmienić kolejność' }, '⠿');
  const stagePct = (s) => {
    const ds = s.weeks.flatMap((w) => w.days);
    return ds.length ? ds.filter((d) => done.days.has(d.id)).length / ds.length : 0;
  };

  // ---------------------------------------------------------- rysowanie
  function draw() {
    body.innerHTML = '';
    const tabs = h('div', { class: 'stage-tabs' }, plan.stages.map((s, i) => h('div', { style: { display: 'flex' } },
      h('button', { class: `stage-tab ${i === selStage ? 'on' : ''}`, style: { '--c': tone(s.color) }, onClick: () => { selStage = i; draw(); } },
        h('span', { class: 'n' }, h('span', { class: 'handle' }, '⠿'), ` ETAP ${s.num}`), h('span', { class: 't' }, s.title),
        h('div', { class: 'pill-progress', style: { '--c': tone(s.color) } }, h('div', { style: { width: `${Math.round(stagePct(s) * 100)}%` } }))))));
    sortable(tabs, plan.stages, () => { selStage = 0; touch(); draw(); });
    tabs.append(h('button', { class: 'btn ghost small', onClick: () => {
      const num = Math.max(-1, ...plan.stages.map((s) => s.num ?? 0)) + 1;
      plan.stages.push({ id: uid('e'), num, title: 'Nowy etap', color: meta.stage_colors[num % meta.stage_colors.length] || '#00e5ff', boss: 'Nowy boss', materials: [], exam: [], weeks: [] });
      selStage = plan.stages.length - 1; touch(); draw();
    } }, '＋ Etap'));
    body.append(tabs, stageBox);
    drawStage();
  }

  const stageBox = h('div');
  function drawStage() {
    const scroll = window.scrollY;
    stageBox.innerHTML = '';
    const s = plan.stages[selStage];
    if (!s) { stageBox.append(h('div', { class: 'empty' }, 'Brak etapów. Dodaj pierwszy.')); return; }
    stageBox.style.setProperty('--accent', tone(s.color));
    const color = h('input', { type: 'color', value: s.color, title: 'Kolor neonu etapu', 'aria-label': 'Kolor neonu etapu', onInput: () => { s.color = color.value; stageBox.style.setProperty('--accent', tone(s.color)); touch(); } });
    stageBox.append(h('div', { class: 'card', style: { borderColor: tone(s.color) } },
      h('div', { class: 'row' }, color,
        h('span', { class: 'mono', style: { color: tone(s.color), fontWeight: 800 } }, 'ETAP'), h('div', { style: { width: '4.5em' } }, inp(s, 'num', { type: 'number', 'aria-label': 'Numer etapu' })),
        h('div', { style: { flex: 1, minWidth: '200px', fontWeight: 700, fontSize: '1.1rem' } }, inp(s, 'title', { 'aria-label': 'Tytuł etapu' })),
        h('span', { class: 'chip', style: { '--c': tone(s.color) } }, `${Math.round(stagePct(s) * 100)}% dni`),
        del('Usuń etap', async () => {
          if (!await ask(`Usunąć etap „${s.title}” razem z ${s.weeks.length} tygodniami?`, { ok: 'Usuń', danger: true })) return;
          plan.stages.splice(selStage, 1); selStage = Math.max(0, selStage - 1); touch(); draw();
        }))));
    stageBox.append(h('div', { class: 'grid cols-2', style: { margin: '1rem 0' } }, bossCard(s), materialsCard(s)));

    const list = h('div', { class: 'sortable' }, s.weeks.map((w) => weekEl(s, w)));
    sortable(list, s.weeks, structural);
    stageBox.append(h('div', { class: 'row', style: { margin: '1.2rem 0 .6rem' } }, h('h2', { style: { margin: 0, fontSize: '1.05rem' } }, `Tygodnie (${s.weeks.length})`),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn small ghost', onClick: () => { s.weeks.forEach((w) => openWeeks.add(w.id)); drawStage(); } }, 'Rozwiń wszystkie'),
      h('button', { class: 'btn small ghost', onClick: () => { openWeeks.clear(); drawStage(); } }, 'Zwiń')), list,
      h('button', { class: 'btn small', onClick: async () => {
        const num = Math.max(-1, ...plan.stages.flatMap((x) => x.weeks.map((w) => w.num ?? 0))) + 1;
        const topic = await askText('Temat nowego tygodnia:', s.weeks.length ? s.weeks[s.weeks.length - 1].title : 'Nowy temat');
        if (topic === null) return;
        try {
          const w = await GET(`/api/plan/template-week?num=${num}&topic=${encodeURIComponent(topic)}`);
          s.weeks.push(w); openWeeks.add(w.id); structural();
        } catch (e) { toastError(e.message); }
      } }, '＋ Tydzień (z szablonu rytmu)'),
      ' ',
      h('button', { class: 'btn small ghost', onClick: () => {
        const num = Math.max(-1, ...plan.stages.flatMap((x) => x.weeks.map((w) => w.num ?? 0))) + 1;
        const w = { id: uid('t'), num, title: 'Nowy tydzień', can_do: '', days: [] };
        s.weeks.push(w); openWeeks.add(w.id); structural();
      } }, '＋ Pusty tydzień'));
    window.scrollTo(0, scroll);
  }

  // ---------------------------------------------------------- boss
  function bossCard(s) {
    const total = s.exam.length;
    const hit = s.exam.filter((q) => done.exam.has(q.id)).length;
    const dead = total > 0 && hit === total;
    const face = h('span', { class: `boss-face ${dead ? 'dead' : ''}` }, dead ? '💀' : BOSS_FACES[(s.num ?? 0) % BOSS_FACES.length]);
    const hpFill = h('div', { style: { width: `${total ? ((total - hit) / total) * 100 : 100}%` } });
    const card = h('div', { class: 'boss', style: { '--c': tone(s.color) } },
      h('div', { class: 'boss-head' }, face, h('div', { style: { flex: 1 } },
        h('div', { class: 'tiny muted' }, 'SPRAWDZIAN ETAPU · WALKA Z BOSSEM'),
        h('div', { style: { fontWeight: 800, fontSize: '1.1rem' } }, inp(s, 'boss', { placeholder: 'Imię bossa' })),
        h('div', { class: 'hp' }, hpFill),
        h('div', { class: 'hp-label' }, dead ? 'POKONANY! 🏆' : `HP ${total - hit}/${total}`))));
    const list = h('div', { class: 'sortable' }, s.exam.map((q) => {
      const chk = h('input', { type: 'checkbox', class: 'chk', checked: done.exam.has(q.id), 'aria-label': 'Zadanie zaliczone', style: { '--c': 'var(--pink)' }, onChange: async () => {
        try {
          await flush();
          await POST(`/api/exam/${q.id}`, { done: chk.checked });
          chk.checked ? done.exam.add(q.id) : done.exam.delete(q.id);
          if (chk.checked) {
            sound('hit'); face.classList.remove('hit'); void face.offsetWidth; face.classList.add('hit');
            const dmg = h('div', { class: 'dmg', style: { left: '60px', top: '10px' } }, `-${Math.round(100 / total)} HP`);
            card.append(dmg); setTimeout(() => dmg.remove(), 1000);
          }
          setTimeout(drawStage, chk.checked ? 600 : 0);
        } catch (e) { toastError(e.message); chk.checked = !chk.checked; }
      } });
      return h('div', { class: 'exam-item' }, handle(), chk, h('div', { style: { flex: 1 } }, inp(q, 'text', { 'aria-label': 'Treść zadania egzaminacyjnego' })),
        del('Usuń punkt', () => { s.exam.splice(s.exam.indexOf(q), 1); structural(); }));
    }));
    sortable(list, s.exam, structural);
    card.append(list, h('button', { class: 'btn small ghost', style: { marginTop: '.5rem' }, onClick: () => { s.exam.push({ id: uid('q'), text: 'Nowy punkt sprawdzianu' }); structural(); } }, '＋ Punkt sprawdzianu'));
    return card;
  }

  // ---------------------------------------------------------- materiały
  function materialsList(arr) {
    const list = h('div', { class: 'sortable' }, arr.map((m) => h('div', { class: 'mat-row' }, handle(),
      inp(m, 'title', { placeholder: 'Nazwa' }), inp(m, 'url', { placeholder: 'https://…', type: 'url' }),
      h('button', { class: `iconbtn paid-toggle ${m.paid ? 'on' : ''}`, title: m.paid ? 'Płatne — kliknij, by oznaczyć jako darmowe' : 'Darmowe — kliknij, by oznaczyć jako płatne',
        onClick: (e) => { m.paid = !m.paid; e.currentTarget.classList.toggle('on', m.paid); e.currentTarget.title = m.paid ? 'Płatne' : 'Darmowe'; touch(); } }, '💰'),
      h('a', { href: m.url, target: '_blank', rel: 'noopener', class: 'iconbtn', title: 'Otwórz' }, '↗'),
      del('Usuń link', () => { arr.splice(arr.indexOf(m), 1); structural(); }))));
    sortable(list, arr, structural);
    return h('div', {}, list, h('button', { class: 'btn small ghost', onClick: () => { arr.push({ title: '', url: 'https://' }); structural(); } }, '＋ Link'));
  }
  function materialsCard(s) {
    return h('div', { class: 'card' }, h('h2', { class: 'card-h' }, '📚 Materiały etapu'), h('p', { class: 'tiny muted', style: { marginTop: 0 } }, 'Pokazywane przy każdym dniu tego etapu. 💰 = płatne (zasada: wszystko darmowe + 1 miesięczny abonament + voucher PNPT z oszczędności).'),
      materialsList(s.materials),
      h('details', { class: 'fold' }, h('summary', {}, '🌐 Materiały „zawsze” (wszystkie etapy)'), h('div', { class: 'fold-body' }, materialsList(plan.always_materials))));
  }

  // ---------------------------------------------------------- tydzień
  function weekEl(s, w) {
    const isOpen = openWeeks.has(w.id);
    const dd = w.days.filter((d) => done.days.has(d.id)).length;
    const isCurrent = w.days.some((d) => d.id === state.summary.today_id);
    const el = h('div', { class: `week ${isCurrent ? 'current' : ''}` },
      h('div', { class: 'week-head' }, handle(),
        h('button', { class: 'iconbtn', title: isOpen ? 'Zwiń' : 'Rozwiń', onClick: () => { isOpen ? openWeeks.delete(w.id) : openWeeks.add(w.id); drawStage(); } }, isOpen ? '▾' : '▸'),
        h('span', { class: 'wnum' }, 'T', inp(w, 'num', { type: 'number', title: 'Numer tygodnia' })),
        h('div', { style: { flex: 1, minWidth: '150px', fontWeight: 600 } }, inp(w, 'title', { 'aria-label': 'Tytuł tygodnia' })),
        isCurrent ? h('span', { class: 'chip', style: { '--c': 'var(--green)' } }, 'TERAZ') : null,
        h('span', { class: 'tiny muted mono' }, `${dd}/${w.days.length}`),
        h('div', { class: 'pill-progress', style: { '--c': tone(s.color) } }, h('div', { style: { width: `${w.days.length ? (dd / w.days.length) * 100 : 0}%` } })),
        del('Usuń tydzień', async () => { if (await ask(`Usunąć tydzień ${w.num} „${w.title}”?`, { ok: 'Usuń', danger: true })) { s.weeks.splice(s.weeks.indexOf(w), 1); structural(); } })));
    if (isOpen) {
      const canDo = h('textarea', { rows: 2, 'aria-label': 'Po tygodniu umiesz', placeholder: 'Co umiem po tym tygodniu? (własnymi słowami)', value: w.can_do || '' });
      canDo.addEventListener('input', () => { w.can_do = canDo.value; touch(); });
      const days = h('div', { class: 'sortable', style: { display: 'grid', gap: '.5rem' } }, w.days.map((d) => dayEl(w, d)));
      sortable(days, w.days, structural);
      el.append(h('div', { class: 'week-body' },
        h('label', { class: 'field' }, h('span', { style: { color: 'var(--green)' } }, '✔ Umiem po tygodniu'), canDo),
        days,
        h('div', { class: 'row' },
          h('select', { id: `nd-${w.id}`, 'aria-label': 'Typ nowego dnia' }, Object.entries(meta.day_types).map(([k, v]) => h('option', { value: k }, `${v.icon} ${v.label}`))),
          h('button', { class: 'btn small ghost', onClick: async () => {
            const type = document.getElementById(`nd-${w.id}`).value;
            const used = new Set(w.days.map((d) => d.weekday));
            const weekday = WEEKDAYS.find((x) => !used.has(x)) || '';
            try {
              const d = await GET(`/api/plan/template-day?weekday=${weekday}&type=${type}&topic=${encodeURIComponent(w.title)}`);
              w.days.push(d); openDays.add(d.id); structural();
            } catch (e) { toastError(e.message); }
          } }, '＋ Dzień'))));
    }
    return el;
  }

  // ---------------------------------------------------------- dzień
  function dayEl(w, d) {
    const isOpen = openDays.has(d.id);
    const mins = d.steps.reduce((a, x) => a + (x.minutes || 0), 0);
    const wd = h('select', { title: 'Dzień tygodnia', 'aria-label': 'Dzień tygodnia', onChange: () => { d.weekday = wd.value; touch(); } },
      h('option', { value: '' }, '—'), WEEKDAYS.map((x) => h('option', { value: x, selected: d.weekday === x }, meta.weekday_labels[x])));
    const ty = h('select', { title: 'Typ dnia', 'aria-label': 'Typ dnia', onChange: () => { d.type = ty.value; structural(); } },
      Object.entries(meta.day_types).map(([k, v]) => h('option', { value: k, selected: d.type === k }, `${v.icon} ${v.label}`)));
    const dchk = h('input', { type: 'checkbox', class: 'chk', checked: done.days.has(d.id), title: 'Dzień ukończony', 'aria-label': 'Dzień ukończony', style: { '--c': 'var(--green)' }, onChange: async () => {
      try { await flush(); await POST(`/api/days/${d.id}`, { done: dchk.checked }); dchk.checked ? done.days.add(d.id) : done.days.delete(d.id); drawStage(); } catch (e) { toastError(e.message); }
    } });
    const el = h('div', { class: `day dt-${d.type}` },
      h('div', { class: 'day-head' }, handle(),
        h('button', { class: 'iconbtn', onClick: () => { isOpen ? openDays.delete(d.id) : openDays.add(d.id); drawStage(); } }, isOpen ? '▾' : '▸'),
        wd, ty, h('div', { class: 'title-input' }, inp(d, 'title', { 'aria-label': 'Tytuł dnia' })),
        h('span', { class: 'tiny muted mono' }, `${d.steps.length} kr. · ${mins} min`),
        h('a', { class: 'btn small ghost', title: 'Otwórz lekcję w trybie skupienia (z notatnikiem)', href: `#/lekcja?day=${encodeURIComponent(d.id)}&from=plan` }, '📖 Otwórz'),
        h('button', { class: `btn small ghost ${d.lesson_md ? 'green' : ''}`, title: 'Edytuj treść lekcji', onClick: () => editLesson(d) }, d.lesson_md ? '✏️ Edytuj ✓' : '✏️ Edytuj'), dchk,
        del('Usuń dzień', async () => { if (await ask(`Usunąć dzień „${d.title}”?`, { ok: 'Usuń', danger: true })) { w.days.splice(w.days.indexOf(d), 1); structural(); } })));
    if (isOpen) {
      const steps = h('div', { class: 'sortable' }, d.steps.map((st) => stepEl(w, d, st)));
      sortable(steps, d.steps, structural);
      el.append(h('div', { class: 'day-body' }, steps,
        h('div', { class: 'row', style: { marginTop: '.4rem' } },
          h('button', { class: 'btn small ghost', onClick: () => { d.steps.push({ id: uid('k'), text: 'Nowy krok', minutes: 25, type: 'blok', link: '', note: '', what: '' }); structural(); } }, '＋ Krok'),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn small', onClick: async () => { await flush(); await startSession(d.id); location.hash = `#/lekcja?day=${encodeURIComponent(d.id)}`; } }, '▶ Sesja tego dnia'))));
    }
    return el;
  }

  async function editLesson(d) {
    await flush();
    let r;
    try { r = await GET(`/api/lesson/${encodeURIComponent(d.id)}`); } catch (e) { toastError(e.message); return; }
    const ta = h('textarea', { spellcheck: 'false', value: r.markdown, 'aria-label': 'Treść lekcji (Markdown)' });
    const preview = h('div', { class: 'lesson-preview' });
    const body = h('div', { class: 'grid lesson-editor' },
      h('div', { class: 'tiny muted' }, 'Format: „cel: …”, sekcje „### Rozgrzewka / ### Blok 1 / ### Krok 2 / ### Dziennik” (nazwa = początek nazwy kroku), „### Źródła” (- film: Tytuł | https://…), „### Zapamiętaj”, „### Zanotuj”.',
        r.custom ? ' Ta lekcja jest Twoją wersją.' : r.has_default ? ' To lekcja domyślna — po zapisaniu stanie się Twoją wersją.' : ''),
      ta, preview);
    const save = async (md) => {
      try {
        await PUT(`/api/lesson/${encodeURIComponent(d.id)}`, { markdown: md });
        if (md.trim()) d.lesson_md = md; else delete d.lesson_md;
        close(); drawStage();
      } catch (e) { toastError(e.message); }
    };
    const close = modal(`📖 Lekcja: ${d.title}`, body, { wide: true, actions: [
      r.custom && r.has_default ? h('button', { class: 'btn ghost danger', onClick: async () => { if (await ask('Przywrócić lekcję domyślną?')) save(''); } }, '↺ Przywróć domyślną') : null,
      h('button', { class: 'btn ghost', onClick: () => close() }, 'Anuluj'),
      h('button', { class: 'btn solid', onClick: () => save(ta.value) }, '💾 Zapisz lekcję')].filter(Boolean) });
  }

  function stepEl(w, d, st) {
    const chk = h('input', { type: 'checkbox', class: 'chk', checked: done.steps.has(st.id), 'aria-label': 'Krok zrobiony', onChange: async () => {
      try {
        await flush();
        await POST(`/api/steps/${st.id}`, { done: chk.checked });
        chk.checked ? done.steps.add(st.id) : done.steps.delete(st.id);
        if (chk.checked) sound('step');
        const all = d.steps.every((x) => done.steps.has(x.id));
        if (all) done.days.add(d.id); else done.days.delete(d.id);
      } catch (e) { toastError(e.message); chk.checked = !chk.checked; }
    } });
    const ty = h('select', { class: 'st-type', title: 'Typ kroku', 'aria-label': 'Typ kroku', onChange: () => { st.type = ty.value; structural(); } },
      meta.step_types.map((t) => h('option', { value: t, selected: st.type === t }, t)));
    const what = inp(st, 'what', { placeholder: 'Co konkretnie robię?' });
    if (st.type === 'blok') hintsFor(d.type, w.title).then((hs) => { if (hs.blok) what.placeholder = `Co konkretnie robię? ${hs.blok}`; });
    return h('div', { class: `step-row st-${st.type}` }, handle(), chk, ty,
      inp(st, 'text', { placeholder: 'Treść kroku', style: 'font-weight:600' }),
      h('span', { class: 'row', style: { gap: '.2rem', flexWrap: 'nowrap' } }, inp(st, 'minutes', { type: 'number', min: 0, title: 'Minuty' }), h('span', { class: 'tiny muted' }, 'min')),
      del('Usuń krok', () => { d.steps.splice(d.steps.indexOf(st), 1); structural(); }),
      h('div', { class: 'more' }, inp(st, 'link', { placeholder: '🔗 link (opcjonalnie)', type: 'url' }), inp(st, 'note', { placeholder: '📝 notatka (opcjonalnie)' }),
        st.type === 'blok' ? what : h('span')));
  }

  // ---------------------------------------------------------- start
  await load();
  root.append(h('a', { class: 'back-link', href: '#/kurs' }, '← Kurs'), h('h1', { class: 'view-title' }, 'Edycja planu', h('span', { class: 'sub' }, 'wszystko edytowalne · zapis automatyczny · ⠿ przeciągnij, by zmienić kolejność')),
  h('div', { class: 'toolbar' },
    h('button', { class: 'btn small ghost', onClick: () => openImport(async () => { await load(); draw(); }) }, '📥 Import'),
    h('button', { class: 'btn small ghost', onClick: async () => { await flush(); download('cyber-quest-plan.md', await (await fetch('/api/export/markdown')).text(), 'text/markdown'); } }, '⬇ Markdown'),
    h('button', { class: 'btn small ghost', onClick: async () => { await flush(); download('cyber-quest-plan.json', await (await fetch('/api/export/json')).text(), 'application/json'); } }, '⬇ JSON'),
    h('span', { class: 'spacer' }), indicator),
  body);
  draw();
  const onUnload = (e) => { if (indicator.textContent === '…' || indicator.textContent === 'zapisuję…') { save.flush(); e.preventDefault(); } };
  window.addEventListener('beforeunload', onUnload);
  return () => { window.removeEventListener('beforeunload', onUnload); if (indicator.textContent === '…') save.flush(); };
}

