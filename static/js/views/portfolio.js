// Portfolio: elementy ze statusem, linkiem i datą (autozapis, przeciąganie).
import { GET, PUT } from '../api.js';
import { confetti, sound, toastError } from '../fx.js';
import { debounce, h, sortable, todayIso, uid } from '../util.js';
import { ask } from '../modals.js';

const STATUSES = [['todo', 'Do zrobienia'], ['doing', 'W toku'], ['done', 'Gotowe']];

export async function render(root, params, opts = {}) {
  let items = (await GET('/api/portfolio')).items;
  const ind = h('span', { class: 'save-ind' });
  const list = h('div', { class: 'sortable' });
  const save = debounce(async () => {
    ind.textContent = 'zapisuję…'; ind.className = 'save-ind';
    try { await PUT('/api/portfolio', { items }); ind.textContent = 'zapisano ✓'; ind.className = 'save-ind ok'; } catch (e) { ind.textContent = 'błąd'; ind.className = 'save-ind err'; toastError(e.message); }
  }, 600);
  const touch = () => { ind.textContent = '…'; save(); };
  const summary = h('div', { class: 'muted small' });

  function draw() {
    list.innerHTML = '';
    const doneN = items.filter((i) => i.status === 'done').length;
    summary.textContent = `${doneN}/${items.length} gotowe`;
    items.forEach((it) => {
      const field = (key, attrs = {}) => {
        const el = h('input', { type: 'text', class: 'inline', value: it[key] || '', 'aria-label': `${{ title: 'Nazwa', link: 'Link', date: 'Data' }[key] || key}: ${it.title || 'nowy element'}`, ...attrs });
        el.addEventListener('input', () => { it[key] = el.value; touch(); });
        return el;
      };
      const seg = h('div', { class: 'seg status' }, STATUSES.map(([k, l]) => h('button', { class: it.status === k ? 'on' : '', 'aria-pressed': String(it.status === k), dataset: { v: k }, onClick: () => {
        const was = it.status;
        it.status = k;
        if (k === 'done' && !it.date) it.date = todayIso();
        if (k === 'done' && was !== 'done') { sound('badge'); confetti(80); }
        touch(); draw();
      } }, l)));
      const note = h('textarea', { class: 'inline', rows: 1, 'aria-label': 'Notatka', placeholder: 'Notatka…', value: it.note || '' });
      note.addEventListener('input', () => { it.note = note.value; touch(); });
      list.append(h('div', { class: `pf s-${it.status}` },
        h('span', { class: 'handle', title: 'Przeciągnij' }, '⠿'),
        h('div', { class: 'pf-body' },
          h('div', { class: 'pf-row' }, field('title', { class: 'inline title-input', placeholder: 'Nazwa elementu', 'aria-label': 'Nazwa elementu portfolio' }), seg),
          h('div', { class: 'pf-row2' }, field('link', { type: 'url', placeholder: '🔗 https://…' }), field('date', { type: 'date' }),
            it.link ? h('a', { class: 'btn small ghost', href: it.link, target: '_blank', rel: 'noopener' }, '↗') : h('span'),
            h('button', { class: 'iconbtn del', title: 'Usuń', onClick: async () => { if (await ask(`Usunąć „${it.title}”?`, { ok: 'Usuń', danger: true })) { items.splice(items.indexOf(it), 1); touch(); draw(); } } }, '🗑')),
          note)));
    });
    sortable(list, items, () => { touch(); draw(); });
  }

  root.append(h(opts.embedded ? 'h2' : 'h1', { class: opts.embedded ? 'view-title sec-title' : 'view-title' }, 'Portfolio', summary, h('span', { class: 'spacer' }), ind,
    h('button', { class: 'btn small', onClick: () => { items.push({ id: uid('p'), title: 'Nowy element', status: 'todo', link: '', date: '', note: '' }); touch(); draw(); } }, '＋ Dodaj')),
  h('p', { class: 'muted small', style: { marginTop: '-.5rem' } }, 'To, co pokażesz rekruterowi. Zmiany zapisują się same.'), list);
  draw();
  return () => save.flush();
}
