// Ustawienia: link i telefon, dźwięki, tryb spokojny, czcionka, vault, seria, powiadomienia, instalacja.
import { GET, POST, PUT, isWeb, state } from '../api.js';
import { askNotifications, confetti, glitch, notify, sound, toast, toastError } from '../fx.js';
import { debounce, h } from '../util.js';
import { linkCard } from './access.js';
import { ask } from '../modals.js';

export async function render(root) {
  const s = await GET('/api/settings');
  const put = async (patch) => {
    try { const r = await PUT('/api/settings', patch); if (r.vault_resolved) vaultInfo.textContent = r.vault_resolved; } catch (e) { toastError(e.message); }
  };
  const toggle = (key, label, desc) => {
    const el = h('input', { type: 'checkbox', class: 'switch', checked: s[key], onChange: () => put({ [key]: el.checked }) });
    return h('label', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap', padding: '.5rem 0', borderBottom: '1px solid var(--border)' } },
      h('div', { style: { flex: '1 1 0', minWidth: 0 } }, h('div', { style: { fontWeight: 600 } }, label), h('div', { class: 'tiny muted' }, desc)), el);
  };
  const THEMES = [['dark', '🌙 Ciemny'], ['light', '☀️ Jasny'], ['system', '💻 Jak w systemie']];
  const theme = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Motyw' }, THEMES.map(([v, label]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String((s.theme || 'dark') === v), class: (s.theme || 'dark') === v ? 'on' : '',
    onClick: async () => {
      s.theme = v;
      await put({ theme: v });
      if (state.summary && state.summary.settings) state.summary.settings.theme = v;
      window.dispatchEvent(new CustomEvent('cq:settings', { detail: { theme: v } }));
    } }, label)));
  const fontVal = h('span', { class: 'mono' }, `${s.font_size}px`);
  const font = h('input', { type: 'range', min: 16, max: 22, value: s.font_size, style: { width: '200px' }, 'aria-label': 'Wielkość czcionki' });
  const putFont = debounce((v) => put({ font_size: v }), 300);
  font.addEventListener('input', () => { fontVal.textContent = `${font.value}px`; document.documentElement.style.fontSize = `${font.value}px`; putFont(Number(font.value)); });
  const vaultIn = h('input', { type: 'text', value: s.vault_path, placeholder: './vault albo /home/ja/Obsidian/Cyber' });
  const vaultInfo = h('span', { class: 'mono' }, s.vault_resolved);
  vaultIn.addEventListener('change', () => put({ vault_path: vaultIn.value.trim() }).then(() => toast('Zmieniono folder vaulta', { icon: '📁' })));
  const minDays = h('input', { type: 'number', min: 1, max: 7, value: s.min_days_per_week, 'aria-label': 'Seria: min. dni nauki w tygodniu', onChange: () => put({ min_days_per_week: Number(minDays.value) }) });
  const installBtn = h('button', { class: 'btn small', disabled: !window.cqInstallPrompt, onClick: async () => {
    if (!window.cqInstallPrompt) return;
    window.cqInstallPrompt.prompt();
    await window.cqInstallPrompt.userChoice;
    window.cqInstallPrompt = null; installBtn.disabled = true;
  } }, '⬇ Zainstaluj jako aplikację (PWA)');
  const onInstallable = () => { installBtn.disabled = false; };
  window.addEventListener('cq:installable', onInstallable);
  const isLinux = (state.meta && state.meta.platform) === 'Linux';
  const web = isWeb();
  const download = async (url, name, type) => {
    try {
      const data = await GET(url);
      const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 1)], { type });
      const a = h('a', { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { toastError(e.message); }
  };
  const account = web && globalThis.CQ_WEB ? globalThis.CQ_WEB.user : null;
  const goalIn = h('input', { type: 'number', min: 10, max: 600, step: 5, style: { width: '6rem', flex: '0 0 auto' }, value: s.daily_goal_minutes ?? 60, 'aria-label': 'Cel dzienny w minutach',
    onChange: () => put({ daily_goal_minutes: Number(goalIn.value) }).then(() => toast('Zapisano cel dzienny', { icon: '🎯', timeout: 1500 })) });
  const exams = ((state.meta && state.meta.certs) || []).map((c) => {
    const inp = h('input', { type: 'date', style: { width: '12rem', flex: '0 0 auto' }, value: (s.exam_dates || {})[c.id] || '', 'aria-label': `Data egzaminu ${c.name}`,
      onChange: () => put({ exam_dates: { [c.id]: inp.value } }).then(() => toast(inp.value ? 'Zapisano datę egzaminu' : 'Usunięto datę egzaminu', { icon: '🎓', timeout: 1500 })) });
    return h('div', { class: 'row', style: { padding: '.4rem 0' } }, h('span', { style: { flex: 1 } }, h('b', {}, c.name), h('span', { class: 'tiny muted' }, ` · w planie: tydzień ${c.week}`)), inp);
  });

  root.append(h('h1', { class: 'view-title' }, 'Ustawienia', h('span', { class: 'sub' }, 'zapis automatyczny')),
    ...(web ? [] : [linkCard(s, put)]),
    h('div', { class: 'card', style: { marginBottom: '1rem' } }, h('h2', { class: 'card-h' }, 'Cel i egzaminy'),
      h('div', { class: 'row' }, h('span', { style: { flex: 1, fontWeight: 600 } }, 'Cel dzienny (minuty nauki)'), goalIn),
      h('p', { class: 'tiny muted' }, 'Liczy się czas z timera lekcji i stopera oraz powtórki (~20 s na pytanie). Pasek celu jest na ekranie „Dziś”.'),
      h('div', { style: { marginTop: '.6rem', fontWeight: 600 } }, 'Daty egzaminów (opcjonalnie)'), ...exams,
      h('p', { class: 'tiny muted' }, 'Z datą „Dziś” pokazuje „do egzaminu N dni”. Bez daty — prognozę, kiedy w obecnym tempie dojdziesz do tego tygodnia planu.')),
    h('div', { class: 'grid cols-2' },
      h('div', { class: 'card' }, h('h2', { class: 'card-h' }, 'Wygląd i efekty'),
        h('div', { class: 'row', style: { padding: '.2rem 0 .6rem', borderBottom: '1px solid var(--border)' } },
          h('span', { style: { fontWeight: 600, flex: 1 } }, 'Motyw'), theme),
        toggle('sounds', 'Dźwięki', 'Sygnały timera, nagrody, nowy poziom'),
        toggle('calm', 'Tryb spokojny', 'Bez animacji, konfetti i efektu glitch'),
        toggle('notifications', 'Powiadomienia systemowe', 'Po zakończeniu każdego kroku sesji'),
        h('div', { class: 'row', style: { padding: '.6rem 0' } }, h('span', { style: { fontWeight: 600, flex: 1 } }, 'Wielkość czcionki'), font, fontVal),
        h('div', { class: 'row', style: { marginTop: '.5rem' } },
          h('button', { class: 'btn small ghost', onClick: () => sound('day', true) }, '🔊 Test dźwięku'),
          h('button', { class: 'btn small ghost', onClick: async () => { const p = await askNotifications(); if (p === 'granted') notify('Cyber Quest', 'Powiadomienia działają ✓'); else toast(`Powiadomienia: ${p === 'denied' ? 'zablokowane w przeglądarce' : p}`, { icon: '🔕' }); } }, '🔔 Test powiadomień'),
          h('button', { class: 'btn small ghost', onClick: () => { confetti(); setTimeout(() => glitch('LEVEL UP', 'test efektu'), 300); } }, '🎉 Test efektów'))),
      h('div', { class: 'card' }, h('h2', { class: 'card-h' }, 'Notatki i seria'),
        ...(web ? [h('p', { class: 'small muted', style: { margin: '0 0 1rem' } }, 'Notatki są zapisane na Twoim koncie razem z resztą danych. Eksport do plików .md (ZIP do otwarcia w Obsidianie) i import są w Notatkach oraz niżej w „Konto i dane”.')]
          : [h('label', { class: 'field' }, 'Folder vaulta (np. vault Obsidiana)', vaultIn),
            h('div', { class: 'tiny muted', style: { margin: '.3rem 0 1rem' } }, 'Ścieżka: ', vaultInfo)]),
        h('div', { class: 'row' }, h('span', { style: { flex: 1, fontWeight: 600 } }, 'Seria: min. dni nauki w tygodniu'), minDays),
        toggle('show_streak', 'Pokazuj serię', 'Seria tygodni na „Dziś” i w Postępie. Wyłączona dalej się liczy, ale jej nie widać.'),
        h('label', { class: 'row', style: { marginTop: '1rem' } }, h('span', { style: { flex: 1, fontWeight: 600 } }, 'Pauza (urlop) — zamraża serię'),
          h('input', { type: 'checkbox', class: 'switch', checked: state.summary.paused, onChange: (e) => POST('/api/pause', { on: e.target.checked }).catch((err) => toastError(err.message)) })))),
    h('div', { class: 'grid cols-2', style: { marginTop: '1rem' } },
      h('div', { class: 'card' }, h('h2', { class: 'card-h' }, 'Instalacja'),
        h('div', { class: 'row' }, installBtn),
        h('p', { class: 'tiny muted' }, web ? 'W Brave/Chrome/Edge: ikona instalacji w pasku adresu. Aplikacja otwiera się pod stałym adresem tej strony i działa też bez internetu (zmiany wyślą się po połączeniu).'
          : 'W Brave/Chrome/Edge: ikona instalacji w pasku adresu. Aplikacja PWA otwiera się pod stałym adresem z karty „Link i telefon”.'),
        web ? null : h('div', { class: 'row', style: { marginTop: '.8rem' } },
          isLinux ? h('button', { class: 'btn small', onClick: async () => {
            try { const r = await POST('/api/system/install-desktop'); toast(h('div', {}, h('b', {}, 'Dodano do menu KDE'), h('div', { class: 'tiny mono' }, r.path)), { icon: '🐧' }); } catch (e) { toastError(e.message); }
          } }, '🐧 Dodaj do menu KDE (.desktop)') : null,
          h('button', { class: 'btn small danger', title: 'Zatrzymuje lokalny serwer (np. uruchomiony z menu KDE)', onClick: async () => {
            if (!await ask('Zamknąć serwer Cyber Quest? Aplikację uruchomisz ponownie z menu lub komendą python app.py.')) return;
            try { await POST('/api/system/shutdown'); } catch (_) { /* serwer już się zamyka */ }
            document.getElementById('view').innerHTML = '<div class="empty">Serwer zatrzymany. Możesz zamknąć tę kartę.</div>';
          } }, '⏻ Zamknij serwer'))),
      h('div', { class: 'card' }, h('h2', { class: 'card-h' }, web ? 'Konto i dane' : 'Dane'),
        ...(web ? [
          account ? h('div', { class: 'small' }, 'Zalogowano: ', h('b', {}, account.displayName || 'Konto Google'), account.email ? h('span', { class: 'muted' }, ` (${account.email})`) : null) : null,
          h('div', { class: 'small muted', style: { margin: '.4rem 0' } }, 'Plan, postępy, czas, ustawienia i notatki są zapisane na koncie (Firebase) i dostępne tylko po zalogowaniu na to konto. Wylogowanie usuwa też kopię danych z tej przeglądarki.'),
        ] : [
          h('div', { class: 'small' }, 'Folder danych: ', h('span', { class: 'mono' }, s.data_dir)),
          h('div', { class: 'small muted', style: { margin: '.4rem 0' } }, 'plan.json, progress.json, time_log.json, settings.json — zapis atomowy, kopia przy każdym starcie (ostatnie 10).'),
          h('details', { class: 'fold' }, h('summary', {}, `Kopie zapasowe (${s.backups.length})`), h('div', { class: 'fold-body mono tiny' }, s.backups.slice().reverse().map((b) => h('div', {}, `data/backups/${b}/`)))),
        ]),
        h('div', { class: 'row', style: { marginTop: '.8rem', flexWrap: 'wrap' } },
          h('button', { class: 'btn small ghost', onClick: () => download('/api/export/json', 'cyber-quest-plan.json', 'application/json') }, '⬇ Plan JSON'),
          h('button', { class: 'btn small ghost', onClick: () => download('/api/export/markdown', 'cyber-quest-plan.md', 'text/markdown') }, '⬇ Plan Markdown'),
          web ? h('button', { class: 'btn small ghost', onClick: async () => (await import('/static/web/notes-io.js')).exportNotesZip() }, '⬇ Notatki (.zip)') : null,
          web ? h('button', { class: 'btn small ghost', title: 'Plan, postępy, czas, ustawienia i notatki w jednym pliku ZIP', onClick: async () => (await import('/static/web/notes-io.js')).exportAccountZip() }, '⬇ Pełna kopia (.zip)') : null,
          web ? h('button', { class: 'btn small ghost', title: 'Przeniesienie danych z wersji lokalnej albo przywrócenie pełnej kopii', onClick: async () => (await import('/static/web/notes-io.js')).openRestore() }, '⬆ Wczytaj kopię') : null,
          web ? null : h('a', { class: 'btn small ghost', href: '/api/export/backup', download: '', title: 'Plan, postępy, czas, ustawienia i notatki — do przeniesienia na konto w wersji web' }, '⬇ Pełna kopia (.zip)'),
          web && globalThis.CQ_WEB ? h('button', { class: 'btn small danger', onClick: () => globalThis.CQ_WEB.logout() }, '⎋ Wyloguj') : null))));
  return () => window.removeEventListener('cq:installable', onInstallable);
}
