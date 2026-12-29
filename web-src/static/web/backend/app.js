// Port cyberquest/server.py: te same adresy /api/... i te same odpowiedzi, ale bez serwera —
// wywoływane z api.js przez globalThis.CQ_BACKEND.handle(method, url, body).
import * as courseMod from './course.js';
import { D } from './data.js';
import * as imp from './importer.js';
import * as L from './lessons.js';
import * as logic from './logic.js';
import * as mastery from './mastery.js';
import { DT, HTTPError, deepcopy, hexId, isValidDate, pyInt, pyFloat, splitlines, strip, truthy } from './py.js';
import * as Q from './questions.js';
import * as sleep from './sleep.js';
import * as srs from './srs.js';
import * as timer from './timer.js';
import { NotesFS, Vault, VaultError, dumpFrontmatter, extractTags, parseFrontmatter } from './vault.js';

const QUIZ_PROMPT = 'Odpytaj mnie z tych notatek: 5 pytań, po jednym, czekaj na moją odpowiedź.';
const QUIZ_MAX_CHARS = 60000;
const FILES = ['plan.json', 'progress.json', 'time_log.json', 'settings.json'];
const KEY_OF = { 'plan.json': 'plan', 'progress.json': 'progress', 'time_log.json': 'timelog', 'settings.json': 'settings' };

const E404 = (msg) => new HTTPError(404, msg);
const E400 = (msg) => new HTTPError(400, msg);
const sliceCp = (s, n) => Array.from(String(s)).slice(0, n).join('');
const str = (v) => (v === null || v === undefined ? 'None' : typeof v === 'boolean' ? (v ? 'True' : 'False') : String(v));

// ------------------------------------------------------------- reference ----
function toolOf(cmd, flags) {
  cmd = strip(cmd).replace(/^\s*(?:\$|#|PS(?: [^>]*)?>|C:\\[^>]*>)\s+/u, '');
  let toks = cmd.split(/\s+/u).filter(Boolean);
  while (toks.length && toks[0] === 'sudo') toks = toks.slice(1);
  if (!toks.length) return null;
  const two = toks.slice(0, 2).join(' ');
  if (two in flags) return two;
  const name = toks[0].split('/').pop();
  for (const key of Object.keys(flags)) if (key !== '*' && key.toLowerCase() === name.toLowerCase()) return key;
  return null;
}
function commandsIn(texts, flags) {
  const out = [];
  for (const t of texts) {
    for (const m of String(t || '').matchAll(/`([^`\n]+)`/g)) {
      const c = strip(m[1]);
      if (c.includes(' ') && toolOf(c.split('|')[0], flags) && !out.includes(c)) out.push(c);
    }
  }
  return out;
}

export class Backend {
  /**
   * @param {object} o
   * @param {object} o.files  {'plan.json': obj|null, …} — dane z konta (null = brak pliku)
   * @param {NotesFS} o.notes  notatki
   * @param {(name: string, text: string) => void} o.persist  zapis pliku jako tekst JSON (po każdej zmianie)
   * @param {() => DT} [o.clock]
   * @param {{random: () => number}} [o.rng]
   * @param {string} [o.platform]
   */
  constructor({ files = {}, notes = new NotesFS(), persist = () => {}, clock = () => DT.now(), rng = logic.defaultRng, platform = 'web' }) {
    this.persistFn = persist;
    this.clock = clock;
    this.rng = rng;
    this.platform = platform;
    this.notesFS = notes;
    this.vaultObj = new Vault(notes);
    this.saved = {};
    this.queue = Promise.resolve();
    const init = {
      'plan.json': () => deepcopy(D.planDefault),
      'progress.json': () => logic.emptyProgress(),
      'time_log.json': () => logic.emptyTimelog(),
      'settings.json': () => logic.defaultSettings(),
    };
    for (const n of FILES) {
      const have = files[n];
      this[KEY_OF[n]] = have ? deepcopy(have) : init[n]();
      this.saved[n] = have ? JSON.stringify(have) : null;
    }
    this.normalize();
    for (const n of FILES) if (!files[n]) this.save(n);
    this.notices = imp.migratePlan(this.plan);
    if (this.notices.length) this.save('plan.json');
    this.routes = this.buildRoutes();
  }

  // ------------------------------------------------------------ dane ----
  save(...names) {
    for (const n of names) {
      const obj = this[KEY_OF[n]];
      const text = JSON.stringify(obj);
      this.saved[n] = text;
      this.persistFn(n, text); // tekst z chwili zapisu: późniejsze zmiany obiektu go nie ruszą
    }
  }

  // Jak właściwości w server.py: każdy odczyt pliku przechodzi przez ensure_*.
  normalize() {
    logic.ensureProgress(this.progress);
    if (!this.timelog.entries) this.timelog.entries = [];
    if (!('active' in this.timelog)) this.timelog.active = null;
    logic.ensureSettings(this.settings);
  }

  /** Bieżący stan pliku jako tekst (dla synchronizacji konta). */
  text(name) { return JSON.stringify(this[KEY_OF[name]]); }

  /** Podmiana danych po scaleniu ze zmianami z innej karty lub urządzenia. */
  replace(name, data) {
    this[KEY_OF[name]] = deepcopy(data);
    this.normalize();
    this.saved[name] = this.text(name);
  }

  rollback() {
    for (const n of FILES) if (this.saved[n] !== null) this[KEY_OF[n]] = JSON.parse(this.saved[n]);
    this.normalize();
  }

  now() { return this.clock(); }
  vault() { this.vaultObj.ensure(); return this.vaultObj; }
  xp() { return logic.xpBreakdown(this.plan, this.progress, this.timelog).total; }

  mutation(fn) {
    const beforeXp = this.xp();
    const beforeLevel = logic.levelInfo(beforeXp).level;
    const ctx = { events: {} };
    let ret;
    try { ret = fn(ctx); } catch (e) { this.rollback(); throw e; }
    const newBadges = logic.updateBadges(this.plan, this.progress, this.timelog, this.settings, this.now());
    if (newBadges.length) this.save('progress.json');
    const afterXp = this.xp();
    const lvl = logic.levelInfo(afterXp);
    Object.assign(ctx.events, { xp_gain: afterXp - beforeXp, level_up: lvl.level > beforeLevel ? lvl : null, new_badges: newBadges });
    return [ctx, ret];
  }

  summary() {
    const xp = logic.xpBreakdown(this.plan, this.progress, this.timelog);
    const td = logic.todayDay(this.plan, this.progress);
    return {
      xp: xp.total, level: logic.levelInfo(xp.total),
      streak: logic.streakInfo(this.progress, this.timelog, this.settings, this.now().date()),
      paused: truthy(this.settings.paused),
      next_step: logic.nextStepBanner(this.progress),
      today_id: td ? td[2].id : null,
      stage_color: td ? (td[0].color || '') : '',
      stage_num: td ? (td[0].num ?? null) : null,
      badges: Object.keys(this.progress.badges || {}).length, badges_total: D.C.BADGES.length,
      reviews: this.reviewCounts(),
      timer: timer.view(this.timelog, this.plan, this.now()),
      settings: this.settings,
    };
  }

  newCardCandidates(weekId = null) {
    const cards = this.progress.srs || {};
    const done = this.progress.days_done || {};
    const out = [];
    for (const [stage, week, day] of logic.iterDays(this.plan)) {
      if (!(day.id in done) || (weekId && week.id !== weekId)) continue;
      const lesson = L.lessonForDay(day, week);
      for (const q of Q.build(lesson, day.steps || [], day.id)) if (q.kind !== 'note' && !(q.id in cards)) out.push([q, stage, week, day]);
    }
    return out;
  }

  newCardsLeft() {
    const limit = Math.trunc(Number(this.settings.new_cards_per_day ?? srs.DEFAULT_NEW_PER_DAY));
    return Math.max(0, limit - srs.newIntroducedToday(this.progress, this.now()));
  }

  reviewCounts() {
    try {
      const due = srs.dueCards(this.progress, this.now()).length;
      const nw = Object.keys(this.progress.days_done || {}).length ? Math.min(this.newCardsLeft(), this.newCardCandidates().length) : 0;
      return { due, new: nw };
    } catch (_) { return { due: 0, new: 0 }; }
  }

  respond(ctx = null, extra = {}) {
    const out = { ok: true, ...extra, summary: this.summary() };
    if (ctx !== null) out.events = ctx.events;
    return out;
  }

  dayPayload(stage, week, day) {
    const prog = this.progress;
    const sd = prog.steps_done || {};
    const lesson = L.lessonForDay(day, week);
    const stepItems = lesson ? L.matchSections(lesson, day.steps || []) : {};
    const stepHints = {};
    for (const hnt of (lesson || {}).hints || []) {
      const sid = Q.stepForLabel(hnt.label, day.steps || []);
      if (sid) (stepHints[sid] = stepHints[sid] || []).push(...hnt.levels);
    }
    const steps = (day.steps || []).map((s) => {
      const items = stepItems[s.id] || [];
      const hint = items.length ? items[0].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split('`').join('') : imp.stepHint(day.type ?? '', week.title ?? '', s);
      return { ...s, done: s.id in sd, hint: sliceCp(hint, 220), lesson: items, hints: stepHints[s.id] || [], loot: (prog.loot || {})[s.id] ?? null };
    });
    const allDays = [...logic.iterDays(this.plan)].map((t) => t[2]);
    const idx = allDays.findIndex((d) => d.id === day.id);
    const index = idx >= 0 ? idx : 0;
    const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k] ?? null]));
    const dayRest = Object.fromEntries(Object.entries(day).filter(([k]) => k !== 'steps' && k !== 'lesson_md'));
    return {
      stage: pick(stage, ['id', 'num', 'title', 'color', 'boss']),
      week: { id: week.id, num: week.num ?? null, title: week.title ?? null, can_do: week.can_do ?? '',
        days: (week.days || []).map((d) => ({ id: d.id, weekday: d.weekday ?? null, type: d.type ?? null, title: d.title ?? null, done: d.id in prog.days_done })) },
      lesson,
      day: { ...dayRest, steps, done: day.id in prog.days_done, weekday_label: D.C.WEEKDAY_LABELS[day.weekday] ?? '',
        minutes: (day.steps || []).reduce((a, s) => a + (s.minutes || 0), 0), lesson_pos: (prog.lesson_pos || {})[day.id] ?? null },
      type_meta: D.C.DAY_TYPES[day.type] ?? { label: '', icon: '📌', color: '#888' },
      materials: [...(stage.materials || [])],
      always_materials: [...(this.plan.always_materials || [])],
      position: { index: index + 1, total: allDays.length },
      questions: Q.build(lesson, day.steps || [], day.id),
    };
  }

  // ---------------------------------------------------- obsługa żądań ----
  handle(method, url, body) {
    const run = () => this.dispatch(method, url, body);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async dispatch(method, url, body) {
    const u = new URL(url, 'http://cq.local');
    const path = u.pathname;
    for (const [m, re, fn] of this.routes) {
      if (m !== method.toUpperCase()) continue;
      const mm = re.exec(path);
      if (!mm) continue;
      const params = mm.slice(1).map(decodeURIComponent);
      try {
        const out = fn(params, u.searchParams, body ?? {});
        return out === undefined ? null : JSON.parse(JSON.stringify(out));
      } catch (e) {
        if (e instanceof HTTPError) throw e;
        if (e instanceof VaultError || e instanceof timer.TimerError || e instanceof imp.ImportError_) throw new HTTPError(400, e.message);
        throw e;
      }
    }
    throw new HTTPError(404, 'Not Found');
  }

  buildRoutes() {
    const A = this;
    const R = [];
    const add = (m, pattern, fn) => R.push([m, new RegExp(`^${pattern.replace(/\{[a-z_]+\}/g, '([^/]+)')}$`), fn]);
    const qInt = (q, k, def) => { const v = q.get(k); if (v === null) return def; try { return pyInt(v); } catch (_) { throw new HTTPError(422, `Nieprawidłowy parametr: ${k}`); } };
    const findDay = (id) => logic.findDay(A.plan, id);
    const findWeek = (wid) => {
      for (const s of A.plan.stages) for (const w of s.weeks || []) if (w.id === wid) return [s, w];
      return null;
    };

    // --------------------------------------------------------- ogólne ----
    add('GET', '/api/ping', () => ({ app: 'cyber-quest' }));
    add('GET', '/api/summary', () => { const out = A.summary(); out.notices = A.notices; A.notices = []; return out; });
    add('GET', '/api/meta', () => ({
      day_types: D.C.DAY_TYPES, step_types: D.C.STEP_TYPES, stage_colors: D.C.STAGE_COLORS, topic_ideas: D.C.TOPIC_IDEAS,
      weekday_labels: D.C.WEEKDAY_LABELS, templates: Object.fromEntries(Object.entries(D.C.TEMPLATES).map(([k, v]) => [k, v.label])),
      level_titles: D.C.LEVEL_TITLES, platform: A.platform,
      certs: D.C.CERTS.map((c) => ({ id: c.id, name: c.name, week: c.week })),
    }));
    add('GET', '/api/today', () => {
      const td = logic.todayDay(A.plan, A.progress);
      const summ = A.summary();
      const home = courseMod.home(A.plan, A.progress, A.timelog, A.settings, A.now(), summ.reviews, sleepState(A.now()));
      return { today: td ? A.dayPayload(...td) : null, summary: summ, home };
    });
    add('GET', '/api/course', () => {
      const td = logic.todayDay(A.plan, A.progress);
      const out = courseMod.course(A.plan, A.progress, td ? td[2].id : null);
      const p = courseMod.pace(A.plan, A.progress, A.now().date());
      out.pace = p;
      out.certs = courseMod.certs(A.plan, A.progress, A.settings, A.now().date(), p);
      out.market = D.C.META;
      return out;
    });
    add('GET', '/api/day/{day_id}', ([id]) => { const f = findDay(id); if (!f) throw E404('Nie ma takiego dnia'); return A.dayPayload(...f); });

    // ----------------------------------------------------------- plan ----
    add('GET', '/api/plan', () => {
      const p = A.progress;
      return { plan: A.plan, done: { steps: Object.keys(p.steps_done), days: Object.keys(p.days_done), exam: Object.keys(p.exam_done),
        bosses: Object.keys(p.bosses_defeated) } };
    });
    add('PUT', '/api/plan', (_, __, b) => {
      const plan = b.plan;
      imp.validatePlan(plan);
      const [ctx] = A.mutation(() => {
        A.plan = plan;
        A.save('plan.json');
        logic.cleanupProgress(plan, A.progress);
        A.save('progress.json');
      });
      return A.respond(ctx);
    });
    add('GET', '/api/plan/template-week', (_, q) => imp.templateWeek(qInt(q, 'num', 1), q.get('topic') ?? 'Nowy temat'));
    add('GET', '/api/plan/template-day', (_, q) => {
      const type = q.get('type') ?? 'lab';
      if (!(type in D.C.DAY_TYPES)) throw E400('Nieznany typ dnia');
      return imp.templateDay(q.get('weekday') ?? 'pon', type, q.get('topic') ?? '');
    });
    add('GET', '/api/hints', (_, q) => Object.fromEntries(D.C.STEP_TYPES.map((t) => [t, imp.stepHint(q.get('day_type') ?? 'lab', q.get('topic') ?? '', { type: t, text: t })])));
    add('POST', '/api/steps/{step_id}', ([sid], _, b) => {
      const [ctx] = A.mutation((c) => {
        let res;
        try { res = logic.setStepDone(A.plan, A.progress, sid, truthy(b.done), A.now(), A.rng); } catch (e) {
          if (e instanceof logic.KeyErr) throw E404('Nie ma takiego kroku');
          throw e;
        }
        A.save('progress.json');
        Object.assign(c.events, { loot: res.loot, day_completed: res.day_completed });
      });
      return A.respond(ctx);
    });
    add('POST', '/api/steps/{step_id}/what', ([sid], _, b) => {
      const f = logic.findStep(A.plan, sid);
      if (!f) throw E404('Nie ma takiego kroku');
      f[3].what = sliceCp(str(b.what ?? ''), 2000);
      A.save('plan.json');
      return { ok: true };
    });
    add('PUT', '/api/lesson-pos/{day_id}', ([id], _, b) => {
      let pos, total;
      try { pos = pyInt(b.pos ?? 0); total = pyInt(b.total ?? 0); } catch (_) { throw E400('pos i total muszą być liczbami'); }
      if (!findDay(id)) throw E404('Nie ma takiego dnia');
      (A.progress.lesson_pos = A.progress.lesson_pos || {})[id] = { pos: Math.max(0, pos), total: Math.max(0, total), at: A.now().iso() };
      A.save('progress.json');
      return { ok: true };
    });
    add('POST', '/api/days/{day_id}', ([id], _, b) => {
      const [ctx] = A.mutation((c) => {
        let completed;
        try { completed = logic.setDayDone(A.plan, A.progress, id, truthy(b.done), A.now()); } catch (e) {
          if (e instanceof logic.KeyErr) throw E404('Nie ma takiego dnia');
          throw e;
        }
        A.save('progress.json');
        c.events.day_completed = completed;
      });
      return A.respond(ctx);
    });
    add('POST', '/api/exam/{item_id}', ([id], _, b) => {
      const [ctx] = A.mutation((c) => {
        let res;
        try { res = logic.setExamDone(A.plan, A.progress, id, truthy(b.done), A.now()); } catch (e) {
          if (e instanceof logic.KeyErr) throw E404('Nie ma takiego punktu sprawdzianu');
          throw e;
        }
        A.save('progress.json');
        c.events.boss_defeated = res.boss_defeated;
      });
      return A.respond(ctx);
    });

    // ------------------------------------------------ import / eksport ----
    const applyImport = (parsed, apply) => {
      if (parsed.kind === 'plan') {
        const plan = imp.ensureIds(parsed.plan);
        imp.validatePlan(plan);
        const weeks = plan.stages.reduce((a, s) => a + (s.weeks || []).length, 0);
        const info = { kind: 'plan', result: [{ stages: plan.stages.length, weeks }] };
        if (apply) {
          const [ctx] = A.mutation(() => {
            A.plan = plan; A.save('plan.json');
            logic.cleanupProgress(plan, A.progress); A.save('progress.json');
          });
          return { ...A.respond(ctx), ...info, applied: true };
        }
        return { ...info, applied: false };
      }
      const res = imp.applyWeeks(A.plan, parsed.weeks);
      const info = { kind: 'weeks', result: res.summary };
      if (apply) {
        const [ctx] = A.mutation(() => {
          A.plan = res.plan; A.save('plan.json');
          for (const sid of res.done_steps) logic.setStepDone(res.plan, A.progress, sid, true, A.now(), A.rng);
          logic.cleanupProgress(res.plan, A.progress);
          A.save('progress.json');
        });
        return { ...A.respond(ctx), ...info, applied: true };
      }
      return { ...info, applied: false };
    };
    add('POST', '/api/import/markdown', (_, __, b) => applyImport({ kind: 'weeks', weeks: imp.parseMarkdown(str(b.text ?? '')) }, truthy(b.apply)));
    add('POST', '/api/import/json', (_, __, b) => {
      let data = b.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { throw E400(`Niepoprawny JSON: ${e.message}`); }
      }
      return applyImport(imp.parseJson(data), truthy(b.apply));
    });
    add('GET', '/api/export/markdown', () => imp.exportMarkdown(A.plan, A.progress));
    add('GET', '/api/export/json', () => A.plan);

    // ----------------------------------------------------------- pauza ----
    add('POST', '/api/pause', (_, __, b) => {
      const on = truthy(b.on);
      const [ctx] = A.mutation(() => {
        const s = A.settings, p = A.progress;
        const today = A.now().date();
        p.pauses = p.pauses || [];
        if (on && !s.paused) p.pauses.push({ start: today, end: null });
        else if (!on && s.paused) for (const pz of p.pauses) if (!pz.end) pz.end = today;
        s.paused = on;
        A.save('settings.json', 'progress.json');
      });
      return A.respond(ctx);
    });

    // -------------------------------------------------------- ustawienia ----
    add('GET', '/api/settings', () => ({ ...A.settings, vault_resolved: A.platform === 'web' ? 'Konto (chmura Firebase)' : 'vault', data_dir: A.platform === 'web' ? 'Konto (chmura Firebase)' : 'data', backups: [] }));
    add('PUT', '/api/settings', (_, __, b) => {
      const allowed = { sounds: 'bool', calm: 'bool', font_size: 'int', vault_path: 'str', notifications: 'bool', min_days_per_week: 'int',
        port: 'int', new_cards_per_day: 'int', daily_goal_minutes: 'int', show_streak: 'bool', evening_from: 'int' };
      const s = A.settings;
      const before = JSON.stringify(s);
      try {
        for (const [k, typ] of Object.entries(allowed)) {
          if (!(k in b)) continue;
          try { s[k] = typ === 'bool' ? truthy(b[k]) : typ === 'int' ? pyInt(b[k]) : str(b[k]); } catch (_) { throw E400(`Nieprawidłowa wartość: ${k}`); }
        }
        if (['dark', 'light', 'system'].includes(b.theme)) s.theme = b.theme;
        if (b.lesson_view && typeof b.lesson_view === 'object' && !Array.isArray(b.lesson_view)) {
          s.lesson_view = s.lesson_view || {};
          for (const [cat, v] of Object.entries(b.lesson_view)) if (['read', 'lab'].includes(cat) && ['seg', 'list'].includes(v)) s.lesson_view[cat] = v;
        }
        s.font_size = Math.max(16, Math.min(22, s.font_size));
        s.min_days_per_week = Math.max(1, Math.min(7, s.min_days_per_week));
        s.new_cards_per_day = Math.max(0, Math.min(50, pyInt(s.new_cards_per_day ?? srs.DEFAULT_NEW_PER_DAY)));
        s.daily_goal_minutes = Math.max(10, Math.min(600, pyInt(s.daily_goal_minutes || courseMod.DEFAULT_DAILY_GOAL)));
        s.evening_from = sleep.eveningFrom(s);
        if (b.exam_dates && typeof b.exam_dates === 'object' && !Array.isArray(b.exam_dates)) {
          s.exam_dates = s.exam_dates || {};
          const ids = new Set(D.C.CERTS.map((c) => c.id));
          for (const [cid, v0] of Object.entries(b.exam_dates)) {
            if (!ids.has(cid)) continue;
            const v = strip(str(v0 || ''));
            if (!v) { delete s.exam_dates[cid]; continue; }
            if (!isValidDate(v)) throw E400(`Nieprawidłowa data egzaminu: ${v}`);
            s.exam_dates[cid] = v;
          }
        }
        if (!strip(s.vault_path)) s.vault_path = './vault';
      } catch (e) {
        // Python zmienia ustawienia w pamięci przed walidacją; tu wycofujemy, żeby błąd nie zostawił połowy zmian
        Object.keys(s).forEach((k) => delete s[k]);
        Object.assign(s, JSON.parse(before));
        throw e;
      }
      A.save('settings.json');
      return { ...A.respond(), vault_resolved: A.platform === 'web' ? 'Konto (chmura Firebase)' : 'vault' };
    });

    // ----------------------------------------------------------- timer ----
    const timerEvents = (results) => ({
      completed_steps: results.filter((r) => r.completed).map((r) => r.completed.text),
      loot: (results.find((r) => r.step_result && r.step_result.loot) || { step_result: { loot: null } }).step_result.loot,
      day_completed: results.some((r) => r.step_result && r.step_result.day_completed),
      finished: results.some((r) => r.finished),
      entry: (results.find((r) => r.entry) || { entry: null }).entry,
    });
    const syncCtx = () => {
      const [ctx] = A.mutation((c) => {
        const results = timer.sync(A.timelog, A.plan, A.progress, A.now(), A.rng);
        if (results.length) A.save('time_log.json', 'progress.json');
        Object.assign(c.events, timerEvents(results));
      });
      return ctx;
    };
    const getTimer = () => { const ctx = syncCtx(); return { ...A.respond(ctx), timer: timer.view(A.timelog, A.plan, A.now()) }; };
    add('GET', '/api/timer', getTimer);
    add('POST', '/api/timer/sync', getTimer);
    add('POST', '/api/timer/start', (_, __, b) => {
      const [ctx] = A.mutation(() => {
        const mode = b.mode ?? 'session';
        let dayId = b.day_id;
        if (!dayId) { const td = logic.todayDay(A.plan, A.progress); dayId = td ? td[2].id : null; }
        timer.start(A.timelog, A.plan, mode, A.now(), dayId, str(b.topic ?? ''), b.start_step ?? null, A.progress);
        A.save('time_log.json');
      });
      return { ...A.respond(ctx), timer: timer.view(A.timelog, A.plan, A.now()) };
    });
    add('POST', '/api/timer/pause', () => { timer.pause(A.timelog, A.now()); A.save('time_log.json'); return { ...A.respond(), timer: timer.view(A.timelog, A.plan, A.now()) }; });
    add('POST', '/api/timer/resume', () => { timer.resume(A.timelog, A.now()); A.save('time_log.json'); return { ...A.respond(), timer: timer.view(A.timelog, A.plan, A.now()) }; });
    add('POST', '/api/timer/stop', () => {
      const [ctx] = A.mutation((c) => {
        const entry = timer.stop(A.timelog, A.now());
        A.save('time_log.json');
        c.events.entry = entry;
        c.events.finished = true;
      });
      return { ...A.respond(ctx), timer: timer.view(A.timelog, A.plan, A.now()) };
    });
    add('POST', '/api/timer/advance', () => {
      const [ctx] = A.mutation((c) => {
        const res = timer.advance(A.timelog, A.plan, A.progress, A.now(), false, A.rng);
        A.save('time_log.json', 'progress.json');
        Object.assign(c.events, timerEvents([res]));
      });
      return { ...A.respond(ctx), timer: timer.view(A.timelog, A.plan, A.now()) };
    });

    // ---------------------------------------------------- wpisy czasu ----
    add('GET', '/api/time', (_, q) => {
      const limit = qInt(q, 'limit', 200);
      const sorted = A.timelog.entries.map((e, i) => [e, i]).sort((a, b) => (a[0].start < b[0].start ? 1 : a[0].start > b[0].start ? -1 : a[1] - b[1])).map((x) => x[0]);
      return { entries: limit >= 0 ? sorted.slice(0, limit) : sorted.slice(0, limit) };
    });
    add('POST', '/api/time', (_, __, b) => {
      let entry;
      const [ctx] = A.mutation(() => {
        let minutes;
        try { minutes = pyFloat(b.minutes ?? 0); } catch (_) { throw E400('Nieprawidłowe minuty'); }
        if (minutes <= 0) throw E400('Podaj liczbę minut większą od zera');
        const start = b.start || A.now().add(-minutes * 60000).iso();
        entry = timer.addManualEntry(A.timelog, A.plan, start, minutes, b.day_id || '', b.topic || '', b.note || '');
        A.save('time_log.json');
      });
      return { ...A.respond(ctx), entry };
    });
    add('PUT', '/api/time/{entry_id}', ([id], _, b) => {
      let entry;
      const [ctx] = A.mutation(() => { entry = timer.updateEntry(A.timelog, A.plan, id, b); A.save('time_log.json'); });
      return { ...A.respond(ctx), entry };
    });
    add('DELETE', '/api/time/{entry_id}', ([id]) => {
      const [ctx] = A.mutation(() => { timer.deleteEntry(A.timelog, id); A.save('time_log.json'); });
      return A.respond(ctx);
    });

    // -------------------------------------------------------- dziennik ----
    add('POST', '/api/journal', (_, __, b) => {
      const fields = Object.fromEntries(['did', 'learned', 'hard', 'next'].map((k) => [k, strip(str(b[k] ?? ''))]));
      if (!Object.values(fields).some(Boolean)) throw E400('Wypełnij przynajmniej jedno pole');
      let path;
      const [ctx] = A.mutation(() => {
        const now = A.now();
        const dayId = b.day_id || '';
        const found = dayId ? findDay(dayId) : null;
        const title = found ? (found[2].title ?? '') : '';
        path = A.vault().writeJournal(fields, now.date(), title, dayId, now.iso().slice(11, 16));
        A.progress.journal.push({ date: now.date(), ts: now.iso(), day_id: dayId, next: fields.next, path });
        A.save('progress.json');
      });
      return { ...A.respond(ctx), path };
    });

    // -------------------------------------------------------- notatki ----
    const templates = () => Object.fromEntries(Object.entries(D.C.TEMPLATES).map(([k, t]) => [k, t.label]));
    add('GET', '/api/notes/tree', () => { const v = A.vault(); return { tree: v.tree(), root: A.platform === 'web' ? 'Konto' : 'vault', templates: templates() }; });
    add('GET', '/api/notes/file', (_, q) => A.vault().read(q.get('path') ?? ''));
    add('PUT', '/api/notes/file', (_, __, b) => A.vault().write(str(b.path ?? ''), str(b.content ?? '')));
    add('POST', '/api/notes/new', (_, __, b) => {
      const template = b.template || 'pusta';
      let res;
      const [ctx] = A.mutation(() => {
        res = A.vault().create(b.folder ?? null, str(b.title ?? ''), template, str(b.plan_day || ''), A.now().date());
        A.progress.notes_created.push({ path: res.path, ts: A.now().iso(), kind: template });
        A.save('progress.json');
      });
      return { ...A.respond(ctx), ...res };
    });
    // Eksport / import notatek (wersja web: notatki są na koncie, nie na dysku).
    add('GET', '/api/notes/export', () => A.vault().exportAll());
    add('POST', '/api/notes/import', (_, __, b) => {
      if (!Array.isArray(b.files)) throw E400('Brak plików do importu');
      const v = A.vault();
      for (const d of Array.isArray(b.dirs) ? b.dirs : []) { try { v.mkdir(str(d)); } catch (_) { /* ukryty folder — pomijamy */ } }
      return v.importNotes(b.files);
    });
    // Pełna kopia konta: pliki danych w tym samym formacie co data/*.json wersji lokalnej.
    add('GET', '/api/export/account', () => ({
      'plan.json': A.plan, 'progress.json': A.progress, 'time_log.json': A.timelog, 'settings.json': A.settings,
    }));
    // Wczytanie kopii (z wersji lokalnej albo z „Pełnej kopii”): zastępuje podane pliki danych.
    add('POST', '/api/account/restore', (_, __, b) => {
      const files = b.files && typeof b.files === 'object' ? b.files : {};
      const names = FILES.filter((n) => n in files);
      if (!names.length) throw E400('W kopii nie ma plików danych (plan.json, progress.json, time_log.json, settings.json)');
      for (const n of names) {
        const v = files[n];
        if (!v || typeof v !== 'object' || Array.isArray(v)) throw E400(`${n}: niepoprawny format`);
      }
      if ('plan.json' in files && !Array.isArray(files['plan.json'].stages)) throw E400('plan.json: brak listy etapów — to nie jest plan Cyber Quest');
      if ('time_log.json' in files && files['time_log.json'].entries !== undefined && !Array.isArray(files['time_log.json'].entries)) throw E400('time_log.json: niepoprawny format');
      let notices;
      try {
        for (const n of names) A[KEY_OF[n]] = deepcopy(files[n]);
        A.normalize();
        notices = imp.migratePlan(A.plan);
      } catch (e) { A.rollback(); throw E400(`Nie udało się wczytać kopii: ${e.message}`); }
      A.save(...FILES);
      return { ok: true, restored: names, notices, summary: A.summary() };
    });
    add('GET', '/api/lesson/{day_id}', ([id]) => {
      const f = findDay(id);
      if (!f) throw E404('Nie ma takiego dnia');
      const [, week, day] = f;
      const lesson = L.lessonForDay(day, week);
      const def = L.defaultLesson(Math.trunc(Number(week.num || 0)), week.title ?? '', day.weekday || '');
      const md = day.lesson_md || (lesson ? L.lessonToMarkdown(lesson)
        : 'cel: \n\n### Blok 1\n1. \n\n### Źródła\n\n### Zapamiętaj\n- \n\n### Zanotuj\n- \n');
      return { markdown: md, custom: Boolean(day.lesson_md), has_default: def !== null, lesson };
    });
    add('PUT', '/api/lesson/{day_id}', ([id], _, b) => {
      const md = str(b.markdown || '');
      const f = findDay(id);
      if (!f) throw E404('Nie ma takiego dnia');
      const day = f[2];
      if (strip(md)) {
        try { L.parseDayBody(splitlines(md), L.newDay()); } catch (e) {
          if (e instanceof L.LessonError) throw E400(`Błąd w lekcji: ${e.message}`);
          throw e;
        }
        day.lesson_md = md;
      } else delete day.lesson_md;
      A.save('plan.json');
      return { ok: true, custom: Boolean(strip(md)) };
    });
    add('POST', '/api/notes/from-lesson', (_, __, b) => {
      const dayId = str(b.day_id || '');
      const f = findDay(dayId);
      if (!f) throw E404('Nie ma takiego dnia');
      const [, week, day] = f;
      const lesson = L.lessonForDay(day, week);
      if (!lesson) throw E400('Ten dzień nie ma lekcji');
      const ltitle = lesson.title || day.title || '';
      const title = `T${str(week.num ?? null)} ${D.C.WEEKDAY_LABELS[day.weekday] ?? ''} — ${ltitle}`;
      const body = [`# ${ltitle}`, '', `> ${lesson.goal ?? ''}`, '', '## Zapamiętaj (moimi słowami)'];
      for (const r of lesson.remember || []) body.push(`- **${r}**`, '  - moimi słowami: ', '');
      body.push('## Zanotuj');
      for (const n of lesson.notes || []) body.push(`### ${n}`, '', '');
      body.push('## Komendy i przykłady', '', '```bash', '', '```', '', '## Źródła');
      for (const r of lesson.resources || []) body.push(`- [${r.title}](${r.url})`);
      body.push('', '## ❓ Do powtórki', '- ', '', `#T${str(week.num ?? null)}`);
      let res, content;
      const [ctx] = A.mutation(() => {
        const v = A.vault();
        const p = v.uniquePath('10-Pojecia', title);
        content = `${dumpFrontmatter({ tags: ['lekcja', `tydzien-${str(week.num ?? null)}`], plan_day: dayId, created: A.now().date() })}\n${body.join('\n')}\n`;
        res = v.write(p, content);
        A.progress.notes_created.push({ path: res.path, ts: A.now().iso(), kind: 'lekcja' });
        A.save('progress.json');
      });
      return { ...A.respond(ctx), path: res.path, content };
    });

    // ------------------------------------------- notatka w trybie lekcji ----
    const noteTarget = (dayId) => {
      const v = A.vault();
      const notes = v.notesForDays(new Set([dayId]));
      if (!notes.length) return null;
      let best = null, bestKey = null;
      for (const n of notes) {
        const key = [extractTags(n.content).map((t) => t.toLowerCase()).includes('lekcja') ? 1 : 0, v.mtime(n.path)];
        if (best === null || key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) { best = n; bestKey = key; }
      }
      return best;
    };
    const noteOpen = (dayId, week, day, create) => {
      const n = noteTarget(dayId);
      if (n) { const [fm, body] = parseFrontmatter(n.content); return [n.path, fm, body.replace(/^\n+/, ''), false]; }
      if (!create) return null;
      const v = A.vault();
      const lesson = L.lessonForDay(day, week) || {};
      const title = `T${str(week.num ?? null)} ${D.C.WEEKDAY_LABELS[day.weekday] ?? ''} — ${lesson.title || day.title || ''}`;
      const p = v.uniquePath('10-Pojecia', title);
      v.fs.mkdirs('10-Pojecia');
      const fm = { tags: ['lekcja', `tydzien-${str(week.num ?? null)}`], plan_day: dayId, created: A.now().date() };
      A.progress.notes_created.push({ path: p, ts: A.now().iso(), kind: 'lekcja' });
      return [p, fm, '', true];
    };
    add('GET', '/api/lesson-note/{day_id}', ([id]) => {
      if (!findDay(id)) throw E404('Nie ma takiego dnia');
      const n = noteTarget(id);
      if (!n) return { path: null, body: '' };
      const [, body] = parseFrontmatter(n.content);
      return { path: n.path, body: body.replace(/^\n+/, '') };
    });
    add('PUT', '/api/lesson-note/{day_id}', ([id], _, b) => {
      const body = str(b.body || '');
      let early = null, created = false, res;
      const [ctx] = A.mutation(() => {
        const f = findDay(id);
        if (!f) throw E404('Nie ma takiego dnia');
        const [, week, day] = f;
        const v = A.vault();
        let n = null;
        const hint = str(b.path || '');
        if (hint) {
          try { const cur = v.read(hint); if (cur.plan_day === id) n = { path: cur.path, content: cur.content }; } catch (_) { n = null; }
        }
        let fm, rel;
        if (n) { [fm] = parseFrontmatter(n.content); rel = n.path; } else {
          if (!strip(body) && !noteTarget(id)) { early = { ok: true, path: null, created: false }; return; }
          const [r, f2, , made] = noteOpen(id, week, day, true);
          rel = r; fm = f2;
          if (made) A.save('progress.json');
          n = made ? null : { path: rel };
        }
        created = !n;
        const content = (Object.keys(fm).length ? `${dumpFrontmatter(fm)}\n` : '') + body.replace(/\s+$/u, '') + '\n';
        res = v.write(rel, content);
      });
      if (early) return early;
      if (created) return { ...A.respond(ctx), path: res.path, created: true };
      return { ok: true, path: res.path, created: false };
    });

    // ------------------------------------------------------- powtórki ----
    const reviewItem = (q, stage, week, day, lesson, card, now) => ({
      ...q, lesson_title: (lesson || {}).title || day.title || '', weekday_label: D.C.WEEKDAY_LABELS[day.weekday] ?? '',
      week_num: week.num ?? null, week_id: week.id, stage_color: stage.color || '', is_new: card === null || card === undefined,
      preview: srs.preview(card ?? null, now), lapses: (card || {}).lapses ?? 0, reps: (card || {}).reps ?? 0,
    });
    add('GET', '/api/reviews', (_, q) => {
      const limit = Math.max(1, Math.min(100, qInt(q, 'limit', 15)));
      const week = q.get('week') ?? '';
      const now = A.now();
      const due = srs.dueCards(A.progress, now);
      const foundDays = {};
      for (const [, c] of due) {
        const did = c.day || '';
        if (did && !(did in foundDays)) {
          const f = findDay(did);
          if (f) { const [st, wk, dy] = f; foundDays[did] = [st, wk, dy, L.lessonForDay(dy, wk), noteOpen(did, wk, dy, false)]; }
        }
      }
      const newCands = A.newCardCandidates(week || null);
      const newLeft = A.newCardsLeft();
      const cards = { ...(A.progress.srs || {}) };
      const weeksAll = {};
      const qcache = {};
      const groups = new Map();
      for (const [qid, card] of due) {
        const did = card.day || '';
        if (!(did in foundDays)) continue;
        const [st, wk, dy, lesson, note] = foundDays[did];
        if (!(did in qcache)) qcache[did] = Object.fromEntries(Q.build(lesson, dy.steps || [], did).map((x) => [x.id, x]));
        let qq = qcache[did][qid];
        if (!qq) continue;
        qq = { ...qq };
        if (qq.kind === 'note') {
          const mine = note ? Q.readAnswer(note[2], qq.text) : '';
          if (!strip(mine || '')) continue;
          Object.assign(qq, { kind: 'recall', answer: mine, ref: (lesson || {}).remember || [] });
        }
        const w = (weeksAll[wk.id] = weeksAll[wk.id] || { id: wk.id, num: wk.num ?? null, title: wk.title ?? '', due: 0 });
        w.due += 1;
        if (week && wk.id !== week) continue;
        if (!groups.has(did)) groups.set(did, []);
        groups.get(did).push(reviewItem(qq, st, wk, dy, lesson, card, now));
      }
      const dueItems = Q.interleave([...groups.values()]);
      let newItems = newCands.slice(0, newLeft).map(([qq, st, wk, dy]) => reviewItem(qq, st, wk, dy, L.lessonForDay(dy, wk), null, now));
      const order = [...new Set(newItems.map((x) => x.day_id))];
      newItems = Q.interleave(order.map((d) => newItems.filter((x) => x.day_id === d)));
      const items = [...dueItems, ...newItems];
      const fc = srs.forecast(A.progress, now);
      const weeksSorted = Object.values(weeksAll).map((w, i) => [w, i]).sort((a, b) => ((a[0].num || 0) - (b[0].num || 0)) || a[1] - b[1]).map((x) => x[0]);
      return { items: items.slice(0, limit), due: dueItems.length, new: newItems.length, total: items.length,
        new_per_day: Math.trunc(Number(A.settings.new_cards_per_day ?? srs.DEFAULT_NEW_PER_DAY)), new_left: newLeft,
        weeks: weeksSorted, forecast: fc, cards: Object.keys(cards).length };
    });
    add('GET', '/api/practice', (_, q) => {
      const limit = Math.max(1, Math.min(50, qInt(q, 'limit', 15)));
      const day = q.get('day') ?? '', week = q.get('week') ?? '';
      const now = A.now();
      let scope;
      if (day) { const f = findDay(day); if (!f) throw E404('Nie ma takiego dnia'); scope = [f]; } else if (week) {
        scope = [...logic.iterDays(A.plan)].filter(([, wk]) => wk.id === week);
        if (!scope.length) throw E404('Nie ma takiego tygodnia');
      } else throw E400('Podaj lekcję (day) albo tydzień (week)');
      const hist = mastery.history(A.progress);
      const cards = { ...(A.progress.srs || {}) };
      const notes = Object.fromEntries(scope.map(([, wk, dy]) => [dy.id, noteOpen(dy.id, wk, dy, false)]));
      const seen = [], fresh = [];
      for (const [st, wk, dy] of scope) {
        const lesson = L.lessonForDay(dy, wk);
        for (let qq of Q.build(lesson, dy.steps || [], dy.id)) {
          qq = { ...qq };
          if (qq.kind === 'note') {
            const note = notes[dy.id];
            const mine = note ? Q.readAnswer(note[2], qq.text) : '';
            if (!strip(mine || '')) continue;
            Object.assign(qq, { kind: 'recall', answer: mine, ref: (lesson || {}).remember || [] });
          }
          const item = reviewItem(qq, st, wk, dy, lesson, cards[qq.id], now);
          const hh = hist[qq.id];
          if (hh) { const mem = mastery.memory(cards[qq.id], now); seen.push([hh.rating || 2.5, mem !== null ? mem : 1.0, item]); } else fresh.push(item);
        }
      }
      const sorted = seen.map((x, i) => [x, i]).sort((a, b) => (a[0][0] - b[0][0]) || (a[0][1] - b[0][1]) || a[1] - b[1]).map((x) => x[0]);
      const items = [...sorted.map((x) => x[2]), ...fresh];
      return { items: items.slice(0, limit), total: items.length, weak: seen.filter((x) => x[0] <= 2).length };
    });
    add('GET', '/api/mastery', () => {
      const now = A.now();
      const out = mastery.overview(A.plan, A.progress, now);
      out.calendar = mastery.calendar(A.progress, A.timelog, now.date());
      out.streak = logic.streakInfo(A.progress, A.timelog, A.settings, now.date());
      out.show_streak = truthy(A.settings.show_streak ?? true);
      return out;
    });
    const dayQuestions = (dayId) => {
      const f = findDay(dayId);
      if (!f) throw E404('Nie ma takiego dnia');
      const [stage, week, day] = f;
      const lesson = L.lessonForDay(day, week);
      return [stage, week, day, lesson, Q.build(lesson, day.steps || [], dayId)];
    };
    add('POST', '/api/reviews/{qid}', ([qid], _, b) => {
      let rating;
      try { rating = pyInt(b.rating); } catch (_) { throw E400('Ocena musi być 1–4'); }
      if (!srs.RATINGS.includes(rating)) throw E400('Ocena musi być 1–4');
      const where = sliceCp(str(b.ctx || 'powtorki'), 20);
      const dayId = str(b.day_id || '');
      let xp, newCard;
      const [ctx] = A.mutation(() => {
        [xp, newCard] = applyReview(qid, rating, where, dayId, A.now());
        A.save('progress.json');
      });
      return A.respond(ctx, { xp, card: newCard, next: srs.intervalLabel(newCard.ivl), preview: srs.preview(newCard, A.now()) });
    });
    const applyReview = (qid, rating, where, dayId, now) => {
      A.progress.srs = A.progress.srs || {};
      const cards = A.progress.srs;
      const card = cards[qid];
      if (card === undefined) {
        const qs = dayQuestions(dayId)[4];
        if (!qs.some((x) => x.id === qid)) throw E404('Nie ma takiego pytania (lekcja mogła się zmienić)');
      }
      const xp = srs.reviewXp(A.progress, qid, rating, now);
      const newCard = srs.review(card, rating, now, dayId || (card || {}).day || '');
      cards[qid] = newCard;
      (A.progress.review_log = A.progress.review_log || []).push({ qid, rating, ts: now.iso(), ctx: where, ivl: newCard.ivl, xp, new: card === undefined });
      return [xp, newCard];
    };

    // ------------------------------------------------ przed snem i rano ----
    const dayBundle = (dayId, cache) => {
      if (cache.has(dayId)) return cache.get(dayId);
      const f = findDay(dayId);
      if (!f) { cache.set(dayId, null); return null; }
      const [st, wk, dy] = f;
      const lesson = L.lessonForDay(dy, wk);
      const remember = (lesson || {}).remember || [];
      const note = noteOpen(dayId, wk, dy, false);
      const qs = new Map();
      for (let qq of Q.build(lesson, dy.steps || [], dayId)) {
        qq = { ...qq };
        if (qq.kind === 'note') {
          const mine = note ? Q.readAnswer(note[2], qq.text) : '';
          if (!strip(mine || '')) continue;
          Object.assign(qq, { kind: 'recall', answer: mine, ref: remember });
        }
        qs.set(qq.id, qq);
      }
      if (remember.length) {
        const rid = sleep.RECAP + dayId;
        const title = (lesson || {}).title || dy.title || '';
        qs.set(rid, { id: rid, day_id: dayId, source: 'zapamietaj', kind: 'recall', options: [], correct: [],
          text: `Co było najważniejsze w lekcji „${title}”? Powiedz 2–3 rzeczy własnymi słowami.`,
          answer: '', accept: [], explain: '', after: '', code: '', format: '', step_id: null, ref: remember });
      }
      const b = [st, wk, dy, lesson, qs];
      cache.set(dayId, b);
      return b;
    };
    const sleepItem = (qid, dayId, cache, now) => {
      const b = dayBundle(dayId, cache);
      const qq = b ? b[4].get(qid) : null;
      if (!qq) return null;
      const it = reviewItem(qq, b[0], b[1], b[2], b[3], (A.progress.srs || {})[qid], now);
      if (qid.startsWith(sleep.RECAP)) Object.assign(it, { is_new: false, preview: {} });
      return it;
    };
    const eveningItems = (now) => {
      const rec = sleep.eveningRecord(A.progress, now);
      const rated = new Set((rec.cards || []).map((c) => c.qid));
      const left = Math.max(0, sleep.ROUND - rated.size);
      const cache = new Map();
      const [pool, today] = sleep.todayMaterial(A.progress, now);
      let lessons = today;
      const order = new Map([...logic.iterDays(A.plan)].map(([, , d], i) => [d.id, i]));
      let source = 'today';
      if (!pool.length && !lessons.length) {
        const done = Object.entries(A.progress.days_done || {}).filter(([k]) => order.has(k));
        if (!done.length) return [[], ''];
        source = 'last';
        lessons = [done.reduce((best, x) => {
          const a = String(x[1]), c = String(best[1]);
          return a > c || (a === c && order.get(x[0]) > order.get(best[0])) ? x : best;
        })[0]];
      }
      const ranked = new Map(pool.map((x) => [x.qid, [x.lesson ? 0 : x.weak ? 1 : 2, x.weak ? 0 : 1, x.day]]));
      const cards = A.progress.srs || {};
      const pos = (d) => (order.has(d) ? order.get(d) : 0);
      const sorted = lessons.map((d, i) => [d, i]).sort((a, b) => (pos(a[0]) - pos(b[0])) || a[1] - b[1]).map((x) => x[0]);
      for (const did of sorted) {
        const b = dayBundle(did, cache);
        for (const qid of b ? b[4].keys() : []) if (!ranked.has(qid)) ranked.set(qid, [qid.startsWith(sleep.RECAP) ? 3 : 0, 1, did]);
      }
      const s = (qid) => Number((cards[qid] || {}).s || 0);
      const keys = [...ranked.keys()].map((k, i) => [k, i])
        .sort((a, b) => (ranked.get(a[0])[1] - ranked.get(b[0])[1]) || (s(a[0]) - s(b[0])) || a[1] - b[1]).map((x) => x[0]);
      const by = [0, 1, 2, 3].map((g) => keys.filter((k) => ranked.get(k)[0] === g));
      const out = [];
      for (const qid of [...Q.interleave(by.slice(0, 2)), ...by[2], ...by[3]]) {
        if (out.length >= left) break;
        if (rated.has(qid)) continue;
        const it = sleepItem(qid, ranked.get(qid)[2], cache, now);
        if (it) out.push(it);
      }
      return [out, source];
    };
    const morningItems = (now) => {
      const cache = new Map();
      return sleep.morningCards(A.progress, now).map((c) => sleepItem(c.qid ?? '', c.day ?? '', cache, now)).filter(Boolean);
    };
    const sleepState = (now) => {
      const from = sleep.eveningFrom(A.settings);
      const out = { phase: '', count: 0, minutes: 0, source: '', from, todo: '', done: false };
      if (!from) return out;
      out.done = truthy(sleep.eveningRecord(A.progress, now).done);
      let items;
      if (sleep.isEvening(A.settings, now)) {
        if (out.done) { out.phase = 'night'; return out; }
        [items, out.source] = eveningItems(now);
        out.phase = items.length ? 'evening' : (sleep.eveningRecord(A.progress, now).cards || []).length ? 'night' : '';
      } else {
        items = morningItems(now);
        out.phase = items.length ? 'morning' : '';
        out.todo = sleep.morningRecord(A.progress, now).todo ?? '';
      }
      out.count = items.length;
      out.minutes = sleep.minutes(items.length);
      return out;
    };
    add('GET', '/api/sleep', () => {
      const now = A.now();
      const done = truthy(sleep.eveningRecord(A.progress, now).done);
      return { evening: { count: done ? 0 : eveningItems(now)[0].length, done },
        morning: { count: morningItems(now).length, ...sleep.score(sleep.morningRecord(A.progress, now)) },
        history: sleep.history(A.progress), from: sleep.eveningFrom(A.settings) };
    });
    add('GET', '/api/sleep/evening', () => {
      const now = A.now();
      const rec = sleep.eveningRecord(A.progress, now);
      const done = truthy(rec.done);
      const [items, source] = done ? [[], ''] : eveningItems(now);
      return { items, source, done, rated: (rec.cards || []).length, todo: rec.todo ?? '' };
    });
    add('POST', '/api/sleep/evening', (_, __, b) => {
      let rec;
      const [ctx] = A.mutation(() => {
        const now = A.now();
        if (truthy(b.qid)) {
          const qid = str(b.qid), dayId = str(b.day_id || '');
          if (!sleepItem(qid, dayId, new Map(), now)) throw E404('Nie ma takiego pytania (lekcja mogła się zmienić)');
          rec = sleep.rateEvening(A.progress, now, qid, dayId, truthy(b.ok));
        } else rec = sleep.closeEvening(A.progress, now, 'done' in b ? truthy(b.done) : null, 'todo' in b ? str(b.todo || '') : null);
        A.save('progress.json');
      });
      return A.respond(ctx, { record: deepcopy(rec) });
    });
    add('GET', '/api/sleep/morning', () => {
      const now = A.now();
      const rec = sleep.morningRecord(A.progress, now);
      return { items: morningItems(now), todo: rec.todo ?? '', score: sleep.score(rec), cards: (rec.cards || []).length };
    });
    add('POST', '/api/sleep/morning', (_, __, b) => {
      let rating;
      try { rating = pyInt(b.rating); } catch (_e) { throw E400('Ocena musi być 1–4'); }
      if (!srs.RATINGS.includes(rating)) throw E400('Ocena musi być 1–4');
      const qid = str(b.qid || '');
      let xp = 0, card = null, rec;
      const [ctx] = A.mutation(() => {
        const now = A.now();
        rec = sleep.morningRecord(A.progress, now);
        const mine = (rec.cards || []).find((c) => c.qid === qid);
        if (!mine) throw E404('Tego pytania nie było wczoraj wieczorem');
        if (!('am' in mine)) mine.am = rating;
        if (!qid.startsWith(sleep.RECAP)) [xp, card] = applyReview(qid, rating, 'rano', mine.day || '', now);
        A.save('progress.json');
      });
      return A.respond(ctx, { xp, preview: card ? srs.preview(card, A.now()) : {}, score: sleep.score(rec) });
    });

    // ------------------------------------------- słowniczek i ściąga ----
    add('GET', '/api/reference', () => D.reference);
    add('GET', '/api/cheatsheet/{week_id}', ([wid]) => {
      const f = findWeek(wid);
      if (!f) throw E404('Nie ma takiego tygodnia');
      const week = f[1];
      const days = (week.days || []).map((d) => [d, L.lessonForDay(d, week)]);
      const flags = D.reference.flags;
      const cmds = [], seen = new Set(), concepts = [];
      for (const [d, lesson] of days) {
        if (!lesson) continue;
        const texts = [...(lesson.sections || []).flatMap((s) => s.items || []), ...(lesson.remember || [])];
        for (const qq of lesson.questions || []) if (qq.kind === 'cmd') texts.push(qq.answer ? `\`${qq.answer}\`` : (qq.answer ?? ''));
        for (const c of commandsIn(texts, flags)) if (!seen.has(c)) { seen.add(c); cmds.push({ cmd: c, day: D.C.WEEKDAY_LABELS[d.weekday] ?? '' }); }
        for (const c of lesson.concepts || []) if (!concepts.includes(c)) concepts.push(c);
      }
      return { week: { id: week.id, num: week.num ?? null, title: week.title ?? '' }, commands: cmds, concepts };
    });

    // ------------------------------------------- pytania i utrwalanie ----
    const lessonTexts = (lesson) => (lesson ? [...(lesson.sections || []).flatMap((s) => s.items || []), ...(lesson.remember || []), ...(lesson.notes || []), ...(lesson.goals || [])] : []);
    const lastGrades = (qids) => { const out = {}; for (const a of A.progress.answers || []) if (qids.has(a.qid)) out[a.qid] = a.grade ?? null; return out; };
    add('GET', '/api/questions/{day_id}', ([id]) => {
      const [stage, week, day, lesson, qs] = dayQuestions(id);
      const note = noteOpen(id, week, day, false);
      const body = note ? note[2] : '';
      for (const qq of qs) qq.prev = ['note', 'open'].includes(qq.kind) ? (Q.readAnswer(body, qq.text) || '') : '';
      return { mode: 'day', title: (lesson || {}).title || day.title || '',
        day: { id: day.id, title: day.title ?? '', type: day.type ?? null, weekday_label: D.C.WEEKDAY_LABELS[day.weekday] ?? '' },
        week: { id: week.id, num: week.num ?? null, title: week.title ?? '' },
        stage_color: stage.color || '', questions: qs, note_path: note ? note[0] : null,
        remember: (lesson || {}).remember || [], last: lastGrades(new Set(qs.map((x) => x.id))) };
    });
    add('GET', '/api/questions/week/{week_id}', ([wid]) => {
      const f = findWeek(wid);
      if (!f) throw E404('Nie ma takiego tygodnia');
      const [stage, week] = f;
      const days = (week.days || []).map((d) => [d, L.lessonForDay(d, week)]);
      const notes = Object.fromEntries(days.map(([d]) => [d.id, noteOpen(d.id, week, d, false)]));
      const groups = [];
      for (const [d, lesson] of days) {
        const body = notes[d.id] ? notes[d.id][2] : '';
        const group = [];
        for (const qq of Q.build(lesson, d.steps || [], d.id)) {
          qq.lesson_title = (lesson || {}).title || d.title || '';
          qq.weekday_label = D.C.WEEKDAY_LABELS[d.weekday] ?? '';
          if (qq.kind === 'note') {
            const mine = Q.readAnswer(body, qq.text) || '';
            if (!strip(mine)) continue;
            Object.assign(qq, { kind: 'recall', answer: mine, ref: (lesson || {}).remember || [] });
          }
          group.push(qq);
        }
        groups.push(group);
      }
      const qs = Q.interleave(groups);
      return { mode: 'week', title: `Powtórka tygodnia ${str(week.num ?? null)}: ${week.title ?? ''}`,
        week: { id: week.id, num: week.num ?? null, title: week.title ?? '' }, stage_color: stage.color || '', questions: qs,
        last: lastGrades(new Set(qs.map((x) => x.id))) };
    });
    add('POST', '/api/answers', (_, __, b) => {
      const dayId = str(b.day_id || '');
      const qId = str(b.qid || '');
      let grade = str(b.grade || '');
      const text = sliceCp(str(b.text || ''), 20000);
      const where = sliceCp(str(b.ctx || 'utrwalenie'), 20);
      if (!['ok', 'partial', 'wrong', 'note'].includes(grade)) throw E400('Ocena musi być: ok, partial, wrong albo note');
      let own = true, notePath = null, xp;
      const [ctx] = A.mutation(() => {
        const [, week, day, lesson, qs] = dayQuestions(dayId);
        const qq = qs.find((x) => x.id === qId);
        if (!qq) throw E404('Nie ma takiego pytania (lekcja mogła się zmienić)');
        let kind = qq.kind;
        if (kind === 'note' && truthy(b.recall)) kind = 'recall';
        if (kind === 'note') {
          grade = 'note';
          if (!strip(text)) throw E400('Pusta odpowiedź — napisz choć jedno zdanie albo pomiń pytanie');
        } else if (grade === 'note') throw E400('To pytanie wymaga oceny');
        if (kind === 'task' && ['ok', 'partial'].includes(grade) && !Q.checkTask(qq, text)) grade = 'wrong';
        if (strip(text) && ['note', 'open'].includes(kind)) {
          own = !Q.copied(text, lessonTexts(lesson));
          const [rel, fm, body0] = noteOpen(dayId, week, day, true);
          const body = Q.upsertAnswer(body0, kind === 'note' ? 'Zanotuj' : 'Utrwalenie', qq.text, text);
          A.vault().write(rel, (Object.keys(fm).length ? `${dumpFrontmatter(fm)}\n` : '') + body);
          notePath = rel;
        }
        xp = logic.answerXp(A.progress, qq.id, kind, grade, A.now(), own);
        srs.onAnswer(A.progress, qq.id, dayId, kind, grade, A.now());
        (A.progress.answers = A.progress.answers || []).push({ qid: qq.id, day: dayId, kind, grade, ts: A.now().iso(), ctx: where, xp });
        A.save('progress.json');
      });
      return A.respond(ctx, { note_path: notePath, own_words: own, xp });
    });
    add('POST', '/api/notes/folder', (_, __, b) => ({ path: A.vault().mkdir(str(b.path ?? '')) }));
    add('POST', '/api/notes/rename', (_, __, b) => ({ path: A.vault().rename(str(b.old ?? ''), str(b.new ?? '')) }));
    add('POST', '/api/notes/delete', (_, __, b) => ({ trashed: A.vault().delete(str(b.path ?? '')) }));
    add('POST', '/api/notes/link', (_, __, b) => {
      const dayId = str(b.day_id || '');
      if (dayId && !findDay(dayId)) throw E404('Nie ma takiego dnia');
      return A.vault().setPlanDay(str(b.path ?? ''), dayId);
    });
    add('GET', '/api/notes/search', (_, q) => ({ results: A.vault().search(q.get('q') ?? '') }));
    add('GET', '/api/notes/tags', () => ({ tags: A.vault().allTags() }));
    add('GET', '/api/notes/for-day/{day_id}', ([id]) => ({ notes: A.vault().notesForDays(new Set([id])).map((n) => ({ path: n.path, name: n.name })) }));
    add('GET', '/api/days/list', () => ({
      days: [...logic.iterDays(A.plan)].map(([s, w, d]) => ({
        id: d.id, label: `E${str(s.num ?? null)} · T${str(w.num ?? null)} · ${D.C.WEEKDAY_LABELS[d.weekday] ?? ''} — ${d.title ?? ''}`,
        type: d.type ?? null, week_id: w.id })),
    }));

    // ----------------------------------------------------------- quiz ----
    add('GET', '/api/quiz', () => {
      const td = logic.todayDay(A.plan, A.progress);
      let week;
      if (td) week = td[1];
      else { const stage = A.plan.stages[A.plan.stages.length - 1]; week = stage.weeks.length ? stage.weeks[stage.weeks.length - 1] : { days: [], title: '' }; }
      const dayIds = new Set((week.days || []).map((d) => d.id));
      const now = A.now();
      const v = A.vault();
      const notes = new Map();
      for (const n of v.notesForDays(dayIds)) notes.set(n.path, n);
      for (const n of v.notesModifiedSince(now.ts - 7 * 86400)) if (!notes.has(n.path)) notes.set(n.path, n);
      const parts = [QUIZ_PROMPT, '', `Temat tygodnia: ${week.title ?? ''}`, ''];
      const keyPoints = L.weekRemember(Math.trunc(Number(week.num || 0)), week.title ?? '');
      if (keyPoints.length) parts.push('Najważniejsze punkty tego tygodnia (z lekcji) — pytaj głównie o nie:', ...keyPoints.map((p) => `- ${p}`), '');
      let used = 0;
      const lenCp = (s) => Array.from(s).length;
      for (const n of [...notes.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
        const block = `=== ${n.path} ===\n${strip(n.content)}\n`;
        if (parts.reduce((a, p) => a + lenCp(p), 0) + lenCp(block) > QUIZ_MAX_CHARS) break;
        parts.push(block);
        used++;
      }
      if (!used) parts.push('(Brak notatek z tego tygodnia — zapytaj mnie o podstawy tematu tygodnia.)');
      return { prompt: parts.join('\n'), notes: used, week: week.title ?? '' };
    });

    // ------------------------------------------------------ portfolio ----
    add('GET', '/api/portfolio', () => ({ items: A.progress.portfolio }));
    add('PUT', '/api/portfolio', (_, __, b) => {
      const items = b.items;
      if (!Array.isArray(items)) throw E400('Oczekiwano listy elementów');
      const clean = [];
      for (const it of items) {
        if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
        const status = ['todo', 'doing', 'done'].includes(it.status) ? it.status : 'todo';
        clean.push({ id: str(it.id || hexId(10)), title: sliceCp(str(it.title ?? ''), 200), status, link: sliceCp(str(it.link ?? ''), 500),
          date: sliceCp(str(it.date ?? ''), 10), note: sliceCp(str(it.note ?? ''), 2000) });
      }
      const [ctx] = A.mutation(() => { A.progress.portfolio = clean; A.save('progress.json'); });
      return A.respond(ctx);
    });

    // ------------------------------------------------ statystyki/odznaki ----
    add('GET', '/api/stats', () => {
      const st = logic.computeStats(A.plan, A.progress, A.timelog, A.now().date());
      st.xp = logic.xpBreakdown(A.plan, A.progress, A.timelog);
      st.streak = logic.streakInfo(A.progress, A.timelog, A.settings, A.now().date());
      return st;
    });
    add('GET', '/api/badges', () => {
      const owned = A.progress.badges || {};
      const xp = A.xp();
      const loot = Object.values(A.progress.loot || {}).map((l, i) => [l, i])
        .sort((a, b) => { const x = a[0].ts ?? '', y = b[0].ts ?? ''; return x < y ? 1 : x > y ? -1 : a[1] - b[1]; }).map((x) => x[0]);
      return {
        badges: D.C.BADGES.map((b) => ({ ...b, unlocked: owned[b.id] ?? null })),
        level: logic.levelInfo(xp),
        ladder: D.C.LEVEL_TITLES.map(([lvl, t]) => ({ level: lvl, title: t, xp: logic.xpForLevel(lvl) })),
        loot,
        bosses: A.plan.stages.map((s) => ({ stage_id: s.id, num: s.num ?? null, boss: s.boss ?? null, color: s.color ?? null,
          defeated: A.progress.bosses_defeated[s.id] ?? null })),
      };
    });

    // ------------------------------------------------- git i system (web) ----
    const WEB_GIT = 'W wersji web notatki zapisują się na koncie automatycznie — Git nie jest potrzebny.';
    add('GET', '/api/git/status', () => ({ available: false, is_repo: false, changes: [], branch: '', root: 'Konto', web: true }));
    add('POST', '/api/git/init', () => { throw E400(WEB_GIT); });
    add('POST', '/api/git/commit', () => { throw E400(WEB_GIT); });
    add('POST', '/api/system/install-desktop', () => { throw E400('W wersji web zainstaluj aplikację z menu przeglądarki (Zainstaluj Cyber Quest).'); });
    const access = () => ({ local_url: typeof location !== 'undefined' ? `${location.origin}/` : '', port: null, web: true,
      autostart: { supported: false, installed: false, method: '', path: '', error: '' }, remote: { supported: false } });
    add('GET', '/api/system/access', access);
    add('POST', '/api/system/autostart', () => { throw E400('W wersji web nie ma autostartu — wystarczy zakładka albo zainstalowana aplikacja.'); });
    add('POST', '/api/system/remote', () => { throw E400('W wersji web aplikacja działa na każdym urządzeniu po zalogowaniu.'); });
    add('POST', '/api/system/shutdown', () => ({ ok: true }));
    return R;
  }
}
