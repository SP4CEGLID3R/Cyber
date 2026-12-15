// Start wersji web: logowanie Google → sprawdzenie listy dozwolonych → uruchomienie aplikacji.
import { h } from '../js/util.js';
import { EMULATOR, auth, db, fs, isAllowed, login, logout, onUser } from './firebase.js';
import { createStore } from './store.js';
import { NOTE_MAX_CHARS, createSync } from './sync.js';

const view = document.getElementById('view');
const GOOGLE_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

let started = false;

function gate(...children) {
  document.body.classList.add('auth-gate');
  view.replaceChildren(h('section', { class: 'gate' }, h('div', { class: 'card' }, ...children),
    EMULATOR ? h('p', { class: 'emu' }, '⚠ Tryb testowy: lokalny emulator Firebase (dane nie trafiają do chmury).') : null));
}

function showLogin(message = '', isError = false) {
  const status = h('div', { class: `status${isError ? ' err' : ''}`, role: 'status', 'aria-live': 'polite' }, message);
  const btn = h('button', { class: 'btn google', type: 'button' });
  btn.innerHTML = `${GOOGLE_ICON}<span>Zaloguj się przez Google</span>`;
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.className = 'status';
    status.textContent = 'Otwieram okno logowania Google…';
    try {
      await login();
    } catch (e) {
      btn.disabled = false;
      status.className = 'status err';
      status.textContent = loginError(e);
    }
  });
  gate(
    h('h1', {}, 'Cyber Quest'),
    h('p', {}, 'Twój plan nauki, postępy i notatki są zapisane na koncie. Zaloguj się, żeby kontynuować.'),
    btn, status,
  );
  btn.focus();
}

function loginError(e) {
  const code = (e && e.code) || '';
  if (code === 'auth/popup-blocked') return 'Przeglądarka zablokowała okno logowania. Zezwól na wyskakujące okna dla tej strony i spróbuj ponownie.';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Okno logowania zostało zamknięte.';
  if (code === 'auth/network-request-failed') return 'Brak połączenia z internetem — pierwsze logowanie wymaga sieci.';
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') return 'Logowanie Google nie jest włączone w Firebase: konsola → Authentication → Sign-in method → Google → Włącz.';
  if (code === 'auth/unauthorized-domain') return 'Ta domena nie jest dodana w ustawieniach logowania Firebase.';
  return `Nie udało się zalogować (${code || e.message}).`;
}

function who(user) {
  return h('div', { class: 'who' },
    user.photoURL ? h('img', { src: user.photoURL, alt: '', referrerpolicy: 'no-referrer' }) : null,
    h('div', {}, h('strong', {}, user.displayName || 'Konto Google'), h('div', { class: 'muted small' }, user.email || '')));
}

function showNotAllowed(user) {
  const copy = h('button', { class: 'btn small ghost', type: 'button' }, 'Kopiuj');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(user.uid); copy.textContent = 'Skopiowano ✓'; } catch (_) { copy.textContent = 'Zaznacz i skopiuj ręcznie'; }
  });
  const retry = h('button', { class: 'btn', type: 'button', onClick: () => check(user) }, 'Sprawdź ponownie');
  gate(
    who(user),
    h('h1', {}, 'To konto nie ma jeszcze dostępu'),
    h('p', {}, 'Dane są dostępne tylko dla kont dodanych ręcznie do listy dozwolonych. To jednorazowy krok:'),
    h('div', { class: 'uid' }, h('code', {}, user.uid), copy),
    h('ol', {},
      h('li', {}, 'Otwórz konsolę Firebase → projekt cyber-quest-16e72 → Firestore Database → Dane.'),
      h('li', {}, 'Kliknij „Rozpocznij kolekcję” (albo wejdź w istniejącą kolekcję allow) i wpisz identyfikator kolekcji: allow.'),
      h('li', {}, 'Jako identyfikator dokumentu wklej powyższy UID. Dodaj dowolne pole, np. kto = ja (tekst), i zapisz.'),
      h('li', {}, 'Wróć tutaj i kliknij „Sprawdź ponownie”.')),
    h('div', { class: 'row' }, retry, h('button', { class: 'btn ghost', type: 'button', onClick: () => logout() }, 'Wyloguj')),
  );
}

function showError(user, e) {
  gate(
    who(user),
    h('h1', {}, 'Nie mogę połączyć się z bazą'),
    h('p', {}, `Sprawdź połączenie z internetem i spróbuj ponownie. (${(e && (e.code || e.message)) || 'błąd'})`),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onClick: () => check(user) }, 'Spróbuj ponownie'),
      h('button', { class: 'btn ghost', type: 'button', onClick: () => logout() }, 'Wyloguj')),
  );
}

async function check(user) {
  gate(who(user), h('p', { role: 'status' }, 'Sprawdzam dostęp…'));
  let ok;
  try { ok = await isAllowed(user.uid); } catch (e) { showError(user, e); return; }
  if (!ok) { showNotAllowed(user); return; }
  await start(user);
}

async function start(user) {
  gate(who(user), h('p', { role: 'status' }, 'Wczytuję dane z konta…'));
  const store = createStore(fs, db, user.uid);
  const sync = createSync(fs, db, user.uid, store, { onStatus: showSync, onExternalChange: externalChange });
  let loaded;
  try {
    const [{ loadData }, data] = await Promise.all([import('./backend/data.js'), sync.load()]);
    await loadData('/data/');
    loaded = data;
  } catch (e) { showError(user, e); return; }
  const [{ Backend }, { NotesFS }] = await Promise.all([import('./backend/app.js'), import('./backend/vault.js')]);
  const notes = new NotesFS(sync.notesSink);
  notes.maxChars = NOTE_MAX_CHARS;
  notes.load(loaded.notes, loaded.dirs);
  globalThis.CQ_BACKEND = new Backend({ files: loaded.files, notes, persist: sync.persistFile, platform: 'web' });
  globalThis.CQ_WEB = { user, emulator: EMULATOR, logout: () => fullLogout(sync), sync };
  sync.watch();
  // Zamykanie / chowanie karty: wyślij od razu to, co czeka na zapis (trafia do lokalnej kopii Firestore).
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync.flush(); });
  window.addEventListener('pagehide', () => sync.flush());
  view.replaceChildren();
  document.body.classList.remove('auth-gate');
  started = true;
  await import('../js/app.js');
}

// Wylogowanie: dokończ zapis, wyczyść lokalną kopię danych w przeglądarce (komputer może być wspólny).
async function fullLogout(sync) {
  const ok = await sync.settle();
  if (!ok && !window.confirm('Część zmian nie dotarła jeszcze na serwer (brak połączenia?). Wylogowanie teraz je usunie. Wylogować mimo to?')) return; // eslint-disable-line no-alert
  started = false;
  await logout();
  try { await fs.terminate(db); await fs.clearIndexedDbPersistence(db); } catch (_) { /* emulator / brak trwałej kopii */ }
  location.reload();
}

let syncEl = null;
function showSync(st) {
  if (!syncEl) {
    syncEl = h('div', { class: 'sync-status', role: 'status', 'aria-live': 'polite' });
    document.body.append(syncEl);
  }
  const text = {
    saved: '☁ Zapisano na koncie',
    saving: '… Zapisywanie',
    syncing: '↻ Wysyłanie na serwer',
    offline: '⚠ Offline — zapisze się po połączeniu',
    error: `⚠ Błąd zapisu: ${st.message || ''}`,
  }[st.state];
  syncEl.textContent = text;
  syncEl.dataset.state = st.state;
}

let externalShown = false;
function externalChange() {
  if (externalShown) return;
  externalShown = true;
  const bar = h('div', { class: 'external-change', role: 'alert' },
    h('span', {}, 'Dane zmieniono w innej karcie lub na innym urządzeniu. Odśwież, żeby nie nadpisać tamtych zmian.'),
    h('button', { class: 'btn small', type: 'button', onClick: () => location.reload() }, '↻ Odśwież'));
  document.body.append(bar);
}

onUser((user) => {
  if (!user) {
    if (started) { location.reload(); return; } // wylogowanie: czysty stan aplikacji
    showLogin();
    return;
  }
  if (!started) check(user);
});

if ('serviceWorker' in navigator && !EMULATOR) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
void auth;
