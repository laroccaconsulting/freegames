// Offline support for the hub page only. Each game has its own service
// worker for its own folder, so requests outside FILES are left alone.
// VERSION and FILES are rewritten by scripts/build-sw.mjs.
const VERSION = '6c60276f82e6';
const FILES = [
  './',
  './achievements.js',
  './arcade.js',
  './backgammon.svg',
  './blocks.svg',
  './bluff.svg',
  './boxes.svg',
  './bricks.svg',
  './checkers.svg',
  './chess.svg',
  './christmas.js',
  './clusters.svg',
  './codebreaker.svg',
  './contraption.svg',
  './corridors.svg',
  './crossing.svg',
  './dice.svg',
  './dominoes.svg',
  './drift.svg',
  './echo.svg',
  './flap.svg',
  './fleet.svg',
  './flipside.svg',
  './flood.svg',
  './four.svg',
  './gems.svg',
  './gin.svg',
  './go.svg',
  './hallows.js',
  './hearts.svg',
  './hex.svg',
  './holdfast.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './icons/maskable-512.png',
  './index.html',
  './kitchen.svg',
  './links.svg',
  './logic.svg',
  './longgame.svg',
  './mahjong.svg',
  './mancala.svg',
  './manifest.webmanifest',
  './marble.svg',
  './mate.svg',
  './merge.svg',
  './mines.svg',
  './morris.svg',
  './neon.svg',
  './nonograms.svg',
  './pairs.svg',
  './peaks.svg',
  './pipes.svg',
  './popper.svg',
  './pour.svg',
  './pulse.svg',
  './rally.svg',
  './reversi.svg',
  './seasons.js',
  './skyguard.svg',
  './slide.svg',
  './snake.svg',
  './solitaire.svg',
  './spades.svg',
  './squeak.svg',
  './stacker.svg',
  './sudoku.svg',
  './switchboard.svg',
  './trio.svg',
  './trophies.js',
  './tumble.svg',
  './twentyone.svg',
  './ultimate.svg',
  './wand.svg',
  './warehouse.svg',
  './words.svg'
];

const PREFIX = `freegames-hub:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const urls = () => new Set(FILES.map((f) => new URL(f, self.registration.scope).href));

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
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (request.method !== 'GET' || !urls().has(url.href)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(request, { ignoreSearch: true })) || fetch(request)),
  );
});
