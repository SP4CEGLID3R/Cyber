// Notatki: drzewo vaulta, edytor Markdown z podglądem, wyszukiwanie, tagi, powiązanie z dniem planu.
import { GET, POST, PUT, isWeb } from '../api.js';
import { toast, toastError } from '../fx.js';
import { renderMarkdown } from '../md.js';
import { ask, askText, openCommit, openNewNote } from '../modals.js';
import { debounce, fmtDate, h } from '../util.js';

let viewMode = (() => { try { return localStorage.getItem('cq-notes-mode') || 'split'; } catch (_) { return 'split'; } })();
const collapsed = new Set();

export async function render(root, params) {
  let tree = null;
  let current = null; // {path, content, plan_day}
  let dirty = false;
  let daysList = [];

  const search = h('input', { type: 'search', placeholder: '🔎 Szukaj w notatkach (lub #tag)…' });
  const tagsBox = h('div', { class: 'tags-cloud' });
  const treeBox = h('div', { class: 'tree' });
  const editorBox = h('div', { class: 'editor' });
  const ind = h('span', { class: 'save-ind' });

  root.append(h('h1', { class: 'view-title' }, 'Notatki', h('span', { class: 'sub mono', id: 'vault-root' }, ''), h('span', { class: 'spacer' }),
    ...(isWeb() ? [
      h('button', { class: 'btn ghost small', title: 'Wszystkie notatki jako ZIP — po rozpakowaniu otworzysz folder w Obsidianie', onClick: async () => (await import('/static/web/notes-io.js')).exportNotesZip() }, '⬇ Eksport .zip'),
      h('button', { class: 'btn ghost small', title: 'Wczytaj notatki z ZIP-a (np. vault Obsidiana) albo plików .md', onClick: async () => (await import('/static/web/notes-io.js')).openNotesImport(() => loadTree()) }, '⬆ Import'),
    ] : []),
    isWeb() ? null : h('button', { class: 'btn ghost small', id: 'btn-commit', title: 'git add -A + commit w folderze notatek (vaulcie)', onClick: openCommit }, '📦 Commit notatek')),
    h('div', { class: 'notes' },
      h('div', { class: 'notes-side' },
        h('div', { class: 'row' },
          h('button', { class: 'btn small solid', onClick: () => openNewNote({ onCreated: (p) => { loadTree(); openNote(p); } }) }, '＋ Notatka'),
          h('button', { class: 'btn small ghost', onClick: async () => {
            const name = await askText('Nazwa nowego folderu (np. 50-Narzedzia):');
            if (!name) return;
            try { await POST('/api/notes/folder', { path: name }); loadTree(); } catch (e) { toastError(e.message); }
          } }, '＋ Folder')),
        search, tagsBox, treeBox),
      editorBox));

  // ---------------------------------------------------------- drzewo
  async function loadTree() {
    try {
      const r = await GET('/api/notes/tree');
      tree = r.tree;
      document.getElementById('vault-root').textContent = r.root;
      if (!search.value.trim()) drawTree();
    } catch (e) { toastError(e.message); }
  }
  function drawTree() {
    treeBox.innerHTML = '';
    const walk = (node) => h('ul', {}, node.children.map((c) => {
      if (c.type === 'dir') {
        const closed = collapsed.has(c.path);
        return h('li', {}, h('div', { class: 'node dir', onClick: () => { closed ? collapsed.delete(c.path) : collapsed.add(c.path); drawTree(); } }, closed ? '📁' : '📂', ' ', c.name),
          closed ? null : walk(c));
      }
      return h('li', {}, h('div', { class: `node ${current && current.path === c.path ? 'on' : ''}`, title: `${c.path}\n${fmtDate(c.mtime * 1000, true)}`, onClick: () => openNote(c.path) }, '📄 ', c.name));
    }));
    if (!tree || !tree.children.length) { treeBox.append(h('div', { class: 'muted small', style: { padding: '.5rem' } }, 'Pusty vault. Utwórz pierwszą notatkę.')); return; }
    treeBox.append(walk(tree));
  }
  async function loadTags() {
    try {
      const r = await GET('/api/notes/tags');
      tagsBox.innerHTML = '';
      r.tags.slice(0, 40).forEach((t) => tagsBox.append(h('span', { class: 'tag', title: `${t.count} notatek`, onClick: () => { search.value = `#${t.tag}`; doSearch(); } }, `#${t.tag}`)));
    } catch (_) { /* ignore */ }
  }
  const refreshTags = debounce(loadTags, 3000);
  const doSearch = debounce(async () => {
    const q = search.value.trim();
    if (!q) { drawTree(); return; }
    try {
      const r = await GET(`/api/notes/search?q=${encodeURIComponent(q)}`);
      treeBox.innerHTML = '';
      treeBox.append(h('div', { class: 'search-res' }, r.results.length ? r.results.map((x) => h('button', { onClick: () => openNote(x.path) },
        h('div', { class: 'p' }, x.path), h('div', { class: 's' }, x.snippet))) : h('div', { class: 'muted small', style: { padding: '.5rem' } }, 'Nic nie znaleziono.')));
    } catch (e) { toastError(e.message); }
  }, 250);
  search.addEventListener('input', doSearch);

  // ---------------------------------------------------------- edytor
  const saveNow = async () => {
    if (!current || !dirty) return;
    const { path, content } = current;
    ind.textContent = 'zapisuję…'; ind.className = 'save-ind';
    try {
      await PUT('/api/notes/file', { path, content });
      if (current && current.path === path && current.content === content) dirty = false;
      ind.textContent = 'zapisano ✓'; ind.className = 'save-ind ok';
      refreshTags();
    } catch (e) { ind.textContent = 'błąd zapisu'; ind.className = 'save-ind err'; toastError(e.message); }
  };
  const save = debounce(saveNow, 700);

  async function openNote(path) {
    if (dirty) { save.cancel(); await saveNow(); }
    try {
      current = await GET(`/api/notes/file?path=${encodeURIComponent(path)}`);
      dirty = false;
      history.replaceState(null, '', `#/notatki?p=${encodeURIComponent(path)}`);
      drawEditor();
      if (!search.value.trim()) drawTree();
    } catch (e) { toastError(e.message); }
  }

  function drawEditor() {
    editorBox.innerHTML = '';
    if (!current) {
      editorBox.append(h('div', { class: 'empty', style: { margin: '1rem' } }, 'Wybierz notatkę z drzewa albo utwórz nową (', h('kbd', {}, 'n'), ').'));
      return;
    }
    const ta = h('textarea', { spellcheck: 'false', value: current.content, 'aria-label': 'Treść notatki' });
    const preview = h('div', { class: 'preview md' });
    const refresh = () => { preview.innerHTML = ''; preview.append(renderMarkdown(ta.value)); };
    const refreshDebounced = debounce(refresh, 150);
    ta.addEventListener('input', () => { current.content = ta.value; dirty = true; ind.textContent = '…'; ind.className = 'save-ind'; save(); refreshDebounced(); });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save.cancel(); saveNow(); }
    });
    preview.addEventListener('click', (e) => {
      const tag = e.target.closest('.tag');
      if (tag) { search.value = `#${tag.dataset.tag}`; doSearch(); return; }
      const wl = e.target.closest('[data-wikilink]');
      if (wl) { e.preventDefault(); openWiki(wl.dataset.wikilink); }
    });
    const panes = h('div', { class: `editor-panes mode-${viewMode}` }, ta, preview);
    const seg = h('div', { class: 'seg' }, [['edit', 'Edycja'], ['split', 'Podział'], ['view', 'Podgląd']].map(([k, l]) => h('button', {
      class: viewMode === k ? 'on' : '', onClick: () => { viewMode = k; try { localStorage.setItem('cq-notes-mode', k); } catch (_) { /* ignore */ } panes.className = `editor-panes mode-${k}`; [...seg.children].forEach((b) => b.classList.toggle('on', b.textContent === l)); } }, l)));
    const pathIn = h('input', { type: 'text', class: 'inline path', value: current.path, title: 'Zmień ścieżkę/nazwę i naciśnij Enter' });
    pathIn.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      const nw = pathIn.value.trim();
      if (!nw || nw === current.path) return;
      await saveNow();
      try { const r = await POST('/api/notes/rename', { old: current.path, new: nw }); toast('Zmieniono nazwę', { icon: '✏️' }); await loadTree(); openNote(r.path); } catch (err) { toastError(err.message); pathIn.value = current.path; }
    });
    const dl = h('datalist', { id: 'note-days' }, daysList.map((d) => h('option', { value: d.label })));
    const curLabel = (daysList.find((d) => d.id === current.plan_day) || {}).label || current.plan_day || '';
    const dayIn = h('input', { type: 'text', class: 'inline', list: 'note-days', value: curLabel, placeholder: '🔗 powiąż z dniem planu…', style: { maxWidth: '320px' } });
    dayIn.addEventListener('change', async () => {
      const v = dayIn.value.trim();
      const d = daysList.find((x) => x.label === v);
      if (v && !d) { toastError('Wybierz dzień z listy'); return; }
      await saveNow();
      try { current = await POST('/api/notes/link', { path: current.path, day_id: d ? d.id : '' }); ta.value = current.content; refresh(); toast(d ? 'Powiązano z dniem planu' : 'Usunięto powiązanie', { icon: '🔗' }); } catch (e) { toastError(e.message); }
    });
    editorBox.append(h('div', { class: 'editor-bar' }, pathIn, dayIn, dl, seg, ind,
      h('button', { class: 'iconbtn del', title: 'Przenieś do kosza (.trash w vaulcie)', onClick: async () => {
        if (!await ask(`Przenieść „${current.path}” do kosza vaulta?`, { ok: 'Przenieś', danger: true })) return;
        try { await POST('/api/notes/delete', { path: current.path }); current = null; dirty = false; drawEditor(); loadTree(); loadTags(); toast('Przeniesiono do .trash', { icon: '🗑' }); } catch (e) { toastError(e.message); }
      } }, '🗑')), panes);
    refresh();
    if (viewMode !== 'view') ta.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function openWiki(name) {
    const want = name.toLowerCase().replace(/\.md$/, '');
    const find = (node) => {
      for (const c of node.children) {
        if (c.type === 'file' && (c.name.toLowerCase() === want || c.path.toLowerCase().replace(/\.md$/, '') === want)) return c.path;
        if (c.type === 'dir') { const f = find(c); if (f) return f; }
      }
      return null;
    };
    const p = tree && find(tree);
    if (p) openNote(p); else toast(`Brak notatki „${name}”`, { icon: '❓' });
  }

  await loadTree();
  loadTags();
  GET("/api/days/list").then((r) => { daysList = r.days; if (current && !dirty) drawEditor(); }).catch(() => {});
  const p = params.get('p');
  if (p) await openNote(p); else drawEditor();
  const onUnload = () => { if (dirty) save.flush(); };
  window.addEventListener('beforeunload', onUnload);
  return () => { window.removeEventListener('beforeunload', onUnload); if (dirty) { save.cancel(); saveNow(); } };
}
