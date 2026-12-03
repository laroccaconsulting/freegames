import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { randomSeed } from './core/rng.js';
import { dailySeed, dateKey } from './core/golf.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { COLS, ROWS, DIRS, newGame, step, turn, nextLevel, where, progressOf } from './js/squeak.js';

// A Long Game fight (core/challenge.js): clear a maze, or scare off cats.
const host = challengeHost();

const store = makeStore('squeak');
const ach = makeAchievements('squeak', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, pad: false });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fxOn = () => settings.get('effects') && !reduced.matches;

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') {
    applyTheme(themeId());
    palette = null;
    mazeCache = null;
  }
  if (key === 'sound') setSoundEnabled(value);
  if (key === 'pad') {
    $('pad').hidden = !value;
    requestAnimationFrame(resize);
  }
});

let crumbNote = 0;
const sfx = {
  crumb() {
    const ac = audio();
    if (!ac) return;
    crumbNote ^= 1;
    tone(ac, { freq: crumbNote ? 660 : 560, duration: 0.04, gain: 0.025, type: 'triangle' });
  },
  cheese() {
    const ac = audio();
    if (ac) [392, 523, 659, 784].forEach((f, i) => tone(ac, { freq: f, duration: 0.09, gain: 0.04, when: i * 0.05, type: 'square' }));
  },
  scare(n) {
    const ac = audio();
    if (ac) [880, 1100].forEach((f, i) => tone(ac, { freq: f * (1 + n * 0.1), duration: 0.1, gain: 0.05, when: i * 0.07, type: 'triangle' }));
  },
  caught() {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.25, freq: 700, gain: 0.15 });
    [523, 440, 349, 262].forEach((f, i) => tone(ac, { freq: f, duration: 0.15, gain: 0.05, when: 0.1 + i * 0.12, type: 'triangle' }));
  },
  treat() {
    const ac = audio();
    if (ac) [784, 988, 1318].forEach((f, i) => tone(ac, { freq: f, duration: 0.08, gain: 0.04, when: i * 0.06, type: 'sine' }));
  },
  clear: () => sounds.win(),
};

// ---------- Game ----------

let mode = store.get('mode', 'classic'); // classic | daily
let s = null;
let phase = 'play'; // play | between | over
let paused = false;
let caughtThisMaze = false;
let betweenT = 0;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;
const T = 18;
const W = COLS * T;
const H = ROWS * T;

function reset() {
  const spec = host?.spec;
  if (spec) s = newGame({ seed: spec.seed, level: spec.level, lives: spec.lives, cats: spec.cats });
  else if (mode === 'daily') s = newGame({ seed: dailySeed('squeak', dateKey()), level: 3 });
  else s = newGame({ seed: randomSeed() });
  phase = 'play';
  paused = false;
  caughtThisMaze = false;
  particles.clear();
  mazeCache = null;
  $('overlay').hidden = true;
  hud();
}

function handle() {
  const fx = fxOn();
  let scaresThisCheese = 0;
  for (const e of s.events) {
    if (e.type === 'crumb') {
      sfx.crumb();
      if (!host) ach.add('crumbs-5000');
    } else if (e.type === 'cheese') {
      sfx.cheese();
      navigator.vibrate?.(15);
    } else if (e.type === 'scare') {
      sfx.scare(s.chain);
      scaresThisCheese = s.chain;
      if (fx) {
        particles.burst((e.x + 0.5) * T, (e.y + 0.5) * T, pal().scared, 'spark', { count: 12, speed: 160 });
        particles.text((e.x + 0.5) * T, (e.y + 0.5) * T, `+${e.points}`, pal().text, 14);
      }
      if (host?.spec.kind === 'tables' && s.scaredOff >= host.spec.need) win();
    } else if (e.type === 'treat') {
      sfx.treat();
      if (fx) particles.text((e.x + 0.5) * T, (e.y + 0.5) * T, `+${e.points}`, pal().text, 14);
    } else if (e.type === 'caught') {
      sfx.caught();
      caughtThisMaze = true;
      navigator.vibrate?.(60);
      if (fx) particles.burst((e.x + 0.5) * T, (e.y + 0.5) * T, pal().mouse, 'spark', { count: 20, speed: 120 });
    } else if (e.type === 'extra') toast('An extra life!', { duration: 1400 });
    else if (e.type === 'clear') cleared();
    else if (e.type === 'over') end();
  }
  if (scaresThisCheese >= 4 && !host) ach.unlock('all-four');
  hud();
}

function cleared() {
  sfx.clear();
  if (host) {
    if (host.spec.kind === 'maze') return win();
    // Turn the Tables keeps going into a new maze for more cheese.
  } else {
    ach.unlock('first-clear');
    if (!caughtThisMaze) ach.unlock('clean');
    ach.at('maze-5', s.level + 1);
    ach.at('maze-10', s.level + 1);
    if (mode === 'daily') {
      ach.unlock('daily');
      const k = `daily:${dateKey()}`;
      store.set(k, Math.max(store.get(k, 0), s.score));
      phase = 'over';
      return overlay('Daily maze cleared!', `${s.score.toLocaleString()} points`);
    }
  }
  phase = 'between';
  betweenT = 1.6;
  overlay(`Maze ${s.level} cleared!`, host ? 'On to the next one' : `${s.score.toLocaleString()} points`, true);
}

function win() {
  if (phase === 'over') return;
  phase = 'over';
  sfx.clear();
  host.finish({ won: true, score: s.score });
}

function end() {
  phase = 'over';
  if (host) return host.finish({ won: false, score: s.score, p: progressOf(s) });
  ach.at('score-20000', s.score);
  const best = store.get('best', 0);
  if (s.score > best) store.set('best', s.score);
  if (mode === 'daily') {
    const k = `daily:${dateKey()}`;
    store.set(k, Math.max(store.get(k, 0), s.score));
  }
  overlay(s.score > best ? 'New best!' : 'Caught!', `${s.score.toLocaleString()} points · maze ${s.level}`);
}

// ---------- Input ----------

const canPlay = () => phase === 'play' && !paused && !document.querySelector('dialog[open]');

let swipe = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.pad')) return;
  if (phase === 'over') return host ? null : reset();
  if (paused) return togglePause();
  swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
$('stage').addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.hypot(dx, dy) < 14) return;
  turn(s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  // Keep swiping from here: a new direction needs a new stroke.
  swipe.x = e.clientX;
  swipe.y = e.clientY;
});
const endSwipe = () => (swipe = null);
$('stage').addEventListener('pointerup', endSwipe);
$('stage').addEventListener('pointercancel', endSwipe);

for (const b of document.querySelectorAll('#pad .key')) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'over') return host ? null : reset();
    turn(s, b.dataset.dir);
  });
}

const KEYS = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const dir = KEYS[e.key] || KEYS[e.key.toLowerCase?.()];
  if (dir) {
    e.preventDefault();
    if (phase === 'over' && !host) return reset();
    turn(s, dir);
  } else if (e.key === 'p' || e.key === 'Escape') togglePause();
  else if ((e.key === 'Enter' || e.key === ' ') && phase === 'over' && !host) reset();
});

function togglePause() {
  if (phase === 'over') return;
  paused = !paused;
  if (paused) overlay('Paused', 'Tap or press P to go on', true);
  else $('overlay').hidden = true;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play' && !paused) togglePause();
});

// ---------- Loop ----------

let last = 0;
let wasReady = false;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (canPlay()) {
    step(s, dt);
    if (s.events.length) handle();
    if (host && phase === 'play') host.progress(Math.min(0.9, host.spec.kind === 'tables' ? s.scaredOff / host.spec.need : progressOf(s)));
  } else if (phase === 'between' && !paused) {
    betweenT -= dt;
    if (betweenT <= 0) {
      nextLevel(s);
      caughtThisMaze = false;
      mazeCache = null;
      phase = 'play';
      $('overlay').hidden = true;
      hud();
    }
  }
  const ready = s.ready > 0 && phase === 'play';
  if (ready !== wasReady) {
    wasReady = ready;
    if (ready && !paused) overlay('Ready?', host ? '' : 'Swipe to steer', true);
    else if (!paused && phase === 'play') $('overlay').hidden = true;
  }
  particles.step(dt);
  draw(t / 1000);
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

let palette = null;
let mazeCache = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    hedge: css('--hedge'),
    hedge2: css('--hedge-2'),
    edge: css('--hedge-edge'),
    path: css('--path'),
    path2: css('--path-2'),
    crumb: css('--crumb'),
    cheese: css('--cheese'),
    mouse: css('--mouse'),
    cats: [0, 1, 2, 3].map((i) => css(`--cat${i}`)),
    scared: css('--scared'),
    basket: css('--basket'),
    text: css('--text'),
  });

function resize() {
  const stage = $('stage');
  const cs = getComputedStyle(stage);
  const width = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const height = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  scale = Math.max(0.3, Math.min(width / W, height / H));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  mazeCache = null;
}

// The hedges only change with the maze, so they're drawn once.
function mazeLayer() {
  if (mazeCache) return mazeCache;
  const p = pal();
  const dpr = window.devicePixelRatio || 1;
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale * dpr);
  c.height = Math.round(H * scale * dpr);
  const g = c.getContext('2d');
  g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  g.fillStyle = p.path;
  g.fillRect(0, 0, W, H);
  // Gravel speckles.
  g.fillStyle = p.path2;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!s.maze.wall[y][x] && (x * 7 + y * 13) % 3 === 0) g.fillRect(x * T + ((x * 5 + y * 3) % 13), y * T + ((x * 11 + y * 7) % 13), 2, 2);
  const w = s.maze.wall;
  const isW = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < COLS && w[y][x];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!w[y][x]) continue;
      // A hedge: rounded where it meets a path.
      const r = T * 0.45;
      const tl = !isW(x - 1, y) && !isW(x, y - 1) ? r : 0;
      const tr = !isW(x + 1, y) && !isW(x, y - 1) ? r : 0;
      const br = !isW(x + 1, y) && !isW(x, y + 1) ? r : 0;
      const bl = !isW(x - 1, y) && !isW(x, y + 1) ? r : 0;
      g.fillStyle = p.hedge;
      g.beginPath();
      if (g.roundRect) g.roundRect(x * T, y * T, T, T, [tl, tr, br, bl]);
      else g.rect(x * T, y * T, T, T);
      g.fill();
      g.fillStyle = p.hedge2;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(x * T + 4 + ((x * 3 + y * 5 + k * 7) % 11), y * T + 4 + ((x * 7 + y * 3 + k * 5) % 11), 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // A light edge along the top of each hedge.
  g.strokeStyle = p.edge;
  g.globalAlpha = 0.6;
  g.lineWidth = 1.5;
  g.beginPath();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (w[y][x] && !isW(x, y - 1) && y > 0) {
    g.moveTo(x * T + 2, y * T + 1);
    g.lineTo(x * T + T - 2, y * T + 1);
  }
  g.stroke();
  g.globalAlpha = 1;
  // The basket.
  const b = s.maze.basket;
  g.fillStyle = p.basket;
  g.beginPath();
  g.roundRect ? g.roundRect((b.x - 1.5) * T, (b.y - 0.4) * T, 4 * T, 1.8 * T, 6) : g.rect((b.x - 1.5) * T, (b.y - 0.4) * T, 4 * T, 1.8 * T);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 1;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    g.moveTo((b.x - 1.5) * T + k * T * 0.6, (b.y - 0.4) * T);
    g.lineTo((b.x - 1.5) * T + k * T * 0.6 + 6, (b.y + 1.4) * T);
    g.stroke();
  }
  // The door.
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(s.maze.door.x * T + 2, s.maze.door.y * T + T / 2 - 1.5, T - 4, 3);
  mazeCache = c;
  return c;
}

function drawMouse(x, y, dir, moving, time) {
  const p = pal();
  const cx = (x + 0.5) * T;
  const cy = (y + 0.5) * T;
  const ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  const wob = moving ? Math.sin(time * 30) * 1.2 : 0;
  // Tail.
  ctx.strokeStyle = '#e7a3a8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(-11, 5 + wob * 2, -14, -1);
  ctx.stroke();
  // Body.
  ctx.fillStyle = p.mouse;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head and ears.
  ctx.beginPath();
  ctx.ellipse(5, 0, 4.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e7a3a8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(3, side * 5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Nose and eye.
  ctx.fillStyle = '#d9606b';
  ctx.beginPath();
  ctx.arc(9.3, 0, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(6.3, side * 1.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCat(c, time) {
  const p = pal();
  const at = where(c);
  const cx = (at.x + 0.5) * T;
  const cy = (at.y + 0.5) * T + (c.state === 'basket' ? Math.sin(time * 4 + c.i) * 1.5 : 0);
  const [dx, dy] = DIRS[c.dir];
  const flicker = c.scared && s.fright < 2 && Math.floor(time * 6) % 2 === 0;
  const home = c.state === 'home';
  const col = c.scared ? (flicker ? '#ffffff' : p.scared) : p.cats[c.i];
  if (!home) {
    // Ears, head.
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 1);
    ctx.lineTo(cx - 7, cy - 10);
    ctx.lineTo(cx - 2, cy - 6);
    ctx.lineTo(cx + 2, cy - 6);
    ctx.lineTo(cx + 7, cy - 10);
    ctx.lineTo(cx + 8, cy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 8.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Whiskers.
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(cx + side * 3, cy + 3);
      ctx.lineTo(cx + side * 11, cy + 1.5);
      ctx.moveTo(cx + side * 3, cy + 4);
      ctx.lineTo(cx + side * 11, cy + 5);
    }
    ctx.stroke();
  }
  // Eyes look where it's going (wide and wobbly when scared).
  for (const side of [-1, 1]) {
    ctx.fillStyle = c.scared ? '#ffffff' : '#fff7c2';
    ctx.beginPath();
    ctx.ellipse(cx + side * 3.2, cy - 0.5, 2.4, c.scared ? 2.8 : 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(cx + side * 3.2 + (c.scared ? 0 : dx * 1), cy - 0.5 + (c.scared ? Math.sin(time * 20) * 0.8 : dy * 1), c.scared ? 1 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(time) {
  const p = pal();
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(mazeLayer(), 0, 0, W, H);
  // Crumbs and cheese.
  ctx.fillStyle = p.crumb;
  for (const k of s.crumbs) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillRect(x * T + T / 2 - 1.5, y * T + T / 2 - 1.5, 3, 3);
  }
  const pulse = 1 + Math.sin(time * 6) * 0.12;
  for (const k of s.cheese) {
    const [x, y] = k.split(',').map(Number);
    const cx = (x + 0.5) * T;
    const cy = (y + 0.5) * T;
    ctx.fillStyle = p.cheese;
    ctx.beginPath();
    ctx.moveTo(cx - 6 * pulse, cy + 4 * pulse);
    ctx.lineTo(cx + 6 * pulse, cy + 4 * pulse);
    ctx.lineTo(cx + 5 * pulse, cy - 5 * pulse);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.arc(cx + 1, cy + 1, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 3.5, cy - 1.5, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // A treat: a strawberry.
  if (s.treat && (s.treat.t > 2 || Math.floor(time * 6) % 2)) {
    const cx = (s.treat.x + 0.5) * T;
    const cy = (s.treat.y + 0.5) * T;
    ctx.fillStyle = '#e0383e';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 3);
    ctx.quadraticCurveTo(cx, cy - 6, cx + 6, cy - 3);
    ctx.quadraticCurveTo(cx + 4, cy + 6, cx, cy + 8);
    ctx.quadraticCurveTo(cx - 4, cy + 6, cx - 6, cy - 3);
    ctx.fill();
    ctx.fillStyle = '#3c9a4a';
    ctx.fillRect(cx - 4, cy - 6, 8, 2.5);
  }
  for (const c of s.cats) drawCat(c, time);
  const m = where(s.mouse);
  if (!s.over) drawMouse(m.x, m.y, s.mouse.dir, s.mouse.moving && s.ready <= 0, time);
  // The ends of the tunnel fade into the hedge.
  const ty = s.maze.tunnel * T;
  for (const [x0, dir] of [[0, 1], [W, -1]]) {
    const g = ctx.createLinearGradient(x0, 0, x0 + dir * T * 1.5, 0);
    g.addColorStop(0, p.hedge2);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x0 + dir * T * 1.5), ty, T * 1.5, T);
  }
  particles.draw(ctx, { width: W, height: H });
}

// ---------- Screen ----------

function hud() {
  $('score').textContent = s.score.toLocaleString();
  $('lives').textContent = '♥'.repeat(Math.max(0, s.lives));
  $('lives').setAttribute('aria-label', `${s.lives} lives`);
  if (host) $('sub').textContent = host.spec.kind === 'tables' ? `Send ${Math.max(0, host.spec.need - s.scaredOff)} more cats home` : 'Eat every crumb';
  else $('sub').textContent = mode === 'daily' ? `Daily maze · best ${store.get(`daily:${dateKey()}`, 0).toLocaleString()}` : `Maze ${s.level} · best ${store.get('best', 0).toLocaleString()}`;
}
function overlay(title, sub, keep = false) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = host || keep ? sub : `${sub} · tap to play again`;
}

function openModes() {
  let pick = mode;
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Classic: maze after maze, faster each time. Daily: one maze for everyone today; clear it for a score.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Mode'), segmented('mode', [['classic', 'Classic'], ['daily', 'Daily']], pick, (v) => (pick = v))),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Play', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    mode = pick;
    store.set('mode', mode);
    reset();
  });
}

function openMenu() {
  const was = paused;
  if (!paused && phase === 'play') togglePause();
  openDialog({
    title: 'Squeak',
    body: el(
      'div',
      {},
      el('p', {}, 'Swipe anywhere to steer the mouse through the hedge maze. Eat every crumb to clear it. The four cats hunt you each their own way: Ginger comes straight for you, Smoke heads where you are going, Patch cuts you off, and Snowball loses interest up close.'),
      el('p', {}, 'Big cheese in the corners scares the cats for a few seconds. Catch one then and it runs home to its basket, for more points each time. Run through the tunnel at the sides to lose them.'),
      el('p', { class: 'muted' }, 'Keys: arrows or WASD steer, P pauses.'),
      toggle('Arrow buttons', settings.get('pad'), (v) => settings.set('pad', v), 'Buttons under the maze as well as swipes'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparks and numbers'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  }).then(() => {
    if (!was && paused) togglePause();
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
$('new-btn').addEventListener('click', reset);
for (const [id, name] of [['menu-btn', 'settings'], ['modes-btn', 'levels'], ['new-btn', 'flag']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

$('pad').hidden = !settings.get('pad');
reset();
if (host) {
  host.hide('menu-btn', 'modes-btn', 'new-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
