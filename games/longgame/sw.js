// Offline support: every file is cached on install and served cache-first.
// VERSION and FILES are rewritten by scripts/build-sw.mjs; run it before deploying.
const VERSION = '303bb3a09acf';
const FILES = [
  './',
  './achievements.js',
  './app.css',
  './app.js',
  './core/achievements.js',
  './core/base.css',
  './core/challenge.js',
  './core/christmas.js',
  './core/fx.js',
  './core/golf.js',
  './core/hallows.js',
  './core/hub.js',
  './core/icons.js',
  './core/jewels.js',
  './core/pwa.js',
  './core/results.js',
  './core/rng.js',
  './core/seasons.js',
  './core/settings.js',
  './core/sound.js',
  './core/storage.js',
  './core/ui.js',
  './fonts/OFL-Cinzel.txt',
  './fonts/OFL-EB-Garamond.txt',
  './fonts/cinzel-latin-700-normal.woff2',
  './fonts/cinzel-latin-800-normal.woff2',
  './fonts/eb-garamond-latin-400-italic.woff2',
  './fonts/eb-garamond-latin-400-normal.woff2',
  './fonts/eb-garamond-latin-600-normal.woff2',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './icons/maskable-512.png',
  './index.html',
  './js/arcade.js',
  './js/art.js',
  './js/catalog.js',
  './js/charms.js',
  './js/foundry.js',
  './js/frost.js',
  './js/highscore.js',
  './js/library.js',
  './js/meta.js',
  './js/portraits.js',
  './js/relics.js',
  './js/run.js',
  './js/title-paint.js',
  './js/world.js',
  './js/worlds.js',
  './manifest.webmanifest'
];

const PREFIX = `freegames:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      // The Long Game uses its sibling games' files (their cartridges and
      // icons). Their own workers cache them, so look in every cache.
      const elsewhere = await caches.match(request, { ignoreSearch: true });
      if (elsewhere) return elsewhere;
      try {
        return await fetch(request);
      } catch (err) {
        if (request.mode === 'navigate') {
          const shell = await cache.match('./index.html');
          if (shell) return shell;
        }
        throw err;
      }
    })(),
  );
});
