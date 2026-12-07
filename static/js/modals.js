// Okna modalne: dziennik, quiz, commit, import, nowa notatka, pomoc.
import { GET, POST, state } from './api.js';
import { confetti, sound, toast, toastError } from './fx.js';
import { copyText, debounce, h, todayIso } from './util.js';

export function modal(title, body, { actions = [], wide = false, onClose } = {}) {
  const root = document.getElementById('modal-root');
  const prevFocus = document.activeElement;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey, true); onClose && onClose(); prevFocus && prevFocus.focus && prevFocus.focus(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    // fokus zostaje w oknie (Tab z ostatniego elementu wraca na pierwszy i odwrotnie)
    const f = [...back.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!back.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const back = h('div', { class: 'modal-back', onMousedown: (e) => { if (e.target === back) close(); } },
    h('div', { class: `modal ${wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'iconbtn', title: 'Zamknij (Esc)', 'aria-label': 'Zamknij', onClick: close }, '✕')),
      h('div', { class: 'modal-body' }, body),
      actions.length ? h('div', { class: 'modal-foot' }, actions) : null));
  root.append(back);
  document.addEventListener('keydown', onKey, true);
  setTimeout(() => { const f = back.querySelector('textarea, input, select, button.solid') || back.querySelector('.modal-head .iconbtn'); f && f.focus(); }, 30);
  return close;
}

/** Potwierdzenie w oknie aplikacji (zamiast window.confirm, które w niektórych miejscach jest zablokowane). */
export function ask(message, { ok = 'Tak', cancel = 'Anuluj', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; resolve(v); close(); };
    const close = modal('Potwierdź', h('p', { style: { margin: 0 } }, message), {
      actions: [h('button', { class: 'btn ghost', onClick: () => finish(false) }, cancel),
        h('button', { class: `btn solid ${danger ? 'danger' : ''}`, onClick: () => finish(true) }, ok)],
      onClose: () => { if (!done) { done = true; resolve(false); } },
    });
  });
}

/** Pytanie o tekst (zamiast window.prompt). Zwraca tekst albo null. */
export function askText(message, value = '') {
  return new Promise((resolve) => {
    let done = false;
    const inp = h('input', { type: 'text', value });
    const finish = (v) => { if (done) return; done = true; resolve(v); close(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(inp.value); } });
    const close = modal(message, h('label', { class: 'field' }, inp), {
      actions: [h('button', { class: 'btn ghost', onClick: () => finish(null) }, 'Anuluj'),
        h('button', { class: 'btn solid', onClick: () => finish(inp.value) }, 'OK')],
      onClose: () => { if (!done) { done = true; resolve(null); } },
    });
  });
}

// ------------------------------------------------------------ dziennik
export function openJournal(dayId = '', dayTitle = '') {
  const key = `cq-journal-draft-${todayIso()}`;
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) { draft = {}; }
  const fields = [
    ['did', 'Co robiłem?', 'Np. Bandit 4–7, pokój THM o uprawnieniach'],
    ['learned', 'Czego się nauczyłem (własnymi słowami)?', 'Wyjaśnij tak, jakbyś tłumaczył znajomemu'],
    ['hard', 'Co było trudne?', 'Gdzie utknąłem i dlaczego'],
    ['next', 'Następny krok', 'To pokaże się jutro w banerze na ekranie „Dziś”'],
  ];
  const inputs = {};
  const saveDraft = debounce(() => { try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value])))); } catch (_) { /* ignore */ } }, 300);
  const body = h('div', { class: 'grid' },
    dayTitle ? h('div', { class: 'muted small' }, `Dzień planu: ${dayTitle}`) : null,
    fields.map(([k, label, ph]) => {
      inputs[k] = h('textarea', { rows: k === 'next' ? 2 : 3, placeholder: ph, onInput: saveDraft }, draft[k] || '');
      return h('label', { class: 'field' }, label, inputs[k]);
    }),
    h('div', { class: 'tiny muted' }, 'Zapis trafi do vaulta: 00-Dziennik/RRRR-MM-DD.md (szkic zapisuje się sam).'));
  const saveBtn = h('button', { class: 'btn solid green', onClick: async () => {
    saveBtn.disabled = true;
    try {
      const payload = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value]));
      const r = await POST('/api/journal', { ...payload, day_id: dayId });
      try { localStorage.removeItem(key); } catch (_) { /* ignore */ }
      close();
      toast(h('div', {}, h('b', {}, 'Dziennik zapisany'), h('div', { class: 'small mono' }, r.path)), { icon: '📓', color: 'var(--yellow)' });
      window.dispatchEvent(new CustomEvent('cq:refresh'));
    } catch (e) { toastError(e.message); saveBtn.disabled = false; }
  } }, '📓 Zapisz wpis');
  const close = modal('Dziennik po sesji', body, { actions: [h('button', { class: 'btn ghost', onClick: () => close() }, 'Później'), saveBtn] });
}

// ------------------------------------------------------------ quiz
export async function runQuiz() {
  try {
    const q = await GET('/api/quiz');
    const ok = await copyText(q.prompt);
    if (ok) toast(h('div', {}, h('b', {}, 'Prompt skopiowany!'), h('div', { class: 'small' }, `${q.notes} notatek z tygodnia „${q.week}”. Wklej go do czatu z AI.`)), { icon: '🧠', color: 'var(--yellow)' });
    const ta = h('textarea', { rows: 14, readonly: true, class: 'mono small' }, q.prompt);
    const close = modal('Quiz z notatek tygodnia', h('div', { class: 'grid' },
      h('div', { class: 'muted small' }, ok ? 'Skopiowano do schowka. Wklej do ChatGPT / Claude i odpowiadaj na pytania po kolei.' : 'Nie udało się skopiować automatycznie — zaznacz i skopiuj ręcznie.'),
      ta), { wide: true, actions: [
      h('button', { class: 'btn ghost', onClick: async () => { (await copyText(q.prompt)) && toast('Skopiowano ponownie', { icon: '📋' }); } }, '📋 Kopiuj ponownie'),
      h('button', { class: 'btn solid', onClick: () => close() }, 'OK')] });
  } catch (e) { toastError(e.message); }
}

// ------------------------------------------------------------ commit
export async function openCommit() {
  let st;
  try { st = await GET('/api/git/status'); } catch (e) { toastError(e.message); return; }
  const body = h('div', { class: 'grid' });
  const actions = [];
  let close;
  body.append(h('div', { class: 'small muted' }, 'Vault: ', h('span', { class: 'mono' }, st.root)));
  if (!st.available) {
    body.append(h('div', { class: 'empty' }, 'Nie znaleziono programu git. Zainstaluj go: ', h('code', {}, 'sudo pacman -S git')));
  } else if (!st.is_repo) {
    body.append(h('div', { class: 'empty' }, 'Ten folder nie jest jeszcze repozytorium Git.'));
    actions.push(h('button', { class: 'btn solid', onClick: async () => {
      try { await POST('/api/git/init'); close(); toast('Utworzono repozytorium w vaulcie', { icon: '📦' }); openCommit(); } catch (e) { toastError(e.message); }
    } }, 'git init'));
  } else {
    if (st.last_commit) body.append(h('div', { class: 'small muted' }, 'Ostatni commit: ', h('span', { class: 'mono' }, st.last_commit)));
    if (!st.changes.length) {
      body.append(h('div', { class: 'empty' }, '✨ Brak zmian — wszystko zapisane w Git.'));
    } else {
      body.append(h('div', {}, h('b', {}, `Zmiany (${st.changes.length}):`)),
        h('div', { class: 'table-scroll', style: { maxHeight: '260px', overflow: 'auto' } },
          h('table', { class: 'entries' }, h('tbody', {}, st.changes.map((c) => h('tr', {},
            h('td', { style: { width: '110px' } }, h('span', { class: 'chip', style: { '--c': c.code === '??' ? 'var(--green)' : c.code.includes('D') ? 'var(--pink)' : 'var(--yellow)' } }, c.status)),
            h('td', { class: 'mono small' }, c.path)))))));
      if (st.diffstat) body.append(h('pre', { class: 'small mono', style: { maxHeight: '140px', overflow: 'auto', background: '#05070a', padding: '.6rem', borderRadius: '8px' } }, st.diffstat));
      const msg = h('input', { type: 'text', value: `Notatki ${todayIso()}` });
      body.append(h('label', { class: 'field' }, 'Opis commita', msg));
      const btn = h('button', { class: 'btn solid green', onClick: async () => {
        btn.disabled = true;
        try {
          await POST('/api/git/commit', { message: msg.value });
          close(); sound('badge'); toast(h('div', {}, h('b', {}, 'Commit zrobiony'), h('div', { class: 'small mono' }, msg.value)), { icon: '📦', color: 'var(--green)' });
        } catch (e) { toastError(e.message); btn.disabled = false; }
      } }, '📦 Commit');
      msg.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
      actions.push(btn);
    }
  }
  close = modal('Commit notatek (git add -A + commit)', body, { actions: [h('button', { class: 'btn ghost', onClick: () => close() }, 'Zamknij'), ...actions] });
}

// ------------------------------------------------------------ import
export function openImport(onDone) {
  let kind = 'markdown';
  const ta = h('textarea', { rows: 14, class: 'mono small', placeholder: '## Tydzień 5\n### Pon\n- [ ] Rozgrzewka (5 min)\n- [ ] Pokój THM Nmap (25 min) [https://tryhackme.com/room/furthernmap]\n  notatka: opcjonalny opis\n### Wt\n- [ ] …' });
  const file = h('input', { type: 'file', accept: '.md,.markdown,.txt,.json', onChange: async () => {
    const f = file.files[0]; if (!f) return;
    ta.value = await f.text();
    if (f.name.endsWith('.json')) setKind('json');
    preview();
  } });
  const info = h('div', { class: 'small' });
  const seg = h('div', { class: 'seg' },
    h('button', { class: 'on', dataset: { k: 'markdown' }, onClick: () => setKind('markdown') }, 'Markdown'),
    h('button', { dataset: { k: 'json' }, onClick: () => setKind('json') }, 'JSON'));
  function setKind(k) { kind = k; [...seg.children].forEach((b) => b.classList.toggle('on', b.dataset.k === k)); preview(); }
  const send = (apply) => kind === 'markdown'
    ? POST('/api/import/markdown', { text: ta.value, apply })
    : POST('/api/import/json', { data: ta.value, apply });
  const applyBtn = h('button', { class: 'btn solid', disabled: true, onClick: async () => {
    if (lastKind === 'plan' && !await ask('To zastąpi CAŁY plan. Kontynuować? (kopia zapasowa powstaje przy każdym starcie)')) return;
    try { const r = await send(true); close(); toast(`Zaimportowano: ${describe(r)}`, { icon: '📥', color: 'var(--green)' }); onDone && onDone(); } catch (e) { toastError(e.message); }
  } }, '📥 Importuj');
  let lastKind = null;
  function describe(r) {
    if (r.kind === 'plan') return `cały plan (${r.result[0].stages} etapów, ${r.result[0].weeks} tygodni)`;
    return r.result.map((s) => `Tydzień ${s.num}${s.created ? ' (nowy)' : ''}: ${s.days} dni, ${s.steps} kroków`).join('; ');
  }
  const preview = debounce(async () => {
    if (!ta.value.trim()) { info.textContent = ''; applyBtn.disabled = true; return; }
    try {
      const r = await send(false);
      lastKind = r.kind;
      info.innerHTML = '';
      info.append(h('span', { style: { color: 'var(--green)' } }, '✓ '), describe(r), r.kind === 'plan' ? h('div', { style: { color: 'var(--yellow)' } }, 'Uwaga: import zastąpi cały plan.') : h('div', { class: 'muted' }, 'Dni z importu zastąpią kroki tych samych dni tygodnia.'));
      applyBtn.disabled = false;
    } catch (e) { info.innerHTML = ''; info.append(h('span', { style: { color: 'var(--pink)' } }, '✗ ' + e.message)); applyBtn.disabled = true; }
  }, 400);
  ta.addEventListener('input', preview);
  const body = h('div', { class: 'grid' },
    h('div', { class: 'row' }, seg, h('span', { class: 'spacer' }), file),
    h('div', { class: 'tiny muted' }, 'Format: nagłówek „## Tydzień N”, pod nim „### Pon”, „### Wt”…, kroki „- [ ] tekst (25 min) [link]”. Opcjonalnie typ kroku {blok}/{zadanie}/… i wcięta linia „notatka: …”. JSON: tydzień {"num":5,"days":[{"weekday":"pon","steps":[…]}]} albo cały plan.'),
    ta, info);
  const close = modal('Import planu', body, { wide: true, actions: [h('button', { class: 'btn ghost', onClick: () => close() }, 'Anuluj'), applyBtn] });
}

// ------------------------------------------------------------ nowa notatka
export async function openNewNote({ onCreated, folder = null, planDay = null } = {}) {
  const meta = state.meta || {};
  const templates = meta.templates || { pusta: 'Pusta notatka' };
  const title = h('input', { type: 'text', placeholder: 'Tytuł notatki, np. „TCP handshake”' });
  const tpl = h('select', {}, Object.entries(templates).map(([k, v]) => h('option', { value: k }, v)));
  const todayId = state.summary && state.summary.today_id;
  const link = h('input', { type: 'checkbox', class: 'chk', checked: true });
  const folderIn = h('input', { type: 'text', placeholder: 'domyślny dla szablonu', value: folder || '' });
  const create = async () => {
    try {
      const r = await POST('/api/notes/new', { title: title.value, template: tpl.value, folder: folderIn.value.trim() || null,
        plan_day: planDay || (link.checked && todayId) || '' });
      close();
      toast(h('div', {}, h('b', {}, 'Nowa notatka'), h('div', { class: 'small mono' }, r.path)), { icon: '🗒️' });
      if (onCreated) onCreated(r.path); else location.hash = `#/notatki?p=${encodeURIComponent(r.path)}`;
    } catch (e) { toastError(e.message); }
  };
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
  const body = h('div', { class: 'grid' },
    h('label', { class: 'field' }, 'Tytuł', title),
    h('div', { class: 'grid cols-2' }, h('label', { class: 'field' }, 'Szablon', tpl), h('label', { class: 'field' }, 'Folder', folderIn)),
    todayId || planDay ? h('label', { class: 'row small' }, link, planDay ? 'Powiąż z wybranym dniem planu' : 'Powiąż z dniem „Dziś”') : null);
  const close = modal('Nowa notatka', body, { actions: [h('button', { class: 'btn ghost', onClick: () => close() }, 'Anuluj'), h('button', { class: 'btn solid', onClick: create }, '＋ Utwórz')] });
}

// ------------------------------------------------------------ pomoc
export function openHelp() {
  const rows = [['spacja', 'start / pauza timera (bez aktywnego timera: start sesji lekcji z „Dziś”)'], ['d', 'Dziś'], ['k', 'Kurs (etapy, tygodnie, lekcje)'],
    ['r', 'Powtórki (w sesji: 1–4 ocena, spacja odsłania)'], ['n', 'Notatki: nowa notatka (w lekcji: przejdź do notatnika)'], ['p', 'Postęp (statystyki, odznaki, portfolio, czas)'],
    ['l', 'lekcja dnia (tryb skupienia, Esc = wyjście)'], ['g', 'słowniczek i ściąga tygodnia (wyszukiwarka)'], ['j', 'dziennik po sesji'],
    ['q', 'skopiuj prompt quizu do AI (z notatek tygodnia)'], ['?', 'ta pomoc'], ['Esc', 'zamknij okno'], ['Ctrl+S', 'w edytorze: zapisz od razu (i tak zapisuje się sam)']];
  const close = modal('Skróty klawiszowe', h('table', { class: 'entries' }, h('tbody', {}, rows.map(([k, d]) => h('tr', {}, h('td', { style: { width: '110px' } }, h('kbd', {}, k)), h('td', {}, d))))),
    { actions: [h('button', { class: 'btn solid', onClick: () => close() }, 'OK')] });
}

export function celebrate() { confetti(); sound('day'); }
