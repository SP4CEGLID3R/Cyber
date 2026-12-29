// Ekran „Powtórki”: ile jest na dziś, ile to potrwa, jedna akcja główna „Zacznij”.
// Zaległości spokojnie („zacznijmy od 15”), filtr po tygodniu, prognoza na 7 dni i limit nowych pytań dziennie.
import { GET, PUT, state } from '../api.js';
import { toastError } from '../fx.js';
import { h } from '../util.js';

const ROUND = 15;
const SEC_PER_CARD = 20;
const DAY_NAMES = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];

const n2 = (n, one, few, many) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
const src = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

/** Przed snem i rano: dwa przyciski, ile pamiętasz po śnie, pora podpowiedzi i skąd to wiadomo. */
async function sleepSection() {
  let s;
  try { s = await GET('/api/sleep'); } catch (_) { return h('span'); }
  const from = h('select', { class: 'rv-num rv-from', 'aria-label': 'Od której podpowiadać powtórkę przed snem' },
    [[0, 'nie podpowiadaj'], ...[17, 18, 19, 20, 21, 22, 23].map((x) => [x, `${x}:00`])].map(([v, t]) => h('option', { value: v, selected: v === s.from }, t)));
  const saved = h('span', { class: 'tiny muted', 'aria-live': 'polite' });
  from.addEventListener('change', async () => {
    try { await PUT('/api/settings', { evening_from: Number(from.value) }); saved.textContent = ' zapisano ✓'; } catch (e) { toastError(e.message); }
  });
  const hist = s.history;
  return h('section', { class: 'rv-sec rv-sleep' }, h('h2', { class: 'fx-h2' }, 'Przed snem i rano'),
    h('p', {}, 'Wieczorem do 5 pytań z dzisiaj, rano te same. Po ~2 minuty.'),
    h('div', { class: 'tc-actions' },
      h('a', { class: `btn ${s.morning.count ? 'ghost' : ''}`, href: '#/sen' }, s.evening.done ? '🌙 Przed snem ✓' : '🌙 Przed snem'),
      s.morning.count ? h('a', { class: 'btn solid', href: '#/sen?pora=rano' }, `☀️ Rano (${s.morning.count})`)
        : h('span', { class: 'small muted' }, s.morning.total ? `☀️ Rano zrobione: ${s.morning.morning} z ${s.morning.total}` : '☀️ Rano: pojawi się po wieczornej powtórce')),
    hist.nights ? h('p', { class: 'small muted' }, `Po śnie pamiętasz ${hist.morning} z ${hist.total} (${hist.nights} ${n2(hist.nights, 'noc', 'noce', 'nocy')}).`) : null,
    h('p', {}, h('label', {}, 'Podpowiadaj na „Dziś” od: ', from), saved),
    h('details', { class: 'fx-fold rv-how' }, h('summary', {}, 'Dlaczego tak'),
      h('ul', {},
        h('li', {}, 'Sen między dwiema sesjami pomaga. W badaniu osoby, które spały między nauką a powtórką, po 12 godzinach pamiętały ok. 10 z 16 słówek, a bez snu 7,5. Do opanowania reszty wystarczyło im o połowę mniej prób. ',
          src('https://www.psychologicalscience.org/news/releases/sleep-makes-relearning-faster-and-longer-lasting.html', 'Mazza i in., 2016')),
        h('li', {}, 'Najwięcej daje sen niedługo po nauce, dlatego wieczorem są pytania z dzisiaj. ', src('https://pmc.ncbi.nlm.nih.gov/articles/PMC3310860/', 'Payne i in., 2012')),
        h('li', {}, 'Odpowiedź widzisz od razu. Przy odpytywaniu bez podania odpowiedzi sen nie dawał tej korzyści. ',
          src('https://baeuml.app.uni-regensburg.de/paper/papers_open/JEPLMC_sleep.pdf', 'Abel i in., 2019')),
        h('li', {}, 'Lista spraw na jutro pomaga szybciej zasnąć: w badaniu o ok. 9 minut. ', src('https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411/', 'Scullin i in., 2018')),
        h('li', {}, 'To dodatek, nie zamiennik. Najwięcej robią zwykłe powtórki i wystarczająca ilość snu, więc nie zarywaj dla tego nocy.'),
        h('li', {}, 'Wieczorne odpowiedzi nie zmieniają terminów powtórek. Liczy się dopiero ocena rano, bo pokazuje, co zostało po śnie.'))));
}

export async function render(root, params) {
  const week = params.get('week') || '';
  let data;
  try { data = await GET(`/api/reviews?limit=1${week ? `&week=${encodeURIComponent(week)}` : ''}`); } catch (e) {
    root.append(h('div', { class: 'empty' }, `Nie udało się wczytać powtórek: ${e.message}`));
    return null;
  }
  const page = h('div', { class: 'reviews-page' });
  root.append(page);
  const total = data.total;
  const n = Math.min(total, ROUND);
  const minutes = Math.max(1, Math.round((n * SEC_PER_CARD) / 60));
  const startHref = `#/powtorka?limit=${ROUND}${week ? `&week=${encodeURIComponent(week)}` : ''}`;

  page.append(h('h1', { class: 'view-title' }, 'Powtórki'));
  const hero = h('section', { class: 'today-card rv-hero' });
  if (total) {
    hero.append(h('div', { class: 'tc-meta' }, [data.due ? `${data.due} do powtórzenia` : null, data.new ? `${data.new} nowe` : null].filter(Boolean).join(' · ')),
      h('h2', { class: 'tc-title' }, `Powtórki na dziś: ${total}`),
      h('p', { class: 'tc-goal' }, total > ROUND
        ? `Masz ${total} powtórek — zacznijmy od ${ROUND} (~${minutes} min). Resztę zrobisz w kolejnej rundzie albo jutro; nic nie przepada.`
        : `~${minutes} min. Pytania z różnych lekcji są przemieszane — tak lepiej zapamiętujesz.`),
      h('div', { class: 'tc-actions' }, h('a', { class: 'btn huge solid', href: startHref }, `Zacznij powtórki (${n}) →`)));
  } else {
    const tomorrow = data.forecast[1] ? data.forecast[1].count : 0;
    hero.append(h('h2', { class: 'tc-title' }, data.cards ? 'Na dziś wszystko powtórzone ✓' : 'Nie masz jeszcze powtórek'),
      h('p', { class: 'tc-goal' }, data.cards
        ? `${tomorrow ? `Jutro: ${tomorrow}. ` : ''}Pytania wracają wtedy, gdy zaczynasz je zapominać.`
        : 'Ukończ pierwszą lekcję i jej utrwalenie — każda odpowiedź trafi tutaj, a algorytm zaplanuje, kiedy ją powtórzyć.'),
      h('div', { class: 'tc-actions' }, h('a', { class: 'btn solid', href: '#/dzis' }, 'Wróć do „Dziś”')));
  }
  page.append(hero);
  page.append(await sleepSection());

  // filtr po tygodniu (module)
  if (data.weeks.length > 1 || week) {
    const sel = h('select', { 'aria-label': 'Powtórki z tygodnia', onChange: () => { location.hash = sel.value ? `#/powtorki?week=${encodeURIComponent(sel.value)}` : '#/powtorki'; } },
      h('option', { value: '' }, 'Wszystkie tygodnie (przemieszane)'),
      data.weeks.map((w) => h('option', { value: w.id, selected: w.id === week }, `Tydzień ${w.num}: ${w.title} (${w.due})`)));
    page.append(h('div', { class: 'rv-filter' }, h('label', {}, 'Tylko z tygodnia: ', sel)));
  }

  // prognoza 7 dni
  if (data.forecast[0]) data.forecast[0].count = Math.max(data.forecast[0].count, total); // dziś = zaległe + nowe
  const max = Math.max(1, ...data.forecast.map((f) => f.count));
  page.append(h('section', { class: 'rv-sec' }, h('h2', { class: 'fx-h2' }, 'Najbliższe 7 dni'),
    h('ol', { class: 'rv-forecast', 'aria-label': 'Liczba powtórek w kolejnych dniach' }, data.forecast.map((f, i) => {
      const d = new Date(`${f.date}T12:00:00`);
      const label = i === 0 ? 'dziś' : i === 1 ? 'jutro' : DAY_NAMES[d.getDay()];
      return h('li', { title: `${f.date}: ${f.count}` }, h('span', { class: 'rv-n' }, String(f.count)),
        h('span', { class: 'rv-bar' }, h('span', { style: { height: `${(f.count / max) * 100}%` } })), h('span', { class: 'rv-d' }, label));
    }))));

  // limit nowych pytań
  const s = state.summary.settings || {};
  const inp = h('input', { type: 'number', min: 0, max: 50, value: s.new_cards_per_day ?? 10, class: 'rv-num', 'aria-label': 'Nowe pytania dziennie' });
  const saved = h('span', { class: 'tiny muted', 'aria-live': 'polite' });
  inp.addEventListener('change', async () => {
    try { await PUT('/api/settings', { new_cards_per_day: Number(inp.value) }); saved.textContent = 'zapisano ✓'; } catch (e) { toastError(e.message); }
  });
  page.append(h('section', { class: 'rv-sec' }, h('h2', { class: 'fx-h2' }, 'Ustawienia'),
    h('p', {}, h('label', {}, 'Nowe pytania dziennie (z ukończonych lekcji): ', inp), ' ', saved),
    h('p', { class: 'small muted' }, `Dziś możesz jeszcze dostać ${data.new_left} nowych. Pytania, na które odpowiedziałeś w utrwaleniu, są w powtórkach od razu i nie liczą się do limitu.`)));

  page.append(h('details', { class: 'fx-fold rv-how' }, h('summary', {}, 'Jak to działa'),
    h('ul', {},
      h('li', {}, 'Po odsłonięciu odpowiedzi oceniasz, jak dobrze pamiętałeś: 1 Nie pamiętam · 2 Trudne · 3 Dobrze · 4 Łatwo. Przy każdym przycisku widać, kiedy pytanie wróci.'),
      h('li', {}, 'Termin liczy algorytm FSRS: pytanie wraca mniej więcej wtedy, gdy szansa, że je pamiętasz, spada do 90%. Im lepiej pamiętasz, tym dłuższe przerwy.'),
      h('li', {}, '„Nie pamiętam” wraca jeszcze w tej samej sesji. Błędne odpowiedzi z lekcji i utrwalenia trafiają tu automatycznie.'),
      h('li', {}, 'Rozgrzewka na początku lekcji to krótka sesja powtórek (do 10 pytań).'))));
  return null;
}
