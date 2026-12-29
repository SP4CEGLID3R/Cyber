// Service worker Cyber Quest: powłoka aplikacji offline (dane zawsze z lokalnego serwera).
const CACHE = 'cyber-quest-v13';
const SHELL = [
  '/', '/manifest.webmanifest', '/static/css/base.css', '/static/css/app.css', '/static/js/app.js', '/static/js/api.js', '/static/js/util.js',
  '/static/js/fx.js', '/static/js/modals.js', '/static/js/timercore.js', '/static/js/md.js', '/static/js/lessonview.js', '/static/js/views/lesson.js',
  '/static/js/views/today.js', '/static/js/views/plan.js', '/static/js/views/notes.js',
  '/static/js/views/stats.js', '/static/js/views/portfolio.js', '/static/js/views/badges.js', '/static/js/views/settings.js', '/static/js/views/access.js',
  '/static/vendor/marked.min.js', '/static/vendor/purify.min.js', '/static/vendor/highlight.min.js',
  '/static/vendor/hljs-powershell.min.js', '/static/vendor/hljs-github-dark.min.css', '/static/vendor/qrcode.js', '/static/js/views/patterns.js', '/static/js/views/review.js', '/static/js/quiz.js', '/static/js/ref.js', '/static/js/lab.js', '/static/js/srs.js', '/static/js/views/reviews.js', '/static/js/views/reviewsession.js', '/static/js/views/sleep.js', '/static/js/views/course.js', '/static/js/views/progress.js', '/static/js/timeentries.js',
  '/static/fonts/inter-latin-wght-normal.woff2', '/static/fonts/inter-latin-ext-wght-normal.woff2',
  '/static/fonts/jetbrains-mono-latin-wght-normal.woff2', '/static/fonts/jetbrains-mono-latin-ext-wght-normal.woff2',
  '/static/icons/icon.svg', '/static/icons/icon-192.png', '/static/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // sieć najpierw (świeży kod po aktualizacji), cache gdy serwer nie odpowiada
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow('/'))));
});
