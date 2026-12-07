// Strona wzorców (#/wzorce): tokeny i komponenty bazowe w jednym miejscu — do przeglądu wyglądu i kontrastu.
import { GET } from '../api.js';
import { codeBlock } from '../md.js';
import { callout, dayTypeBadge, h, progressBar, statusBadge, tone } from '../util.js';

const sec = (title, ...body) => h('section', {}, h('h2', {}, title), ...body);

export async function render(root) {
  const meta = await GET('/api/meta');
  const sw = (name, note = '') => h('div', { class: 'swatch' }, h('div', { style: { background: `var(${name})` } }), h('div', {}, name, note ? h('div', { class: 'muted' }, note) : null));
  root.append(h('div', { class: 'patterns' },
    h('h1', { class: 'view-title' }, 'Wzorce', h('span', { class: 'sub' }, 'system wizualny aplikacji')),

    sec('Kolory',
      h('p', { class: 'muted' }, 'Akcent ekranu to kolor bieżącego etapu. Zielony, czerwony i żółty mają tylko znaczenie stanu.'),
      h('div', { class: 'swatches' }, sw('--bg', 'tło'), sw('--panel', 'karta'), sw('--panel2'), sw('--border2'),
        sw('--text', 'tekst'), sw('--muted', 'tekst drugorzędny'), sw('--accent', 'akcent = etap'),
        sw('--ok', 'ukończone / poprawnie'), sw('--err', 'błąd'), sw('--warn', 'do powtórki')),
      h('div', { class: 'row', style: { marginTop: '12px' } }, meta.stage_colors.map((c, i) =>
        h('span', { class: 'chip', style: { '--c': tone(c) } }, `Etap ${i}`)))),

    sec('Typografia',
      h('h1', {}, 'Nagłówek 1 — Zażółć gęślą jaźń'), h('h2', {}, 'Nagłówek 2 — Skanowanie portów'), h('h3', {}, 'Nagłówek 3 — Flagi nmapa'),
      h('div', { class: 'prose' },
        h('p', {}, 'Tekst lekcji: Inter ok. 18 px, interlinia 1,6, kolumna do 65 znaków, wyrównanie do lewej. Polskie znaki: ąćęłńóśźż ĄĆĘŁŃÓŚŹŻ. Rozróżnienie znaków: 0O 1lI.'),
        h('p', {}, 'Kod w linii wygląda tak: ', h('code', {}, 'nmap -sV -p- 10.0.0.5'), ', a skrót klawiszowy tak: ', h('kbd', {}, 'n'), '.')),
      h('p', { class: 'small muted' }, 'Tekst pomocniczy (≈ 15 px).'), h('p', { class: 'tiny muted' }, 'Najmniejszy tekst w aplikacji (≈ 14 px).')),

    sec('Przyciski',
      h('div', { class: 'row' },
        h('button', { class: 'btn solid' }, 'Główny'), h('button', { class: 'btn' }, 'Drugorzędny'),
        h('button', { class: 'btn ghost' }, 'Neutralny'), h('button', { class: 'btn text' }, 'Tekstowy'),
        h('button', { class: 'btn danger' }, 'Usuń'), h('button', { class: 'btn', disabled: true }, 'Nieaktywny')),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn solid huge' }, '▶ Kontynuuj lekcję · ~25 min'))),

    sec('Statusy i typy dni',
      h('div', { class: 'row' }, statusBadge('todo'), statusBadge('doing', { done: 3, total: 8 }), statusBadge('done'), statusBadge('review')),
      h('div', { class: 'row', style: { marginTop: '12px' } }, Object.keys(meta.day_types).map((k) => dayTypeBadge(k, meta.day_types)))),

    sec('Postęp', h('div', { style: { maxWidth: '420px', display: 'grid', gap: '8px' } },
      progressBar(0.12, 'Kurs: 12%'), h('div', { class: 'tiny muted' }, 'Kurs: 12% · tydzień 11 z 91'))),

    sec('Ramki treści', h('div', { class: 'prose' },
      callout('def', 'Definicja', h('p', {}, h('b', {}, 'Port'), ' — numer (0–65535), który wskazuje usługę na danym komputerze.')),
      callout('remember', 'Zapamiętaj', h('ul', {}, h('li', {}, '22 = SSH, 80 = HTTP, 443 = HTTPS.'), h('li', {}, 'Skanuj tylko swoje maszyny i laby.'))),
      callout('example', 'Przykład', h('p', {}, 'Skan wersji usług na maszynie z labu:'), codeBlock('$ nmap -sV 10.10.10.5', { label: 'bash' })),
      callout('mistake', 'Typowy błąd', h('p', {}, 'Skan bez ', h('code', {}, '-p-'), ' sprawdza tylko 1000 najpopularniejszych portów.')),
      callout('legal', 'Tylko legalnie', h('p', {}, 'Techniki stosuj wyłącznie w środowiskach, do których masz uprawnienia.')))),

    sec('Komenda i wynik', h('div', { class: 'prose' },
      codeBlock('$ nmap -sV -p- 10.10.10.5', { label: 'komenda' }),
      codeBlock('PORT     STATE SERVICE VERSION\n22/tcp   open  ssh     OpenSSH 8.9p1\n80/tcp   open  http    Apache 2.4.52', { kind: 'out' }))),

    sec('Pola', h('div', { style: { maxWidth: '420px', display: 'grid', gap: '12px' } },
      h('label', { class: 'field' }, 'Twoja odpowiedź', h('input', { type: 'text', placeholder: 'np. -sV' })),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', class: 'chk', checked: true }), 'Krok z listy (odhaczony)'),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', class: 'switch', checked: true }), 'Przełącznik'))),
  ));
}
