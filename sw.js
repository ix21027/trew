// Оболонка працює без мережі; ціни бірж сюди ніколи не кешуються.
// VERSION проставляє release.sh за вмістом файлів.
const VERSION = '9d3b376fa6';
const SHELL = ['./', './app.css', './manifest.webmanifest', './vendor/klinecharts.min.js', './icons/candles.svg', './icons/candles-192.png',
  './js/app.js', './js/auto.js', './js/chart.js', './js/data.js', './js/draw.js', './js/echo.js', './js/figure.js', './js/grid.js', './js/hist.js', './js/i18n.js', './js/lists.js', './js/logos.js', './js/markets.js', './js/oi.js', './js/profile.js', './js/range.js', './js/store.js', './js/tools.js', './js/trend.js', './js/tune.js', './js/ui.js', './js/wave.js', './js/zone.js'];
const NAME = 'trew-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trew-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(NAME).then(c => c.match(key, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
