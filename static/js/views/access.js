// Karta „Link i telefon”: stały adres, autostart serwera, dostęp z telefonu przez Tailscale (kod QR).
import { GET, POST } from '../api.js';
import { toast, toastError } from '../fx.js';
import { h } from '../util.js';
import { ask } from '../modals.js';

let qrLib = null;
function loadQr() { // ~55 kB, ładowane dopiero gdy jest co pokazać
  qrLib = qrLib || new Promise((resolve, reject) => {
    if (window.qrcode) return resolve(window.qrcode);
    const s = document.createElement('script');
    s.src = '/static/vendor/qrcode.js';
    s.onload = () => resolve(window.qrcode);
    s.onerror = () => { qrLib = null; reject(new Error('Nie udało się wczytać generatora QR')); };
    document.head.append(s);
  });
  return qrLib;
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Skopiowano adres', { icon: '📋' }); }
  catch (_) { window.prompt('Skopiuj adres:', text); } // eslint-disable-line no-alert
}

const urlRow = (url) => h('div', { class: 'link-url' },
  h('a', { class: 'mono', href: url, target: '_blank', rel: 'noopener' }, url),
  h('button', { class: 'btn small ghost', onClick: () => copy(url) }, '📋 Kopiuj'));

const STEPS = [
  ['Na tym komputerze', 'zainstaluj Tailscale (tailscale.com/download) i zaloguj się.'],
  ['W panelu Tailscale', 'login.tailscale.com/admin/dns → włącz MagicDNS i „HTTPS Certificates”.'],
  ['Tylko Linux, jednorazowo', 'w terminalu wpisz polecenie (pozwala aplikacji włączać udostępnianie bez sudo):', 'sudo tailscale set --operator=$USER'],
  ['Tutaj', 'kliknij „Udostępnij telefonowi” i włącz „Uruchamiaj serwer po zalogowaniu”.'],
  ['Na telefonie', 'zainstaluj Tailscale, zaloguj się tym samym kontem i włącz połączenie.'],
  ['Na telefonie', 'zeskanuj kod QR. Pierwsze otwarcie może potrwać kilkanaście sekund (Tailscale wystawia certyfikat HTTPS).'],
  ['Na telefonie', 'Android (Brave/Chrome): menu ⋮ → „Dodaj do ekranu głównego”. iPhone (Safari): Udostępnij → „Do ekranu początkowego”.'],
];

export function linkCard(settings, put) {
  const card = h('div', { class: 'card link-card', style: { marginBottom: '1rem' } }, h('h2', { class: 'card-h' }, '🔗 Link i telefon'),
    h('div', { class: 'muted small' }, 'Sprawdzam…'));
  const fromPhone = location.hostname.endsWith('.ts.net');
  let busy = false;

  const run = async (fn) => {
    if (busy) return; busy = true;
    try { draw(await fn()); } catch (e) { toastError(e.message); draw(await GET('/api/system/access').catch(() => null)); }
    finally { busy = false; }
  };

  function draw(a) {
    card.replaceChildren(h('h2', { class: 'card-h' }, '🔗 Link i telefon'));
    if (!a) { card.append(h('div', { class: 'muted small' }, 'Nie udało się odczytać stanu.')); return; }
    const r = a.remote, as = a.autostart;

    // 1. Ten komputer
    const portIn = h('input', { type: 'number', min: 1024, max: 65535, value: settings.port, style: { width: '7em' }, 'aria-label': 'Port serwera',
      onChange: async () => { const v = Number(portIn.value); if (v === settings.port) return;
        if (!await ask(`Zmienić port na ${v}? Adres zmieni się na http://127.0.0.1:${v}/ od następnego uruchomienia — zakładka i PWA ze starym adresem przestaną działać.`)) { portIn.value = settings.port; return; }
        settings.port = v; put({ port: v }); } });
    const auto = h('input', { type: 'checkbox', class: 'switch', checked: as.installed, disabled: !as.supported,
      onChange: () => run(() => POST('/api/system/autostart', { on: auto.checked })) });
    card.append(
      h('section', { class: 'link-sec' },
        h('div', { class: 'link-head' }, '💻 Ten komputer', h('span', { class: 'pill ok' }, '✓ tylko 127.0.0.1')),
        urlRow(a.local_url),
        h('p', { class: 'tiny muted' }, 'Stały adres: dodaj go do zakładek w Brave albo zainstaluj jako aplikację. Zadziała po restarcie komputera, jeśli serwer startuje sam (przełącznik niżej).'),
        h('label', { class: 'row link-toggle' },
          h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 600 } }, 'Uruchamiaj serwer po zalogowaniu'),
            h('div', { class: 'tiny muted' }, as.supported ? (as.installed ? `Włączone: ${as.method} — ${as.path}` : 'Serwer startuje w tle, bez okna i bez otwierania przeglądarki.') : 'Na tym systemie niedostępne.')),
          auto),
        h('div', { class: 'row', style: { marginTop: '.4rem' } }, h('span', { class: 'small', style: { flex: 1 } }, 'Port (zmienia adres!)'), portIn)));

    // 2. Telefon
    const phone = h('section', { class: 'link-sec' },
      h('div', { class: 'link-head' }, '📱 Telefon (Tailscale)',
        r.serving ? h('span', { class: 'pill ok' }, '✓ udostępnione') : h('span', { class: 'pill' }, '○ wyłączone')));
    if (r.serving && r.url) {
      const qrBox = h('div', { class: 'qr', 'aria-label': `Kod QR z adresem ${r.url}` });
      loadQr().then((qrcode) => { const q = qrcode(0, 'M'); q.addData(r.url); q.make(); qrBox.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); })
        .catch((e) => { qrBox.textContent = e.message; });
      phone.append(h('div', { class: 'link-phone' }, fromPhone ? null : qrBox,
        h('div', { class: 'link-phone-info' }, urlRow(r.url),
          h('p', { class: 'tiny muted' }, 'Adres działa tylko na urządzeniach zalogowanych do Twojej sieci Tailscale — nie jest publiczny. Komputer musi być włączony (nie uśpiony).'),
          h('button', { class: 'btn small danger', onClick: async () => {
            if (fromPhone && !await ask('Wyłączysz dostęp, z którego teraz korzystasz — ta karta przestanie działać. Kontynuować?', { danger: true })) return;
            run(() => POST('/api/system/remote', { on: false }));
          } }, '⏹ Wyłącz dostęp z telefonu'))));
    } else {
      const can = r.tailscale && r.running;
      phone.append(...[
        r.detail ? h('p', { class: 'small', style: { color: 'var(--orange)' } }, '⚠ ', r.detail) : null,
        r.dns_name ? h('p', { class: 'tiny muted' }, 'Adres w Twojej sieci Tailscale: ', h('span', { class: 'mono' }, `https://${r.dns_name}/`)) : null,
        h('div', { class: 'row' },
          h('button', { class: 'btn small', disabled: !can, onClick: () => run(() => POST('/api/system/remote', { on: true })) }, '📲 Udostępnij telefonowi'),
          h('button', { class: 'btn small ghost', onClick: () => run(() => GET('/api/system/access')) }, '↻ Sprawdź ponownie'))].filter(Boolean));
    }
    phone.append(h('details', { class: 'fold', open: !r.serving && !fromPhone },
      h('summary', {}, 'Jak to ustawić (raz, ok. 10 minut)'),
      h('ol', { class: 'fold-body link-steps' }, STEPS.map(([who, what, cmd]) => h('li', {}, h('b', {}, who), ': ', what, cmd ? h('div', {}, h('code', { class: 'mono' }, cmd)) : null))),
      h('p', { class: 'tiny muted' }, '🔒 Serwer dalej słucha tylko na 127.0.0.1. Tailscale przekazuje do niego ruch wyłącznie z Twoich urządzeń (szyfrowane połączenie, logowanie kontem Tailscale). Nie włączaj „tailscale funnel” — to wystawiłoby notatki do internetu.')));
    card.append(phone);
  }

  GET('/api/system/access').then(draw).catch(() => draw(null));
  return card;
}
