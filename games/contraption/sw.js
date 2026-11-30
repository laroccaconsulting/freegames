// Offline support: every file is cached on install and served cache-first.
// VERSION and FILES are rewritten by scripts/build-sw.mjs; run it before deploying.
const VERSION = '605f3fed68bf';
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
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './icons/maskable-512.png',
  './index.html',
  './js/challenge.js',
  './js/changes.js',
  './js/chips.js',
  './js/clock.js',
  './js/draw.js',
  './js/editor.js',
  './js/escapement.js',
  './js/finales.js',
  './js/format.js',
  './js/gallery.js',
  './js/geom.js',
  './js/great.js',
  './js/lessons.js',
  './js/levels.js',
  './js/machine.js',
  './js/machines/adder.js',
  './js/machines/alarm-clock.js',
  './js/machines/belt-relay.js',
  './js/machines/binary-clock.js',
  './js/machines/breakfast.js',
  './js/machines/cuckoo.js',
  './js/machines/dispenser.js',
  './js/machines/egg-drop.js',
  './js/machines/gearbox.js',
  './js/machines/index.js',
  './js/machines/juggler.js',
  './js/machines/kit.js',
  './js/machines/lap-counter.js',
  './js/machines/pendulum-wave.js',
  './js/machines/pinball.js',
  './js/machines/race-timer.js',
  './js/machines/seesaw-cascade.js',
  './js/machines/spring-shot.js',
  './js/machines/stepping-escalator.js',
  './js/machines/traffic-lights.js',
  './js/parts/_logic.js',
  './js/parts/_two-peg.js',
  './js/parts/beam.js',
  './js/parts/bouncer.js',
  './js/parts/chain.js',
  './js/parts/chip.js',
  './js/parts/conveyor.js',
  './js/parts/curve.js',
  './js/parts/delay.js',
  './js/parts/dial.js',
  './js/parts/escape.js',
  './js/parts/gate.js',
  './js/parts/gear.js',
  './js/parts/index.js',
  './js/parts/lever.js',
  './js/parts/motor.js',
  './js/parts/nand.js',
  './js/parts/pendulum.js',
  './js/parts/pixel.js',
  './js/parts/plate.js',
  './js/parts/pusher.js',
  './js/parts/ramp.js',
  './js/parts/ref.js',
  './js/parts/spring.js',
  './js/parts/trapdoor.js',
  './js/parts/weight.js',
  './js/parts/winch.js',
  './js/parts/wire.js',
  './js/physics.js',
  './js/progress.js',
  './js/prologue.js',
  './js/render.js',
  './js/repair.js',
  './js/share.js',
  './js/showcase.js',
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
