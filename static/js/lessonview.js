// Wspólne elementy widoku lekcji: punkty krok po kroku, źródła, pełna lekcja.
import { POST } from './api.js';
import { toast, toastError } from './fx.js';
import { renderInline } from './md.js';
import { h } from './util.js';

const KIND_ICON = { film: '🎬', wideo: '🎬', lab: '🧪', 'ćwiczenie': '🏋️', 'artykuł': '📄', kurs: '🎓', 'narzędzie': '🛠️',
  'książka': '📖', docs: '📚', ctf: '🚩', blog: '✍️', strona: '🌐', podcast: '🎧' };

export function lessonSteps(items, { cls = '' } = {}) {
  return h('ol', { class: `lesson-steps ${cls}` }, items.map((t) => h('li', {}, renderInline(t))));
}

export function resourceLinks(resources) {
  return h('div', { class: 'links lesson-res' }, resources.map((r) => h('a', {
    href: r.url, target: '_blank', rel: 'noopener', class: r.paid ? 'paid' : '', title: `${r.kind}${r.paid ? ' · płatne (w abonamencie)' : ''} · ${r.url}`,
  }, `${KIND_ICON[r.kind] || '🔗'} ${r.title}${r.paid ? ' 💰' : ''}`)));
}

export async function noteFromLesson(dayId) {
  try {
    const r = await POST('/api/notes/from-lesson', { day_id: dayId });
    toast(h('div', {}, h('b', {}, 'Notatka z lekcji gotowa'), h('div', { class: 'small mono' }, r.path)), { icon: '🗒️' });
    location.hash = `#/notatki?p=${encodeURIComponent(r.path)}`;
  } catch (e) { toastError(e.message); }
}

/** Pełna lekcja: cel, sekcje (z zaznaczeniem bieżącej), zapamiętaj, zanotuj. */
export function lessonFull(lesson, { dayId, currentLabel = '' } = {}) {
  const wrap = h('div', { class: 'lesson' });
  if (lesson.goal) wrap.append(h('div', { class: 'lesson-goal' }, '🎯 ', renderInline(lesson.goal)));
  for (const sec of lesson.sections || []) {
    const isCur = currentLabel && currentLabel.toLowerCase().startsWith(sec.label.toLowerCase());
    wrap.append(h('div', { class: `lesson-sec ${isCur ? 'current' : ''}` },
      h('div', { class: 'lesson-sec-label' }, isCur ? '▶ ' : '', sec.label), lessonSteps(sec.items)));
  }
  if ((lesson.remember || []).length) {
    wrap.append(h('div', { class: 'lesson-box l-remember' }, h('b', {}, '🧠 Zapamiętaj'),
      h('ul', {}, lesson.remember.map((t) => h('li', {}, renderInline(t))))));
  }
  if ((lesson.notes || []).length) {
    wrap.append(h('div', { class: 'lesson-box l-notes' }, h('b', {}, '✍️ Zanotuj'),
      h('ul', {}, lesson.notes.map((t) => h('li', {}, renderInline(t)))),
      dayId ? h('button', { class: 'btn small', onClick: () => noteFromLesson(dayId) }, '🗒️ Utwórz notatkę z lekcji') : null));
  }
  if (lesson.custom) wrap.append(h('div', { class: 'tiny muted' }, '✏️ Lekcja zmieniona przez Ciebie (Plan → dzień → 📖 Lekcja).'));
  return wrap;
}
