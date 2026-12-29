// Karta powtórki (FSRS): pytanie → odpowiedź / odsłonięcie (spacja) → ocena 1–4 z terminem następnej powtórki.
// Zamknięte i komendy sprawdzamy od razu i podpowiadamy ocenę (błąd → „Nie pamiętam”), ale decyzja należy do Ciebie.
import { codeBlock, renderInline, renderMarkdown } from './md.js';
import { KIND_LABEL, checkCmd, checkTask, lessonLink } from './quiz.js';
import { cmdBox } from './ref.js';
import { h, isTyping } from './util.js';

export const RATINGS = [
  [1, 'Nie pamiętam', 'r-again'],
  [2, 'Trudne', 'r-hard'],
  [3, 'Dobrze', 'r-good'],
  [4, 'Łatwo', 'r-easy'],
];

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Przed snem: bez terminów i bez pisania — pamiętam albo nie.
export const YES_NO = [
  [1, 'Nie pamiętam', 'r-again'],
  [2, 'Pamiętam', 'r-good'],
];

/**
 * opts: onRate(rating) → Promise (zapis oceny), eyebrow, grades (RATINGS albo YES_NO),
 *       gentle (komendę i zadanie odsłaniasz jak pytanie otwarte), quietNew (bez etykiety „nowe”).
 * Zwraca { el, key(e) → bool }.
 */
export function reviewCard(q, { onRate, eyebrow = '', grades = RATINGS, gentle = false, quietNew = false }) {
  let revealed = false;
  let rated = false;
  let busy = false;
  const el = h('section', { class: `qcard rcard qk-${q.kind}`, 'data-space-owner': '' });
  el.append(h('div', { class: 'fx-eyebrow' }, KIND_LABEL[q.kind] || 'Pytanie', eyebrow ? ` · ${eyebrow}` : '',
    q.is_new && !quietNew ? h('span', { class: 'chip r-new' }, 'nowe') : null,
    q.lapses >= 3 ? h('span', { class: 'chip r-leech', title: `Zapomniane ${q.lapses} razy — warto wrócić do lekcji` }, 'trudne dla Ciebie') : null));
  el.append(h('h2', { class: 'q-text' }, renderInline(q.text)));
  if (q.code) el.append(codeBlock(q.code, { kind: 'out', label: 'fragment' }));
  const body = h('div', { class: 'q-body' });
  const fb = h('div', { class: 'q-fb', 'aria-live': 'polite' });
  const actions = h('div', { class: 'q-actions' });
  el.append(body, fb, actions);
  const link = () => {
    const u = lessonLink(q);
    return u ? h('a', { class: 'q-link', href: u }, '↩ Fragment lekcji') : null;
  };

  function ratingRow(suggest = 3) {
    const two = grades.length === 2;
    if (two) suggest = suggest >= 3 ? 2 : 1;
    const row = h('div', { class: `r-grades ${two ? 'two' : ''}`, role: 'group', 'aria-label': two ? 'Czy pamiętałeś?' : 'Jak dobrze pamiętałeś? Kiedy pytanie wróci' });
    for (const [n, label, cls] of grades) {
      row.append(h('button', { class: `btn r-grade ${cls} ${n === suggest ? 'suggest' : ''}`, 'data-r': n, onClick: () => rate(n) },
        h('span', { class: 'r-top' }, h('kbd', {}, String(n)), ` ${label}`),
        two ? null : h('span', { class: 'r-when' }, (q.preview && q.preview[String(n)]) || '')));
    }
    actions.replaceChildren(h('span', { class: 'q-ask' }, two ? 'Pamiętałeś?' : 'Jak dobrze pamiętałeś?'), row);
    setTimeout(() => { const b = row.querySelector('.suggest') || row.lastChild; b.focus({ preventScroll: true }); }, 0);
  }

  async function rate(n) {
    if (!revealed || rated || busy) return;
    busy = true;
    const row = actions.querySelector('.r-grades');
    row.querySelectorAll('button').forEach((b) => { b.disabled = true; b.classList.toggle('picked', Number(b.dataset.r) === n); });
    try { rated = true; await onRate(n); } catch (err) {
      rated = false;
      row.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      fb.append(h('p', { class: 'q-err' }, `⚠ ${err.message}`));
    } finally { busy = false; }
  }

  function reveal(parts, suggest = 3) {
    if (revealed) return;
    revealed = true;
    el.removeAttribute('data-space-owner');
    fb.replaceChildren(...parts.filter(Boolean));
    fb.classList.add('reveal');
    ratingRow(suggest);
  }

  if (q.kind === 'closed') {
    const order = shuffled(q.options.length);
    const list = h('div', { class: 'q-opts', role: 'group', 'aria-label': 'Odpowiedzi' });
    const pick = (oi, btn) => {
      if (revealed) return;
      const ok = q.correct.includes(oi);
      list.querySelectorAll('button').forEach((b) => {
        const i = Number(b.dataset.i);
        b.disabled = true;
        if (q.correct.includes(i)) { b.classList.add('ok'); b.append(h('span', { class: 'q-mark' }, ' ✓ poprawna')); }
        else if (b === btn) { b.classList.add('bad'); b.append(h('span', { class: 'q-mark' }, ' ✗ Twój wybór')); }
      });
      reveal([h('div', { class: `q-verdict ${ok ? 'ok' : 'bad'}` }, h('b', {}, ok ? '✓ Dobrze.' : '✗ Nie tym razem.'),
        q.explain ? h('p', {}, renderInline(q.explain)) : null, link())], ok ? 3 : 1);
    };
    order.forEach((oi, k) => list.append(h('button', { class: 'q-opt', 'data-i': oi, onClick: (e) => pick(oi, e.currentTarget) },
      h('kbd', {}, String(k + 1)), h('span', {}, renderInline(q.options[oi])))));
    body.append(list);
    actions.append(h('span', { class: 'q-ask' }, 'Wybierz odpowiedź (1–', String(order.length), grades.length === 2 ? ').' : '), potem oceń, jak dobrze pamiętałeś.'));
    el.removeAttribute('data-space-owner');
    return {
      el,
      key(e) {
        if (isTyping(e)) return false;
        const n = Number(e.key);
        if (!revealed && n >= 1 && n <= order.length) { list.children[n - 1].click(); return true; }
        if (revealed && n >= 1 && n <= grades.length) { rate(n); return true; }
        return false;
      },
    };
  }

  if (!gentle && (q.kind === 'cmd' || q.kind === 'task')) {
    const isCmd = q.kind === 'cmd';
    const input = h('input', { class: 'q-cmd mono', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off',
      placeholder: isCmd ? 'wpisz komendę…' : 'wpisz odpowiedź…', 'aria-label': 'Twoja odpowiedź' });
    const check = () => {
      if (revealed) return;
      const given = input.value.trim();
      const ok = given ? (isCmd ? checkCmd(q, given) : checkTask(q, given)) : false;
      input.readOnly = true;
      input.blur();
      if (given) input.classList.add(ok ? 'ok' : 'bad');
      const model = isCmd ? (cmdBox([q.answer], { title: 'Wzorcowa komenda' }) || codeBlock(q.answer, { kind: 'cmd' }))
        : h('p', {}, 'Odpowiedź: ', h('code', {}, q.answer));
      reveal([h('div', { class: `q-verdict ${ok ? 'ok' : (given ? 'bad' : '')}` },
        h('b', {}, ok ? '✓ Dobrze.' : (given ? '✗ Nie tym razem.' : 'Odpowiedź')), ok && isCmd ? null : model,
        q.explain ? h('p', {}, renderInline(q.explain)) : null, link())], ok ? 3 : 1);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); check(); } });
    body.append(h('div', { class: 'q-cmdrow' }, h('span', { class: 'q-prompt mono', 'aria-hidden': 'true' }, isCmd ? '$' : '›'), input));
    if (q.format) body.append(h('p', { class: 'q-hint' }, 'Format: ', renderInline(q.format)));
    actions.append(h('button', { class: 'btn text', onClick: check }, 'Nie pamiętam — pokaż'), h('span', { class: 'spacer' }),
      h('button', { class: 'btn solid', onClick: check }, 'Sprawdź ', h('kbd', {}, 'Enter')));
    el.removeAttribute('data-space-owner');
    setTimeout(() => input.focus({ preventScroll: true }), 0);
    return {
      el,
      key(e) {
        if (isTyping(e) && !(e.target && e.target.readOnly)) return false;
        const n = Number(e.key);
        if (revealed && n >= 1 && n <= grades.length) { rate(n); return true; }
        return false;
      },
    };
  }

  // otwarte i z pamięci (Twoja notatka): odsłoń spacją
  const doReveal = () => reveal(q.kind === 'recall'
    ? [q.answer ? h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Twoja notatka'), renderMarkdown(q.answer)) : null,
      (q.ref || []).length ? h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Z lekcji — zapamiętaj'),
        h('ul', {}, q.ref.map((t) => h('li', {}, renderInline(t))))) : null, link()]
    : [q.kind === 'cmd' ? cmdBox([q.answer], { title: 'Wzorcowa komenda' }) || codeBlock(q.answer, { kind: 'cmd' })
      : h('div', { class: 'q-model' }, h('div', { class: 'q-model-h' }, 'Odpowiedź wzorcowa'), h('p', {}, renderInline(q.answer))),
      q.explain ? h('p', {}, renderInline(q.explain)) : null, link()]);
  body.append(h('p', { class: 'q-hint' }, 'Odpowiedz w myślach (albo na głos), potem odsłoń odpowiedź.'));
  actions.append(h('span', { class: 'spacer' }), h('button', { class: 'btn solid', onClick: doReveal }, 'Pokaż odpowiedź ', h('kbd', {}, 'spacja')));
  return {
    el,
    key(e) {
      if (isTyping(e)) return false;
      if (!revealed && (e.key === ' ' || e.code === 'Space')) { doReveal(); return true; }
      const n = Number(e.key);
      if (revealed && n >= 1 && n <= grades.length) { rate(n); return true; }
      return false;
    },
  };
}
