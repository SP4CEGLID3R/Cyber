// Karta pytania: jedno pytanie na ekran, wspólna dla sesji utrwalania i pytań sprawdzających w lekcji.
// Rodzaje: closed (wybór, od razu wyjaśnienie), open (pokaż odpowiedź + samoocena), cmd (wpisz komendę),
// note (punkt „Zanotuj” — odpowiedź trafia do notatki lekcji), recall (powtórka tygodnia: Twoja notatka),
// task (zadanie z labu: wpisz to, co znalazłeś — port, plik, ścieżkę; od razu sprawdzane, z podpowiedzią o formacie).
import { POST, state } from './api.js';
import { celebrateRewards } from './fx.js';
import { codeBlock, renderInline, renderMarkdown } from './md.js';
import { cmdBox } from './ref.js';
import { h, isTyping, progressBar } from './util.js';

export const KIND_LABEL = { closed: 'Pytanie zamknięte', open: 'Pytanie otwarte', cmd: 'Komenda', note: 'Zanotuj', recall: 'Z pamięci', task: 'Zadanie z labu' };
const GRADES = [
  ['wrong', '✗', 'Nie wiedziałem'],
  ['partial', '~', 'Częściowo'],
  ['ok', '✓', 'Wiedziałem'],
];

/** Link do fragmentu lekcji, którego dotyczy pytanie. */
export function lessonLink(q) {
  if (!q.step_id) return null;
  return `#/lekcja?day=${encodeURIComponent(q.day_id)}&step=${encodeURIComponent(q.step_id)}&view=seg`;
}

const PROMPT = /^\s*(?:\$|#|PS(?: [^>]*)?>|>>>|C:\\[^>]*>)\s+/;
const WIN_CMDS = new Set(['manage-bde', 'powercfg', 'msinfo32', 'ipconfig', 'netstat', 'certutil', 'dir', 'whoami', 'net', 'sc',
  'tasklist', 'systeminfo', 'nslookup', 'ping', 'tracert', 'reg', 'wmic', 'bcdedit', 'diskpart']);
export function normCmd(s) {
  return String(s || '').trim().replace(/^`+|`+$/g, '').trim().replace(PROMPT, '')
    .replace(/[“”„]/g, '"').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
}
const caseFree = (cmd) => { const f = cmd.split(' ')[0].toLowerCase(); return /^[a-z]+-[a-z]+$/.test(f) || WIN_CMDS.has(f); };
/** To samo sprawdzenie co na serwerze (questions.check_cmd): prompt pomijany, Windows bez rozróżniania liter. */
/** Zadanie z labu (jak questions.check_task): bez cudzysłowów, „./” i wielkości liter. */
export function normTask(s) {
  return String(s || '').trim().replace(/^[`'"„”“ ]+|[`'"„”“ ]+$/g, '').trim().replace(/^\.\//, '').replace(/\s+/g, ' ').toLowerCase();
}
export function checkTask(q, given) {
  const g = normTask(given);
  return !!g && [q.answer, ...(q.accept || [])].some((t) => g === normTask(t));
}
export function checkCmd(q, given) {
  const g = normCmd(given);
  if (!g) return false;
  return [q.answer, ...(q.accept || [])].some((t0) => {
    const t = normCmd(t0);
    return g === t || (g.toLowerCase() === t.toLowerCase() && caseFree(t));
  });
}

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Tworzy kartę pytania.
 * opts: ctx ('lekcja' | 'utrwalenie' | 'tydzien'), onDone({grade, xp}) — po odpowiedzi,
 *       onNext() — „Dalej”, eyebrow (tekst nad pytaniem), showLink (link do fragmentu lekcji).
 * Zwraca { el, key(e) → bool (obsłużył klawisz), answered() }.
 */
export function questionCard(q, { ctx = 'utrwalenie', onDone = () => {}, onNext = () => {}, eyebrow = '', showLink = true,
  beforeSend = null } = {}) {
  let done = false;
  let busy = false;
  const el = h('section', { class: `qcard qk-${q.kind}`, 'data-space-owner': '' });
  const head = h('div', { class: 'fx-eyebrow' }, KIND_LABEL[q.kind] || 'Pytanie', eyebrow ? ` · ${eyebrow}` : '');
  const title = h('h2', { class: 'q-text' }, renderInline(q.text));
  el.append(head, title);
  if (q.code) el.append(codeBlock(q.code, { kind: 'out', label: 'fragment' }));
  const body = h('div', { class: 'q-body' });
  const fb = h('div', { class: 'q-fb', 'aria-live': 'polite' });
  const actions = h('div', { class: 'q-actions' });
  el.append(body, fb, actions);
  const link = () => {
    const u = showLink && lessonLink(q);
    return u ? h('a', { class: 'q-link', href: u }, '↩ Wróć do fragmentu lekcji') : null;
  };

  async function send(grade, text = '', origin = null, extra = {}) {
    busy = true;
    try {
      if (beforeSend) await beforeSend();
      const r = await POST('/api/answers', { day_id: q.day_id, qid: q.id, grade, text, ctx, ...extra });
      return r;
    } finally { busy = false; }
  }
  function finish(grade, r) {
    done = true;
    el.removeAttribute('data-space-owner');
    onDone({ grade, xp: r ? r.xp : 0, note_path: r ? r.note_path : null, own_words: r ? r.own_words : true });
  }
  function nextButton(label = 'Dalej →') {
    const b = h('button', { class: 'btn solid q-next', onClick: () => onNext() }, label);
    actions.replaceChildren(h('span', { class: 'spacer' }), b);
    setTimeout(() => b.focus({ preventScroll: true }), 0);
    return b;
  }
  function feedback(kind, titleTxt, ...rest) {
    fb.replaceChildren(h('div', { class: `q-verdict ${kind}` }, h('b', {}, titleTxt), ...rest.filter(Boolean)));
  }
  function gradeRow(text, ta) {
    const row = h('div', { class: 'q-grades', role: 'group', 'aria-label': 'Jak Ci poszło?' });
    GRADES.forEach(([g, icon, label], i) => {
      row.append(h('button', { class: `btn q-grade g-${g}`, 'data-grade': g, onClick: async (e) => {
        if (busy || done) return;
        const origin = e.currentTarget;
        try {
          const r = await send(g, (ta && ta.value) || text || '', origin, q.kind === 'recall' ? { recall: true } : {});
          row.querySelectorAll('button').forEach((b) => { b.disabled = true; b.classList.toggle('picked', b === origin); });
          finish(g, r);
          onNext();
        } catch (err) { fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
      } }, h('kbd', {}, String(i + 1)), ` ${icon} ${label}`));
    });
    actions.replaceChildren(h('span', { class: 'q-ask' }, 'Jak Ci poszło?'), row);
    setTimeout(() => row.lastChild.focus({ preventScroll: true }), 0);
  }

  // ---------- zamknięte ----------
  if (q.kind === 'closed') {
    const order = shuffled(q.options.length);
    const list = h('div', { class: 'q-opts', role: 'group', 'aria-label': 'Odpowiedzi' });
    const pick = async (oi, btn) => {
      if (done || busy) return;
      const ok = q.correct.includes(oi);
      list.querySelectorAll('button').forEach((b) => {
        const i = Number(b.dataset.i);
        b.disabled = true;
        if (q.correct.includes(i)) { b.classList.add('ok'); b.append(h('span', { class: 'q-mark' }, ' ✓ poprawna')); }
        else if (b === btn) { b.classList.add('bad'); b.append(h('span', { class: 'q-mark' }, ' ✗ Twój wybór')); }
      });
      feedback(ok ? 'ok' : 'bad', ok ? '✓ Dobrze.' : '✗ Nie tym razem.',
        q.explain ? h('p', {}, renderInline(q.explain)) : null, link());
      let r = null;
      try { r = await send(ok ? 'ok' : 'wrong', '', btn); } catch (err) { fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
      finish(ok ? 'ok' : 'wrong', r);
      nextButton();
    };
    order.forEach((oi, k) => {
      const b = h('button', { class: 'q-opt', 'data-i': oi, onClick: (e) => pick(oi, e.currentTarget) },
        h('kbd', {}, String(k + 1)), h('span', {}, renderInline(q.options[oi])));
      list.append(b);
    });
    body.append(list);
    actions.append(h('span', { class: 'q-ask' }, 'Wybierz odpowiedź (klawisze 1–', String(order.length), ').'));
    return {
      el,
      answered: () => done,
      key(e) {
        if (isTyping(e)) return false;
        const n = Number(e.key);
        if (!done && n >= 1 && n <= order.length) { list.children[n - 1].click(); return true; }
        if (done && (e.key === 'Enter' || e.key === 'ArrowRight')) { onNext(); return true; }
        return false;
      },
    };
  }

  // ---------- komenda ----------
  if (q.kind === 'cmd') {
    const input = h('input', { class: 'q-cmd mono', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off',
      placeholder: 'wpisz komendę…', 'aria-label': 'Twoja komenda' });
    const check = async () => {
      if (done || busy || !input.value.trim()) { input.focus(); return; }
      const ok = checkCmd(q, input.value);
      input.readOnly = true;
      input.classList.add(ok ? 'ok' : 'bad');
      let r = null;
      try { r = await send(ok ? 'ok' : 'wrong', input.value, input); } catch (err) { fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
      if (ok) {
        feedback('ok', '✓ Dobrze.', q.explain ? h('p', {}, renderInline(q.explain)) : null, cmdBox([q.answer], { title: 'Co znaczą części komendy' }), link());
        finish('ok', r);
        nextButton();
      } else {
        const mine = h('button', { class: 'btn text small', onClick: async (e) => {
          e.currentTarget.disabled = true;
          try { await send('ok', input.value, e.currentTarget); } catch (_) { /* ignore */ }
          feedback('ok', '✓ Zaliczone jako poprawne.', q.explain ? h('p', {}, renderInline(q.explain)) : null, link());
        } }, 'Moja też jest poprawna');
        const ex = cmdBox([q.answer], { title: 'Wzorcowa komenda' });
        feedback('bad', '✗ Nie tym razem.', ex || codeBlock(q.answer, { kind: 'cmd' }),
          (q.accept || []).length ? h('p', { class: 'small muted' }, `Też dobre: ${q.accept.join(' · ')}`) : null,
          q.explain ? h('p', {}, renderInline(q.explain)) : null, link(), mine);
        finish('wrong', r);
        nextButton();
      }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (done) onNext(); else check(); } });
    body.append(h('div', { class: 'q-cmdrow' }, h('span', { class: 'q-prompt mono', 'aria-hidden': 'true' }, '$'), input));
    actions.append(h('span', { class: 'spacer' }), h('button', { class: 'btn solid', onClick: check }, 'Sprawdź ', h('kbd', {}, 'Enter')));
    setTimeout(() => input.focus({ preventScroll: true }), 0);
    return {
      el,
      answered: () => done,
      key(e) {
        if (done && !isTyping(e) && (e.key === 'Enter' || e.key === 'ArrowRight')) { onNext(); return true; }
        return false;
      },
    };
  }

  // ---------- zadanie z labu: wpisz to, co znalazłeś ----------
  if (q.kind === 'task') {
    let tries = 0;
    const input = h('input', { class: 'q-cmd q-task mono', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off',
      placeholder: ((q.format || '').match(/np\.\s*([^)]+)/) || [])[1] ? `np. ${q.format.match(/np\.\s*([^)]+)/)[1].trim()}`.slice(0, 60) : 'Twoja odpowiedź', 'aria-label': 'Twoja odpowiedź',
      'aria-describedby': `fmt-${q.id}` });
    const fmt = h('p', { class: 'q-hint', id: `fmt-${q.id}` }, 'Format: ', q.format ? renderInline(q.format) : 'krótka odpowiedź (bez zdań)');
    const giveUp = h('button', { class: 'btn text small', hidden: true, onClick: async () => {
      if (done || busy) return;
      let r = null;
      try { r = await send('wrong', input.value, giveUp); } catch (err) { fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
      input.readOnly = true;
      feedback('bad', 'Odpowiedź:', h('p', {}, h('code', {}, q.answer)), q.explain ? h('p', {}, renderInline(q.explain)) : null, link());
      finish('wrong', r);
      nextButton();
    } }, 'Pokaż odpowiedź');
    const check = async () => {
      if (done || busy) return;
      if (!input.value.trim()) { input.focus(); return; }
      if (!checkTask(q, input.value)) {
        tries += 1;
        input.classList.remove('bad'); void input.offsetWidth; input.classList.add('bad');
        feedback('bad', `✗ Nie zgadza się${tries > 1 ? ` (próba ${tries})` : ''}.`,
          h('p', {}, 'Sprawdź jeszcze raz w labie. ', q.format ? ['Oczekiwany format: ', renderInline(q.format), '.'] : 'Wpisz samą wartość, bez zdania.'));
        giveUp.hidden = false;
        input.select();
        return;
      }
      const grade = tries ? 'partial' : 'ok';
      input.readOnly = true;
      input.classList.remove('bad'); input.classList.add('ok');
      let r = null;
      try { r = await send(grade, input.value, input); } catch (err) { fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
      feedback('ok', '✓ Zgadza się.', q.explain ? h('p', {}, renderInline(q.explain)) : null, link());
      giveUp.remove();
      finish(grade, r);
      nextButton();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (done) onNext(); else check(); } });
    body.append(h('div', { class: 'q-cmdrow' }, h('span', { class: 'q-prompt mono', 'aria-hidden': 'true' }, '›'), input), fmt);
    actions.append(giveUp, h('span', { class: 'spacer' }), h('button', { class: 'btn solid', onClick: check }, 'Sprawdź ', h('kbd', {}, 'Enter')));
    el.removeAttribute('data-space-owner');
    return {
      el,
      answered: () => done,
      key(e) {
        if (done && !isTyping(e) && (e.key === 'Enter' || e.key === 'ArrowRight')) { onNext(); return true; }
        return false;
      },
    };
  }

  // ---------- zanotuj: odpowiedź do notatki ----------
  if (q.kind === 'note') {
    const ta = h('textarea', { class: 'q-ta', rows: 5, 'aria-label': 'Twoja odpowiedź (zapisze się w notatce)',
      placeholder: 'Odpowiedz własnymi słowami. Zapisze się w notatce z tej lekcji.' });
    ta.value = q.prev || '';
    const save = async (e) => {
      if (done || busy) return;
      if (!ta.value.trim()) { ta.focus(); fb.replaceChildren(h('p', { class: 'q-hint' }, 'Napisz choć jedno zdanie albo pomiń to pytanie.')); return; }
      const origin = e && e.currentTarget ? e.currentTarget : saveBtn;
      try {
        const r = await send('note', ta.value, origin);
        ta.readOnly = true;
        finish('note', r);
        if (r.own_words) { onNext(); return; }
        feedback('warn', '✓ Zapisane w notatce.', h('p', {}, 'Ten tekst jest prawie taki sam jak w lekcji. Napisz go własnymi słowami — wtedy lepiej zapamiętasz i dostaniesz XP.'));
        nextButton();
      } catch (err) { fb.replaceChildren(h('p', { class: 'q-err' }, `⚠ ${err.message}`)); }
    };
    const saveBtn = h('button', { class: 'btn solid', onClick: save }, 'Zapisz w notatce →');
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } });
    body.append(ta, h('p', { class: 'q-hint' }, q.prev ? 'Masz już odpowiedź w notatce — możesz ją poprawić.' : 'Ctrl+Enter zapisuje.'));
    actions.append(h('button', { class: 'btn text', onClick: () => { done = true; onDone({ grade: 'skip', xp: 0 }); onNext(); } }, 'Pomiń'),
      h('span', { class: 'spacer' }), saveBtn);
    setTimeout(() => ta.focus({ preventScroll: true }), 0);
    el.removeAttribute('data-space-owner');
    return { el, answered: () => done, key: () => false };
  }

  // ---------- otwarte i z pamięci: pokaż odpowiedź + samoocena ----------
  const ta = q.kind === 'open' ? h('textarea', { class: 'q-ta', rows: 4, 'aria-label': 'Twoja odpowiedź',
    placeholder: 'Twoja odpowiedź — albo odpowiedz w myślach i naciśnij spację.' }) : null;
  if (ta && q.prev) ta.value = q.prev;
  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    if (ta) ta.readOnly = true;
    const parts = q.kind === 'recall'
      ? [h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Twoja notatka'), renderMarkdown(q.answer || '')),
        (q.ref || []).length ? h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Z lekcji — zapamiętaj'),
          h('ul', {}, q.ref.map((t) => h('li', {}, renderInline(t))))) : null]
      : [h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Odpowiedź wzorcowa'), h('p', {}, renderInline(q.answer))),
        q.explain ? h('p', {}, renderInline(q.explain)) : null, link()];
    fb.replaceChildren(...parts.filter(Boolean));
    fb.classList.add('reveal');
    gradeRow('', ta);
  };
  if (ta) {
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); reveal(); } });
    body.append(ta);
  }
  actions.append(h('span', { class: 'spacer' }),
    h('button', { class: 'btn solid', onClick: reveal }, q.kind === 'recall' ? 'Pokaż moją notatkę ' : 'Pokaż odpowiedź ', h('kbd', {}, 'spacja')));
  return {
    el,
    answered: () => done,
    key(e) {
      if (isTyping(e)) return false;
      if (!revealed && (e.key === ' ' || e.code === 'Space')) { reveal(); return true; }
      if (revealed && !done && ['1', '2', '3'].includes(e.key)) { actions.querySelectorAll('.q-grade')[Number(e.key) - 1].click(); return true; }
      return false;
    },
  };
}

/** Ramka nagród na ekranie końcowym lekcji lub sesji (XP, poziom, łup, odznaki). */
export function rewardsBox(events, xpAtStart, label = 'w tej lekcji') {
  document.querySelectorAll('.xp-inline').forEach((el) => el.remove());
  const agg = celebrateRewards(events);
  const s = state.summary;
  const gained = Math.max(agg.xp, s ? s.xp - xpAtStart : 0);
  const L = s && s.level;
  const box = h('div', { class: 'rewards' },
    h('div', { class: 'rw-xp' }, h('span', { class: 'rw-big' }, `+${gained} XP`), h('span', { class: 'muted' }, ` ${label}`)));
  if (L) {
    box.append(h('div', { class: 'rw-level' }, h('span', { class: 'lvl-num' }, `Lv ${L.level}`), h('span', {}, L.title),
      h('div', { class: 'rw-bar' }, progressBar(L.progress, `Postęp poziomu: ${Math.round(L.progress * 100)}%`)),
      h('span', { class: 'tiny muted' }, `${L.level_xp}/${L.level_span} XP do poziomu ${L.level + 1}`)));
  }
  if (agg.level) box.append(h('div', { class: 'rw-item' }, '⬆️ ', h('b', {}, `Nowy poziom: ${agg.level.level}`), ` — ${agg.level.title}`));
  if (agg.boss) box.append(h('div', { class: 'rw-item' }, '💀 ', h('b', {}, 'Boss etapu pokonany!')));
  for (const l of agg.loot) box.append(h('div', { class: 'rw-item' }, '🎁 ', h('b', {}, l.name), ' ', h('span', { class: 'chip' }, l.rarity), h('span', { class: 'muted' }, ` +${l.xp} XP`)));
  for (const b of agg.badges) box.append(h('div', { class: 'rw-item' }, `${b.icon} `, h('b', {}, `Nowa odznaka: ${b.name}`), h('span', { class: 'muted' }, ` — ${b.desc}`)));
  return box;
}
