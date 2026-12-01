import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { randomSeed } from './core/rng.js';
import ACHIEVEMENTS from './achievements.js';
import { COLS, ROWS, NESTS, newGame, hop, step, itemX } from './js/crossing.js';

const store = makeStore('crossing');
const settings = makeSettings(store, { theme: null, sound: true });
const ach = makeAchievements('crossing', ACHIEVEMENTS);
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(settings.get('sound'));
});

// In a Long Game fight: get a number of ducklings home.
const host = challengeHost();
const $ = (id) => document.getElementById(id);

const sfx = {
  hop() {
    const ac = audio();
    if (ac) tone(ac, { freq: 760, duration: 0.04, gain: 0.04, type: 'triangle' });
  },
  home() {
    const ac = audio();
    if (ac) [659.25, 880].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.07, when: i * 0.08 }));
  },
  die(why) {
    const ac = audio();
    if (!ac) return;
    if (why === 'water' || why === 'swept') noiseBurst(ac, { duration: 0.3, freq: 900, gain: 0.12 });
    else noiseBurst(ac, { duration: 0.2, freq: 220, gain: 0.18 });
    tone(ac, { freq: 196, duration: 0.25, gain: 0.05, type: 'triangle', when: 0.05 });
  },
  level: () => sounds.win(),
};

// ---------- Game ----------

let s = null;
let phase = 'ready';

function reset() {
  s = newGame({ seed: host?.spec.seed ?? randomSeed(), speed: host?.spec.speed ?? 1, lives: host?.spec.lives ?? 3 });
  s.livesAtLevel = s.lives;
  phase = 'ready';
  hud();
}
function begin() {
  if (phase === 'over') reset();
  phase = 'playing';
  $('overlay').hidden = true;
}

function move(dir) {
  if (phase !== 'playing') return begin();
  hop(s, dir);
  handle();
}

function handle() {
  for (const e of s.events) {
    if (e.type === 'hop') sfx.hop();
    else if (e.type === 'home') {
      sfx.home();
      navigator.vibrate?.(15);
      if (!host) {
        ach.unlock('first-home');
        ach.add('homes-50');
      }
      if (host) {
        host.progress(Math.min(0.95, s.homes / host.spec.homes));
        if (s.homes >= host.spec.homes) {
          phase = 'over';
          sounds.win();
          host.finish({ won: true, lost: (host.spec.lives ?? 3) - s.lives, p: 1 });
        }
      }
    } else if (e.type === 'level') {
      sfx.level();
      if (!host) {
        ach.unlock('level-2');
        ach.at('level-5', e.level);
        if (s.livesAtLevel === s.lives) ach.unlock('clean-level');
      }
      s.livesAtLevel = s.lives;
      toast(`Level ${e.level}: faster!`, { duration: 1500 });
    } else if (e.type === 'die') {
      sfx.die(e.why);
      navigator.vibrate?.(40);
    }
  }
  s.events.length = 0;
  if (s.over && phase === 'playing') gameOver();
  hud();
}

function gameOver() {
  phase = 'over';
  if (host) {
    host.finish({ won: false, p: Math.min(0.85, s.homes / host.spec.homes) });
    return;
  }
  const best = store.get('best', 0);
  const isBest = s.score > best;
  if (isBest) store.set('best', s.score);
  $('ov-title').textContent = isBest ? 'New best!' : 'Out of lives';
  $('ov-sub').textContent = `Level ${s.level} · ${s.homes} home · ${s.score} points${isBest ? '' : ` · best ${best}`}`;
  $('ov-btn').textContent = 'Play again';
  setTimeout(() => ($('overlay').hidden = false), 900);
}

function hud() {
  $('level').textContent = s.level;
  $('score').textContent = s.score;
  $('lives').textContent = s.lives;
  $('sub').textContent = host ? `Get ${host.spec.homes} home` : `Best ${store.get('best', 0)}`;
}

// ---------- Drawing ----------

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, cell: 30, ox: 0, oy: 0, dpr: 1 };
let look = {};
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const readLook = () => (look = Object.fromEntries(['grass', 'grass-2', 'road', 'line', 'water', 'water-2', 'log', 'log-top', 'duck', 'nest'].map((k) => [k, css(`--${k}`)])));

function resize() {
  const r = canvas.getBoundingClientRect();
  view.dpr = Math.min(2, devicePixelRatio || 1);
  view.w = r.width;
  view.h = r.height;
  canvas.width = Math.round(r.width * view.dpr);
  canvas.height = Math.round(r.height * view.dpr);
  view.cell = Math.floor(Math.min(view.w / COLS, view.h / ROWS));
  view.ox = (view.w - view.cell * COLS) / 2;
  view.oy = (view.h - view.cell * ROWS) / 2;
  readLook();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function duck(x, y, c, squash = 0) {
  ctx.save();
  ctx.translate(x + c / 2, y + c / 2);
  ctx.scale(1 + squash * 0.3, 1 - squash * 0.3);
  ctx.fillStyle = look.duck;
  ctx.beginPath();
  ctx.ellipse(0, c * 0.08, c * 0.3, c * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -c * 0.16, c * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f08a24';
  ctx.beginPath();
  ctx.moveTo(-c * 0.06, -c * 0.3);
  ctx.lineTo(c * 0.06, -c * 0.3);
  ctx.lineTo(0, -c * 0.42);
  ctx.fill();
  ctx.fillStyle = '#1d1b16';
  ctx.beginPath();
  ctx.arc(-c * 0.07, -c * 0.2, c * 0.03, 0, Math.PI * 2);
  ctx.arc(c * 0.07, -c * 0.2, c * 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw() {
  const { dpr, cell: c, ox, oy } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  for (let row = 0; row < ROWS; row++) {
    const y = oy + row * c;
    const river = row >= 1 && row <= 5;
    const road = row >= 7 && row <= 11;
    ctx.fillStyle = river ? (row % 2 ? look.water : look['water-2']) : road ? look.road : row % 2 ? look.grass : look['grass-2'];
    ctx.fillRect(0, y, view.w, c + 1);
    if (road && row < 11) {
      ctx.fillStyle = look.line;
      for (let x = ox; x < ox + COLS * c; x += c) ctx.fillRect(x + c * 0.2, y + c - 1.5, c * 0.5, 3);
    }
    if (river) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        const xx = ((k * 97 + s.t * 30 * (row % 2 ? 1 : -1)) % view.w + view.w) % view.w;
        ctx.beginPath();
        ctx.moveTo(xx, y + c * 0.5);
        ctx.quadraticCurveTo(xx + 8, y + c * 0.35, xx + 16, y + c * 0.5);
        ctx.stroke();
      }
    }
  }
  // Nests.
  NESTS.forEach((col, k) => {
    const x = ox + col * c;
    const y = oy;
    ctx.fillStyle = look.nest;
    ctx.beginPath();
    ctx.ellipse(x + c / 2, y + c * 0.62, c * 0.42, c * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + c / 2, y + c * 0.56, c * 0.28, c * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    if (s.nests[k]) duck(x, y - c * 0.05, c * 0.9);
  });
  // Logs and cars.
  for (const [row, lane] of Object.entries(s.lanes)) {
    const y = oy + Number(row) * c;
    for (const it of lane.items) {
      const x = ox + itemX(lane, it) * c;
      if (lane.kind === 'log') {
        ctx.fillStyle = look.log;
        roundRect(x + 2, y + c * 0.18, it.len * c - 4, c * 0.64, c * 0.3);
        ctx.fill();
        ctx.fillStyle = look['log-top'];
        roundRect(x + 4, y + c * 0.2, it.len * c - 8, c * 0.18, c * 0.1);
        ctx.fill();
      } else {
        const w = it.len * c - 6;
        ctx.fillStyle = `hsl(${lane.hue} 65% 52%)`;
        roundRect(x + 3, y + c * 0.16, w, c * 0.68, c * 0.18);
        ctx.fill();
        ctx.fillStyle = 'rgba(200,230,255,0.85)';
        const front = lane.dir > 0 ? x + 3 + w - c * 0.34 : x + 3 + c * 0.12;
        ctx.fillRect(front, y + c * 0.26, c * 0.22, c * 0.48);
        ctx.fillStyle = lane.dir > 0 ? '#fff6b0' : '#ff6a55';
        ctx.fillRect(lane.dir > 0 ? x + 3 + w - 3 : x + 3, y + c * 0.22, 3, c * 0.14);
        ctx.fillRect(lane.dir > 0 ? x + 3 + w - 3 : x + 3, y + c * 0.64, 3, c * 0.14);
      }
    }
  }
  // The duckling.
  const p = s.player;
  if (p.dead) {
    ctx.globalAlpha = Math.max(0, p.dead);
    duck(ox + p.x * c, oy + p.row * c, c, 1 - p.dead);
    ctx.globalAlpha = 1;
  } else if (phase !== 'over' || !s.over) duck(ox + p.x * c, oy + p.row * c - (p.hop > 0 ? Math.sin((p.hop / 0.12) * Math.PI) * c * 0.15 : 0), c);
  // The clock.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(ox, oy + ROWS * c - 5, COLS * c, 5);
  ctx.fillStyle = s.clock < 8 ? '#ff6a55' : '#fffdf5';
  ctx.fillRect(ox, oy + ROWS * c - 5, (COLS * c * Math.max(0, s.clock)) / 30, 5);
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'playing') {
    step(s, dt);
    handle();
  }
  draw();
  requestAnimationFrame(frame);
}

// ---------- Input ----------

const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
  if (e.key in KEYS) {
    e.preventDefault();
    move(KEYS[e.key]);
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    move(0);
  }
});
// Swipe to hop that way; a plain tap hops forward (or sideways, at the edges).
let touch = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.overlay')) return;
  touch = { x: e.clientX, y: e.clientY };
});
$('stage').addEventListener('pointerup', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  else {
    const r = canvas.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    move(fx < 0.2 ? 3 : fx > 0.8 ? 1 : 0);
  }
});
$('ov-btn').addEventListener('click', begin);

$('settings-btn').addEventListener('click', () => {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Hop the duckling across the road and the river to an empty nest. Logs carry you; the water doesn’t. Fill all four nests for the next, faster level. Swipe to hop, or tap: the middle hops forward, the edges hop sideways.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
  });
});
settings.onChange((key) => key.startsWith('theme') && setTimeout(readLook, 0));
onLookChange(() => setTimeout(readLook, 0));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

addEventListener('resize', resize);
reset();
resize();
if (host) {
  host.hide('settings-btn');
  $('ov-title').textContent = `Get ${host.spec.homes} home`;
  $('ov-sub').textContent = 'Swipe or tap to hop. Lose every life and the fight is lost.';
  $('ov-btn').textContent = 'Start';
  host.ready();
}
requestAnimationFrame(frame);
canvas.game = { get state() { return s; }, move, begin };
