// Widok labu: podpowiedzi stopniowane (kierunek → narzędzie → komenda → rozwiązanie), informacja o legalności,
// „Otwórz obok” (okno na pół ekranu obok aplikacji).
import { renderInline } from './md.js';
import { h } from './util.js';

const LEVEL_LABEL = { kierunek: 'Kierunek', 'narzędzie': 'Narzędzie', komenda: 'Komenda', 'rozwiązanie': 'Rozwiązanie' };
const OFFENSIVE = new Set(['lab', 'maszyna']);

const store = {
  get(k) { try { return Number(localStorage.getItem(k) || 0); } catch (_) { return 0; } },
  set(k, v) { try { localStorage.setItem(k, String(v)); } catch (_) { /* ignore */ } },
};

/** Panel podpowiedzi kroku: każde kliknięcie odsłania jeden poziom; odsłonięte zostają zapamiętane. */
export function hintPanel(stepId, levels) {
  if (!levels || !levels.length) return null;
  const key = `cq-hints:${stepId}`;
  let shown = Math.min(store.get(key), levels.length);
  const box = h('div', { class: 'hints', 'aria-live': 'polite' });
  const draw = () => {
    box.replaceChildren(h('div', { class: 'hints-h' }, '💡 Podpowiedzi', h('span', { class: 'tiny muted' }, ` ${shown}/${levels.length} · najpierw spróbuj sam`)));
    if (shown) {
      box.append(h('ol', { class: 'hints-list' }, levels.slice(0, shown).map((l) => h('li', { class: `hl-${l.level === 'rozwiązanie' ? 'sol' : 'std'}` },
        h('span', { class: 'hl-label' }, LEVEL_LABEL[l.level] || l.level), ' ', renderInline(l.text)))));
    }
    if (shown < levels.length) {
      const nx = levels[shown];
      box.append(h('button', { class: `btn small ${nx.level === 'rozwiązanie' ? 'ghost hl-warn' : 'ghost'}`, onClick: () => { shown += 1; store.set(key, shown); draw(); } },
        shown ? 'Następna podpowiedź: ' : 'Pokaż podpowiedź: ', h('b', {}, (LEVEL_LABEL[nx.level] || nx.level).toLowerCase()), ` (${shown + 1}/${levels.length})`));
    }
  };
  draw();
  return box;
}

/** Dyskretna stała informacja o legalności — w labach i na maszynach od tygodnia 1. */
export function legalNote(day, week) {
  if (!day || !OFFENSIVE.has(day.type) || !week || !(week.num >= 1)) return null;
  return h('p', { class: 'fx-legal', role: 'note' }, '⚖️ Ćwiczysz tylko na celach, na które masz zgodę: platformy (Bandit, TryHackMe, HTB), CTF-y i własne maszyny. ',
    'Wejście do cudzego systemu bez zgody to przestępstwo (art. 267 kk).');
}

/** Otwiera link w oknie na prawej połowie ekranu (aplikacja zostaje po lewej). */
export function openBeside(url) {
  const sw = window.screen.availWidth || 1280;
  const sh = window.screen.availHeight || 800;
  const w = Math.round(sw / 2);
  const left = (window.screen.availLeft || 0) + w;
  const win = window.open(url, 'cq-beside', `popup=yes,width=${w},height=${sh},left=${left},top=${window.screen.availTop || 0}`);
  if (win) { try { win.opener = null; } catch (_) { /* ignore */ } win.focus(); } else window.open(url, '_blank', 'noopener');
}

export function besideButton(url, label = '⧉ Otwórz obok') {
  return h('button', { class: 'btn text small beside', title: 'Otwórz w oknie na pół ekranu, obok lekcji', onClick: (e) => { e.preventDefault(); openBeside(url); } }, label);
}

/** Przy każdym zewnętrznym linku w elemencie dokłada mały przycisk „⧉” (otwórz obok). */
export function addBesideButtons(el) {
  el.querySelectorAll('a[href^="http"]').forEach((a) => {
    if (a.nextSibling && a.nextSibling.classList && a.nextSibling.classList.contains('beside')) return;
    a.after(besideButton(a.href, '⧉'));
  });
  return el;
}
