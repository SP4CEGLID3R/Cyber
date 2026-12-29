// Scenariusz testu zgodności: ten sam ciąg żądań dla serwera Pythona i logiki JS.
const G = (url, save) => ({ req: ['GET', url, null], ...(save ? { save } : {}) });
const P = (url, body, save) => ({ req: ['POST', url, body], ...(save ? { save } : {}) });
const U = (url, body, save) => ({ req: ['PUT', url, body], ...(save ? { save } : {}) });
const X = (url) => ({ req: ['DELETE', url, null] });
const T = (iso) => ({ clock: iso });
const N = (path, content) => ({ note: path, content });

const read = [
  G('/api/ping'), G('/api/summary'), G('/api/meta'), G('/api/today'), G('/api/course'),
  G('/api/day/t0-d1', { a0: 'day.steps.0.id', a1: 'day.steps.1.id', a2: 'day.steps.2.id', a3: 'day.steps.3.id', a4: 'day.steps.4.id', a5: 'day.steps.5.id' }),
  G('/api/day/t1-pon'), G('/api/day/t5-sob'), G('/api/day/t30-pt'), G('/api/day/t30-wt'), G('/api/day/t30-ndz'), G('/api/day/t31-ndz'), G('/api/day/t5-pt'), G('/api/day/t17-pt'), G('/api/day/ai66-ndz'), G('/api/day/nope'),
  G('/api/plan'), G('/api/hints?day_type=lab&topic=Linux%20nawigacja%20i%20pliki'), G('/api/hints?day_type=notatki&topic=x'),
  { ...G('/api/plan/template-week?num=99&topic=Nowy'), normIds: true }, { ...G('/api/plan/template-day?weekday=sob&type=maszyna&topic=AD'), normIds: true },
  G('/api/plan/template-day?type=zly'),
  G('/api/reference'), G('/api/cheatsheet/t1'), G('/api/cheatsheet/t5'), G('/api/cheatsheet/t40'), G('/api/cheatsheet/zly'),
  G('/api/questions/t1-pon', { q0: 'questions.0.id', q1: 'questions.1.id', q2: 'questions.2.id', q3: 'questions.3.id', q4: 'questions.4.id', q5: 'questions.5.id', qlast: 'questions.-1.id' }),
  G('/api/questions/week/t1'), G('/api/questions/t0-d1', { z0: 'questions.0.id', z1: 'questions.1.id', z2: 'questions.2.id' }),
  G('/api/days/list'), G('/api/badges'), G('/api/stats'), G('/api/mastery'), G('/api/reviews'), G('/api/portfolio'),
  G('/api/settings'), G('/api/time'), G('/api/timer'), G('/api/lesson/t1-pon'), G('/api/lesson/t0-d1'), G('/api/lesson/t9-pt'),
  G('/api/quiz'), G('/api/notes/tree'), G('/api/export/markdown'), G('/api/practice?day=t1-pon'), G('/api/practice'),
];

const mutate = [
  P('/api/steps/{a0}', { done: true }), P('/api/steps/{a1}', { done: true }), P('/api/steps/{a2}', { done: true }),
  P('/api/steps/{a3}', { done: true }), P('/api/steps/{a4}', { done: true }), P('/api/steps/{a5}', { done: true }),
  G('/api/summary'), P('/api/steps/{a1}', { done: false }), P('/api/steps/{a1}', { done: true }), P('/api/steps/zly', { done: true }),
  P('/api/steps/t1-pon-k2/what', { what: 'Bandit 0–3' }), U('/api/lesson-pos/t1-pon', { pos: 3, total: 9 }), U('/api/lesson-pos/t1-pon', { pos: 'x' }),
  P('/api/days/t1-pon', { done: true }), P('/api/days/zly', { done: true }), P('/api/exam/e0-q1', { done: true }), P('/api/exam/zly', { done: 1 }),
  G('/api/today'), G('/api/course'),
  // timer: sesja
  P('/api/timer/start', { mode: 'session', day_id: 't1-wt' }), P('/api/timer/start', { mode: 'session' }),
  T('2026-12-15T09:03:00+01:00'), G('/api/timer'), P('/api/timer/pause'), T('2026-12-15T09:13:00+01:00'), P('/api/timer/resume'),
  T('2026-12-15T09:50:00+01:00'), P('/api/timer/sync'), P('/api/timer/advance'), T('2026-12-15T09:52:00+01:00'), P('/api/timer/stop'),
  P('/api/timer/stop'), P('/api/timer/start', { mode: 'free', topic: 'nmap' }), T('2026-12-15T23:30:00+01:00'), P('/api/timer/stop'),
  P('/api/timer/start', { mode: 'zly' }), P('/api/timer/start', { mode: 'session', day_id: 't0-d1', start_step: 99 }),
  T('2026-12-16T06:10:00+01:00'), G('/api/timer'), P('/api/timer/stop'),
  // wpisy czasu
  P('/api/time', { minutes: 25, start: '2026-12-14T18:00:00+01:00', day_id: 't1-sr', note: 'ręcznie' }, { e1: 'entry.id' }),
  P('/api/time', { minutes: 0 }), P('/api/time', { minutes: 'abc' }), P('/api/time', { minutes: 130.5, topic: 'maraton' }),
  U('/api/time/{e1}', { minutes: 40, day_id: '', topic: 'zmiana' }), U('/api/time/{e1}', { minutes: -1 }), G('/api/time?limit=2'),
  G('/api/stats'), X('/api/time/{e1}'), X('/api/time/zly'),
  // dziennik i notatki
  P('/api/journal', { did: 'Bandit', learned: 'ls -la', hard: '', next: 'Bandit 5', day_id: 't1-pon' }), P('/api/journal', {}),
  P('/api/notes/new', { template: 'writeup', title: 'HTB Lame' }, { w1: 'path' }), P('/api/notes/new', { template: 'pojecie', title: 'SUID', plan_day: 't1-wt' }),
  P('/api/notes/new', { title: 'Luźna', folder: '' }), P('/api/notes/new', { title: 'HTB Lame', template: 'writeup' }),
  G('/api/notes/tree'), G('/api/notes/file?path={w1}'), G('/api/notes/file?path=../x.md'), G('/api/notes/file?path=nie.md'),
  U('/api/notes/file', { path: '{w1}', content: '# Lame\n\n#htb #smb/samba nmap `#nie` \n\n```\n#kod\n```\nflaga user' }),
  U('/api/notes/file', { path: 'x.txt', content: 'a' }),
  G('/api/notes/search?q=lame'), G('/api/notes/search?q=%23smb'), G('/api/notes/search?q=nmap%20flaga'), G('/api/notes/tags'),
  P('/api/notes/link', { path: '{w1}', day_id: 't1-sob' }), P('/api/notes/link', { path: '{w1}', day_id: 'zly' }), G('/api/notes/for-day/t1-sob'),
  P('/api/notes/folder', { path: '50-Inne/Pod' }), P('/api/notes/rename', { old: '{w1}', new: '50-Inne/Lame' }),
  P('/api/notes/rename', { old: 'nie.md', new: 'a' }), P('/api/notes/delete', { path: '50-Inne/Lame.md' }), P('/api/notes/delete', { path: '50-Inne/Lame.md' }),
  G('/api/notes/tree'),
  N('10-Pojecia/Obsidian.md', '---\ntags:\n  - lekcja\n  - obsidian\nplan_day: t1-pt\n---\n\n## Zanotuj\n\n### Coś\n\nmoja odpowiedź\n'),
  // lekcja, pytania, odpowiedzi
  G('/api/lesson-note/t1-pon'), U('/api/lesson-note/t1-pon', { body: '' }), U('/api/lesson-note/t1-pon', { body: 'Moje notatki z lekcji.\n' }, { ln: 'path' }),
  U('/api/lesson-note/t1-pon', { body: 'Druga wersja.', path: '{ln}' }), G('/api/lesson-note/t1-pon'), U('/api/lesson-note/zly', { body: 'x' }),
  P('/api/answers', { day_id: 't1-pon', qid: '{q0}', grade: 'ok', text: 'pwd' }), P('/api/answers', { day_id: 't1-pon', qid: '{q1}', grade: 'partial', text: 'Coś tam swoimi słowami, dość długie zdanie.' }),
  P('/api/answers', { day_id: 't1-pon', qid: '{q2}', grade: 'wrong' }), P('/api/answers', { day_id: 't1-pon', qid: '{qlast}', grade: 'note', text: 'Moja własna notatka o tym, co robi ten punkt.' }),
  P('/api/answers', { day_id: 't1-pon', qid: '{qlast}', grade: 'note', text: '' }), P('/api/answers', { day_id: 't1-pon', qid: '{q0}', grade: 'zle' }),
  P('/api/answers', { day_id: 't1-pon', qid: 'zly', grade: 'ok' }), P('/api/answers', { day_id: 't1-pon', qid: '{q0}', grade: 'ok' }),
  P('/api/answers', { day_id: 't0-d1', qid: '{z0}', grade: 'ok', text: 'odp' }), P('/api/answers', { day_id: 't0-d1', qid: '{z1}', grade: 'note', text: 'Krótko' }),
  G('/api/questions/t1-pon'), G('/api/questions/week/t1'), G('/api/lesson-note/t1-pon'), G('/api/notes/file?path={ln}'),
  // powtórki
  G('/api/reviews'), G('/api/reviews?limit=3&week=t1'), P('/api/reviews/{q3}', { rating: 3, day_id: 't1-pon' }), P('/api/reviews/{q4}', { rating: 1, day_id: 't1-pon', ctx: 'cwiczenie' }),
  P('/api/reviews/{q0}', { rating: 5 }), P('/api/reviews/{q0}', { rating: 'x' }), P('/api/reviews/zly', { rating: 2, day_id: 't1-pon' }),
  T('2026-12-16T06:25:00+01:00'), G('/api/reviews'), P('/api/reviews/{q4}', { rating: 2 }),
  T('2026-12-19T20:00:00+01:00'), G('/api/reviews'), P('/api/reviews/{q0}', { rating: 4 }), P('/api/reviews/{q3}', { rating: 1 }),
  G('/api/practice?day=t1-pon'), G('/api/practice?week=t1&limit=5'), G('/api/practice?week=zly'), G('/api/mastery'), G('/api/today'),
  G('/api/summary'), G('/api/course'), G('/api/badges'),
  // przed snem i rano (doba nauki od 4:00)
  T('2026-12-19T21:30:00+01:00'), G('/api/today'), G('/api/sleep'), G('/api/sleep/evening', { s0: 'items.0.id', d0: 'items.0.day_id', s1: 'items.1.id', d1: 'items.1.day_id' }),
  P('/api/sleep/evening', { qid: '{s0}', day_id: '{d0}', ok: false }), P('/api/sleep/evening', { qid: '{s0}', day_id: '{d0}', ok: true }),
  T('2026-12-20T00:40:00+01:00'), P('/api/sleep/evening', { qid: '{s1}', day_id: '{d1}', ok: 1 }), P('/api/sleep/evening', { qid: 'zly', day_id: 't1-pon', ok: true }),
  P('/api/sleep/evening', { qid: 'zap-t1-pon', day_id: 't1-pon', ok: true }), G('/api/sleep/evening'), G('/api/today'),
  P('/api/sleep/evening', { done: true, todo: '  Zadzwonić do dentysty\nkupić kabel  ' }), G('/api/sleep/evening'), G('/api/today'), G('/api/sleep/morning'),
  P('/api/sleep/morning', { qid: '{s0}', rating: 3 }),
  T('2026-12-20T07:15:00+01:00'), G('/api/today'), G('/api/sleep'), G('/api/sleep/morning'), P('/api/sleep/morning', { qid: '{s0}', rating: 'x' }), P('/api/sleep/morning', { qid: 'zly', rating: 3 }),
  P('/api/sleep/morning', { qid: '{s0}', rating: 1 }), P('/api/sleep/morning', { qid: '{s0}', rating: 3 }), P('/api/sleep/morning', { qid: 'zap-t1-pon', rating: 4 }),
  G('/api/sleep/morning'), P('/api/sleep/morning', { qid: '{s1}', rating: 3 }), G('/api/sleep/morning'), G('/api/today'), G('/api/sleep'), G('/api/summary'), G('/api/mastery'),
  T('2026-12-20T22:00:00+01:00'), G('/api/sleep/evening'), G('/api/today'), T('2026-12-21T22:00:00+01:00'), G('/api/sleep/evening'), G('/api/today'),
  U('/api/settings', { evening_from: 3 }), U('/api/settings', { evening_from: 'x' }), U('/api/settings', { evening_from: 0 }), G('/api/today'), U('/api/settings', { evening_from: 22 }),
  // ustawienia i pauza
  U('/api/settings', { font_size: 30, min_days_per_week: 0, new_cards_per_day: 3, daily_goal_minutes: 5, theme: 'light', lesson_view: { read: 'list', lab: 'zly' }, exam_dates: { secplus: '2027-06-01', pnpt: '', zly: '2027-01-01' } }),
  U('/api/settings', { font_size: 'abc' }), U('/api/settings', { exam_dates: { secplus: '2027-13-01' } }), U('/api/settings', { vault_path: ' ', sounds: 0, show_streak: false }),
  G('/api/settings'), G('/api/course'), G('/api/today'), P('/api/pause', { on: true }), T('2026-12-29T10:00:00+01:00'), P('/api/pause', { on: false }), G('/api/summary'), G('/api/mastery'),
  // portfolio
  U('/api/portfolio', { items: [{ id: 'p1', title: 'README', status: 'done', link: 'https://github.com', date: '2026-12-29T00' }, { title: 'Nowy', status: 'zly' }, 5] }),
  U('/api/portfolio', { items: 'x' }), G('/api/badges'),
  // lekcja własna
  U('/api/lesson/t2-pon', { markdown: 'cel: Test\n\n### Blok 1\n1. Zrób `nmap -sV 10.0.0.1`\n   ciąg dalszy\n\n### Źródła\n- film: Film 💰 | https://example.com\n- Coś: tytuł | https://e.com\n\n### Zanotuj\n- Pytanie A\n\n### Podpowiedzi\n- Blok 1\n  - kierunek: patrz\n  - komenda: `ls`\n\n### Pytania\n- zamknięte: Ile?\n  - jeden *\n  - dwa\n  - po: Blok 1\n- komenda: Lista plików?\n  - odpowiedź: ls -la\n  - akceptuj: ls -al || `ls -l -a`\n- zadanie: Port?\n  - odpowiedź: 22\n  - kod: |\n      PORT 22/tcp open\n      ok\n' }),
  U('/api/lesson/t2-wt', { markdown: 'tekst poza sekcją' }), U('/api/lesson/t2-sr', { markdown: '### Pytania\n- zamknięte: X\n  - a\n  - b\n' }),
  G('/api/lesson/t2-pon'), G('/api/day/t2-pon', { c0: 'questions.0.id', c1: 'questions.1.id', c2: 'questions.2.id' }), G('/api/cheatsheet/t2'),
  P('/api/days/t2-pon', { done: true }),
  P('/api/answers', { day_id: 't2-pon', qid: '{c2}', grade: 'ok', text: '"22"' }), P('/api/answers', { day_id: 't2-pon', qid: '{c2}', grade: 'ok', text: '23' }),
  U('/api/lesson/t2-pon', { markdown: '' }), G('/api/lesson/t2-pon'),
  P('/api/notes/from-lesson', { day_id: 't3-pon' }), P('/api/notes/from-lesson', { day_id: 't0-d1' }), P('/api/notes/from-lesson', { day_id: 'zly' }),
  G('/api/quiz'), G('/api/reviews'),
  // import
  P('/api/import/markdown', { text: '## Tydzień 3: Nowy temat\nUmiem po tygodniu: coś\n### Pon — LAB nowy\n- [x] Rozgrzewka (5 min)\n- [ ] Blok 1 czytaj https://example.com/a (25 min) {zadanie}\n  co robię: czytam\n  notatka: uwaga\n### Pt: NOTATKI\n- [ ] Quiz [Link](https://q.com) (15,5 min)\n## Tydzień 200\n### Sob\n- [ ] Coś\n', apply: false }),
  P('/api/import/markdown', { text: '## Tydzień 3: Nowy temat\n### Pon — LAB nowy\n- [x] Rozgrzewka (5 min)\n- [ ] Blok 1 (25 min)\n## Tydzień 200\n### Sob\n- [ ] Coś\n', apply: true }),
  P('/api/import/markdown', { text: 'bez tygodni' }), P('/api/import/markdown', { text: '## Tydzień 1\n### Xyz\n- [ ] a' }),
  P('/api/import/json', { data: '{"num": 4, "title": "J", "days": [{"weekday": "wtorek", "steps": ["Blok 1 (20 min)", {"text": "Dziennik", "minutes": "5", "done": true}]}]}', apply: true }),
  P('/api/import/json', { data: '{zly' }), P('/api/import/json', { data: [] }), P('/api/import/json', { data: { weeks: [{ title: 'bez num' }] } }),
  G('/api/day/t3-pon'), G('/api/course'), G('/api/summary'), G('/api/export/markdown'),
  // powrót po przerwie: powitanie, potem runda 15 ocen → główną kartą przestają być powtórki, choć zaległe zostały
  T('2027-02-20T18:00:00+01:00'), G('/api/today'), G('/api/reviews'),
  ...Array.from({ length: 15 }, () => P('/api/reviews/{q0}', { rating: 3 })), G('/api/today'), G('/api/summary'),
  P('/api/import/json', { data: { stages: [{ id: 'e0', num: 0, title: 'Mini', weeks: [{ id: 'w1', num: 1, title: 'Linux nawigacja i pliki', days: [{ id: 'd1', weekday: 'pon', type: 'lab', steps: [{ id: 's1', text: 'Blok 1', minutes: '7.0' }] }] }] }] }, apply: false }),
  P('/api/import/json', { data: { stages: [{ id: 'e0', num: 0, title: 'Mini', weeks: [{ id: 'w1', num: 1, title: 'Linux nawigacja i pliki', days: [{ id: 'd1', weekday: 'pon', type: 'lab', steps: [{ id: 's1', text: 'Blok 1', minutes: 7 }, { text: 'bez id' }] }] }] }] }, apply: true }),
  G('/api/summary'), G('/api/today'), G('/api/course'), G('/api/mastery'), G('/api/stats'), G('/api/plan'), G('/api/export/json'),
];

export default {
  clock: '2026-12-15T09:00:00+01:00',
  rng: [0.5, 0.05, 0.3, 0.9, 0.1, 0.97, 0.01, 0.6, 0.11, 0.02, 0.8, 0.4],
  steps: [...read, ...mutate],
};
