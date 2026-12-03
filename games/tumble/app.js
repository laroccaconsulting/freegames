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
import { COLS, ROWS, HIDDEN, newGame, step, move, turn, down, soft, hardDrop, hold, ghostY, cellsOf, progressOf } from './js/tumble.js';

// A Long Game fight (core/challenge.js): clear lines, or dig out junk.
const host = challengeHost();

const store = makeStore('tumble');
const ach = makeAchievements('tumble', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, pad: true, ghost: true });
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
  }
  if (key === 'sound') setSoundEnabled(value);
  if (key === 'pad') {
    $('pad').hidden = !value;
    requestAnimationFrame(resize);
  }
});

const sfx = {
  move() {
    const ac = audio();
    if (ac) tone(ac, { freq: 520, duration: 0.025, gain: 0.025, type: 'square' });
  },
  turn() {
    const ac = audio();
    if (ac) tone(ac, { freq: 660, duration: 0.04, gain: 0.03, type: 'triangle' });
  },
  lock() {
    const ac = audio();
    if (ac) tone(ac, { freq: 150, duration: 0.07, gain: 0.06, type: 'sine' });
  },
  drop() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.12, freq: 300, gain: 0.12 });
  },
  hold() {
    const ac = audio();
    if (ac) tone(ac, { freq: 440, duration: 0.06, gain: 0.04, type: 'sine' });
  },
  clear(n) {
    const ac = audio();
    if (!ac) return;
    const notes = [523, 659, 784, 1047];
    for (let i = 0; i < n; i++) tone(ac, { freq: notes[i], duration: 0.12, gain: 0.05, when: i * 0.06, type: 'triangle' });
  },
  level() {
    const ac = audio();
    if (ac) [523, 784, 1047].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.05, when: i * 0.08, type: 'sine' }));
  },
  win: () => sounds.win(),
  lose() {
    const ac = audio();
    if (ac) [392, 330, 262, 196].forEach((f, i) => tone(ac, { freq: f, duration: 0.22, gain: 0.06, when: i * 0.15, type: 'triangle' }));
  },
};

// ---------- Modes ----------

const MODES = {
  marathon: { name: 'Marathon', help: 'Speeds up every 10 lines. Play until the well fills.' },
  sprint: { name: 'Sprint', help: 'Clear 40 lines as fast as you can.' },
  blitz: { name: 'Blitz', help: 'Score as much as you can in two minutes.' },
  dig: { name: 'Dig', help: 'Ten rows of junk, one gap each. Clear them all.' },
  daily: { name: 'Daily', help: 'A two-minute blitz, the same shapes for everyone today.' },
};
let mode = store.get('mode', 'marathon');
if (!MODES[mode]) mode = 'marathon';
let startLevel = store.get('startLevel', 1);

const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const fmtPrecise = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

// ---------- Game ----------

let s = null;
let phase = 'play'; // play | over
let paused = false;
const particles = new Particles();
const flashes = []; // rows lighting up as they clear
const labels = []; // "Four!", "Combo 3"…
let shake = 0;
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;

function reset() {
  const spec = host?.spec;
  if (spec) s = newGame({ seed: spec.seed, mode: spec.mode, goal: spec.goal || 0, garbage: spec.garbage || 0, level: spec.level || 1 });
  else if (mode === 'sprint') s = newGame({ seed: randomSeed(), mode: 'sprint', goal: 40 });
  else if (mode === 'blitz') s = newGame({ seed: randomSeed(), mode: 'blitz', limit: 120 });
  else if (mode === 'dig') s = newGame({ seed: randomSeed(), mode: 'dig', garbage: 10 });
  else if (mode === 'daily') s = newGame({ seed: dailySeed('tumble', dateKey()), mode: 'blitz', limit: 120 });
  else s = newGame({ seed: randomSeed(), level: startLevel });
  phase = 'play';
  flashes.length = 0;
  labels.length = 0;
  particles.clear();
  keys.clear();
  $('overlay').hidden = true;
  hud();
}

function label(text, big = false) {
  labels.push({ text, t: 0, big });
}

function handleEvents() {
  const fx = fxOn();
  for (const e of s.events) {
    if (e.type === 'move') sfx.move();
    else if (e.type === 'turn') sfx.turn();
    else if (e.type === 'hold') sfx.hold();
    else if (e.type === 'drop') {
      sfx.drop();
      if (fx && e.rows > 2) shake = Math.min(6, 2 + e.rows * 0.25);
    } else if (e.type === 'lock') sfx.lock();
    else if (e.type === 'clear') {
      if (e.n) {
        sfx.clear(e.n);
        navigator.vibrate?.(e.n >= 4 ? 30 : 12);
        for (const y of e.rows) {
          flashes.push({ y, t: 0 });
          if (fx) for (let x = 0; x < COLS; x += 2) particles.burst(WELL.x + (x + 1) * CELL, WELL.y + (y - HIDDEN + 0.5) * CELL, pal().text, 'spark', { count: 3, speed: 140 });
        }
      }
      const name = e.spin ? `T-spin${['', ' single', ' double', ' triple'][e.n] || ''}` : ['', '', 'Double', 'Triple', 'Four!'][e.n];
      if (name) label(name, e.n >= 4 || e.spin);
      if (e.b2b) label('Back to back');
      if (e.combo > 0 && e.n) label(`Combo ${e.combo}`);
      if (e.perfect) label('Spotless!', true);
      if (!host) {
        if (e.n === 4) ach.unlock('four');
        if (e.spin && e.n) ach.unlock('spin');
        if (e.perfect) ach.unlock('perfect');
        ach.add('lines-1000', e.n);
      }
    } else if (e.type === 'level') {
      sfx.level();
      label(`Level ${e.level}`);
      if (!host && mode === 'marathon') ach.at('level-10', e.level);
    } else if (e.type === 'over' || e.type === 'won') end();
  }
  s.events.length = 0;
}

function end() {
  if (phase === 'over') return;
  phase = 'over';
  keys.clear();
  soft(s, false);
  if (host) {
    if (s.won) sfx.win();
    else sfx.lose();
    host.finish({ won: s.won, lines: s.lines, p: progressOf(s) });
    return;
  }
  if (s.won) sfx.win();
  else sfx.lose();
  const score = s.score.toLocaleString();
  if (mode === 'marathon') {
    ach.at('marathon-150', s.lines);
    const best = store.get('best:marathon', 0);
    if (s.score > best) store.set('best:marathon', s.score);
    return overlay(s.score > best && s.score > 0 ? 'New best!' : 'The well is full', `${score} points · ${s.lines} lines · level ${s.level}`);
  }
  if (mode === 'sprint') {
    if (!s.won) return overlay('The well is full', `${s.lines} of 40 lines`);
    if (s.time < 180) ach.unlock('sprint-180');
    if (s.time < 90) ach.unlock('sprint-90');
    const best = store.get('best:sprint', null);
    if (best == null || s.time < best) store.set('best:sprint', s.time);
    return overlay(best == null || s.time < best ? 'New best!' : '40 lines!', fmtPrecise(s.time));
  }
  if (mode === 'dig') {
    if (!s.won) return overlay('The well is full', `${s.dug} of 10 junk rows cleared`);
    ach.unlock('dig');
    const best = store.get('best:dig', null);
    if (best == null || s.time < best) store.set('best:dig', s.time);
    return overlay(best == null || s.time < best ? 'New best!' : 'Dug out!', fmtPrecise(s.time));
  }
  // Blitz and daily.
  ach.at('blitz-20000', s.score);
  if (mode === 'daily') {
    ach.unlock('daily');
    const k = `daily:${dateKey()}`;
    const best = store.get(k, 0);
    if (s.score > best) store.set(k, s.score);
    return overlay(s.won ? 'Time!' : 'The well is full', `${score} points · today’s best ${Math.max(best, s.score).toLocaleString()}`);
  }
  const best = store.get('best:blitz', 0);
  if (s.score > best) store.set('best:blitz', s.score);
  overlay(s.score > best && s.won ? 'New best!' : s.won ? 'Time!' : 'The well is full', `${score} points · ${s.lines} lines`);
}

// ---------- Input ----------

const canPlay = () => phase === 'play' && !paused && !document.querySelector('dialog[open]');
const act = (fn, ...args) => {
  if (!canPlay()) return;
  fn(s, ...args);
  handleEvents();
  hud();
};

// Keys and pad buttons: sideways moves repeat after a short wait.
const keys = new Map(); // dir -> { wait }
const DAS = 0.16;
const ARR = 0.045;
function pressDir(dir) {
  if (keys.has(dir)) return;
  keys.set(dir, { wait: DAS });
  act(move, dir);
}
function releaseDir(dir) {
  keys.delete(dir);
}

const KEYMAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowDown: 'soft', s: 'soft',
  ArrowUp: 'cw', x: 'cw', w: 'cw', z: 'ccw', Control: 'ccw', ' ': 'drop', c: 'hold', Shift: 'hold', p: 'pause', Escape: 'pause',
};
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()];
  if (!k) {
    if (e.key === 'Enter' && phase === 'over' && !host) reset();
    return;
  }
  e.preventDefault();
  if (phase === 'over') {
    if ((k === 'drop' || k === 'cw') && !host && !e.repeat) reset();
    return;
  }
  if (k === 'pause') return e.repeat || togglePause();
  if (paused) return;
  if (k === 'left') pressDir(-1);
  else if (k === 'right') pressDir(1);
  else if (k === 'soft') soft(s, true);
  else if (e.repeat) return;
  else if (k === 'cw') act(turn, 1);
  else if (k === 'ccw') act(turn, -1);
  else if (k === 'drop') act(hardDrop);
  else if (k === 'hold') act(hold);
});
document.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()];
  if (k === 'left') releaseDir(-1);
  else if (k === 'right') releaseDir(1);
  else if (k === 'soft' && s) soft(s, false);
});

function padButton(id, down, up) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture?.(e.pointerId);
    b.classList.add('on');
    if (phase === 'over') return host ? null : reset();
    down();
  });
  const off = () => {
    b.classList.remove('on');
    up?.();
  };
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
padButton('k-left', () => pressDir(-1), () => releaseDir(-1));
padButton('k-right', () => pressDir(1), () => releaseDir(1));
padButton('k-down', () => canPlay() && soft(s, true), () => s && soft(s, false));
padButton('k-turn', () => act(turn, 1));
padButton('k-drop', () => act(hardDrop));
padButton('k-hold', () => act(hold));

// Gestures on the well: tap turns (left third turns back), drag sideways
// moves a column per cell, drag down drops faster, flick down drops,
// flick up holds.
let touch = null;
canvas.addEventListener('pointerdown', (e) => {
  if (phase === 'over') return host ? null : reset();
  if (paused) return togglePause();
  canvas.setPointerCapture?.(e.pointerId);
  touch = { x0: e.clientX, y0: e.clientY, ax: e.clientX, ay: e.clientY, t0: performance.now(), moved: false, id: e.pointerId };
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch || e.pointerId !== touch.id || !canPlay()) return;
  const cell = CELL * scale * 0.9;
  while (e.clientX - touch.ax >= cell) {
    touch.ax += cell;
    touch.moved = true;
    act(move, 1);
  }
  while (touch.ax - e.clientX >= cell) {
    touch.ax -= cell;
    touch.moved = true;
    act(move, -1);
  }
  // Only drag down once the finger is mostly going down.
  const dx = Math.abs(e.clientX - touch.x0);
  while (e.clientY - touch.ay >= cell && e.clientY - touch.y0 > dx) {
    touch.ay += cell;
    touch.moved = true;
    act(down);
  }
  if (touch.ay - e.clientY > cell) touch.moved = true;
});
canvas.addEventListener('pointerup', (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  const t = touch;
  touch = null;
  if (!canPlay()) return;
  const dt = Math.max(1, performance.now() - t.t0);
  const dx = e.clientX - t.x0;
  const dy = e.clientY - t.y0;
  const cell = CELL * scale;
  if (dy > cell * 2 && dy / dt > 0.9 && dy > Math.abs(dx) * 1.5) return act(hardDrop);
  if (-dy > cell * 2 && -dy / dt > 0.5 && -dy > Math.abs(dx) * 1.5) return act(hold);
  if (!t.moved && Math.hypot(dx, dy) < cell * 0.6 && dt < 400) {
    const r = canvas.getBoundingClientRect();
    act(turn, e.clientX - r.left < r.width / 3 ? -1 : 1);
  }
});
canvas.addEventListener('pointercancel', () => (touch = null));

function togglePause() {
  if (phase === 'over') return;
  paused = !paused;
  keys.clear();
  if (s) soft(s, false);
  if (paused) overlay('Paused', host ? 'Tap the well to go on' : 'Tap the well or press P to go on', true);
  else $('overlay').hidden = true;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play' && !paused) togglePause();
});

// ---------- Loop ----------

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'play' && canPlay()) {
    for (const [dir, k] of keys) {
      k.wait -= dt;
      while (k.wait <= 0) {
        k.wait += ARR;
        if (!move(s, dir)) break;
      }
    }
    step(s, dt);
    handleEvents();
    hudTick();
  }
  for (const f of flashes) f.t += dt;
  while (flashes.length && flashes[0].t > 0.3) flashes.shift();
  for (const l of labels) l.t += dt;
  while (labels.length && labels[0].t > 1.2) labels.shift();
  shake = Math.max(0, shake - dt * 30);
  particles.step(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

const W = 360;
const H = 520;
const CELL = 24;
const WELL = { x: 60, y: 16, w: COLS * CELL, h: ROWS * CELL };

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    well: css('--well'),
    well2: css('--well-2'),
    grid: css('--grid'),
    panel: css('--panel'),
    label: css('--label'),
    text: '#ffffff',
    k: Object.fromEntries(['I', 'O', 'T', 'S', 'Z', 'J', 'L', 'G'].map((k) => [k, css(`--k${k}`)])),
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
}

const shades = new Map();
function tint(hex, f) {
  const k = hex + f;
  if (shades.has(k)) return shades.get(k);
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c) => Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f));
  const out = `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
  shades.set(k, out);
  return out;
}

function block(x, y, size, kind, alpha = 1) {
  const col = pal().k[kind] || '#888888';
  const b = Math.max(2, size * 0.14);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = tint(col, 0.35);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size - b, y + b);
  ctx.lineTo(x + b, y + b);
  ctx.lineTo(x + b, y + size - b);
  ctx.lineTo(x, y + size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tint(col, -0.35);
  ctx.beginPath();
  ctx.moveTo(x + size, y + size);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x + b, y + size - b);
  ctx.lineTo(x + size - b, y + size - b);
  ctx.lineTo(x + size - b, y + b);
  ctx.lineTo(x + size, y);
  ctx.closePath();
  ctx.fill();
  if (kind === 'G') {
    ctx.fillStyle = tint(col, -0.25);
    ctx.fillRect(x + size * 0.35, y + size * 0.35, size * 0.3, size * 0.3);
  }
  ctx.globalAlpha = 1;
}

// A shape drawn small and centred in a box (hold and next).
function mini(kind, cx, cy, size, alpha = 1) {
  const cells = cellsOf(kind, 0);
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1;
  const h = Math.max(...ys) - Math.min(...ys) + 1;
  for (const [x, y] of cells) block(cx + (x - Math.min(...xs) - w / 2) * size, cy + (y - Math.min(...ys) - h / 2) * size, size, kind, alpha);
}

function panelLabel(text, x, y, align = 'center') {
  ctx.fillStyle = pal().label;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text.toUpperCase(), x, y);
}

function draw() {
  const p = pal();
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake) ctx.translate(0, shake * 0.6);
  // Side panels.
  ctx.fillStyle = p.well2;
  roundRect(0, 0, W, H, 14);
  ctx.fill();
  // Hold.
  panelLabel('Hold', 30, 30);
  ctx.fillStyle = p.panel;
  roundRect(6, 36, 48, 40, 8);
  ctx.fill();
  if (s.held) mini(s.held, 30, 56, 10, s.canHold ? 1 : 0.35);
  // Stats under hold.
  const stats = [];
  if (s.goal) stats.push(['Left', String(Math.max(0, s.goal - s.lines))]);
  if (s.mode === 'dig') stats.push(['Junk', String(s.garbage)]);
  if (s.limit) stats.push(['Time', fmt(Math.max(0, s.limit - s.time) + 0.999)]);
  else stats.push(['Time', fmt(s.time)]);
  stats.push(['Level', String(s.level)]);
  let sy = 104;
  for (const [k, v] of stats) {
    panelLabel(k, 30, sy);
    ctx.fillStyle = p.text;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(v, 30, sy + 18);
    sy += 46;
  }
  // Next.
  panelLabel('Next', 330, 30);
  ctx.fillStyle = p.panel;
  roundRect(306, 36, 48, 200, 8);
  ctx.fill();
  s.queue.slice(0, 5).forEach((k, i) => mini(k, 330, 56 + i * 38, i ? 8 : 10));
  // The well.
  const g = ctx.createLinearGradient(0, WELL.y, 0, WELL.y + WELL.h);
  g.addColorStop(0, p.well);
  g.addColorStop(1, p.well2);
  ctx.fillStyle = g;
  ctx.fillRect(WELL.x, WELL.y, WELL.w, WELL.h);
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < COLS; x++) {
    ctx.moveTo(WELL.x + x * CELL + 0.5, WELL.y);
    ctx.lineTo(WELL.x + x * CELL + 0.5, WELL.y + WELL.h);
  }
  for (let y = 1; y < ROWS; y++) {
    ctx.moveTo(WELL.x, WELL.y + y * CELL + 0.5);
    ctx.lineTo(WELL.x + WELL.w, WELL.y + y * CELL + 0.5);
  }
  ctx.stroke();
  const dead = phase === 'over' && !s.won;
  for (let y = HIDDEN; y < ROWS + HIDDEN; y++) {
    for (let x = 0; x < COLS; x++) {
      const k = s.grid[y][x];
      if (k) block(WELL.x + x * CELL, WELL.y + (y - HIDDEN) * CELL, CELL, dead ? 'G' : k);
    }
  }
  // Ghost and piece.
  if (phase === 'play' && s.piece) {
    const pc = s.piece;
    const cells = cellsOf(pc.kind, pc.rot);
    if (settings.get('ghost')) {
      const gy = ghostY(s);
      ctx.strokeStyle = p.k[pc.kind];
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      for (const [cx, cy] of cells) {
        if (gy + cy < HIDDEN) continue;
        ctx.strokeRect(WELL.x + (pc.x + cx) * CELL + 2, WELL.y + (gy + cy - HIDDEN) * CELL + 2, CELL - 4, CELL - 4);
      }
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(WELL.x, WELL.y - CELL * 2, WELL.w, WELL.h + CELL * 2);
    ctx.clip();
    for (const [cx, cy] of cells) block(WELL.x + (pc.x + cx) * CELL, WELL.y + (pc.y + cy - HIDDEN) * CELL, CELL, pc.kind, pc.y + cy < HIDDEN ? 0.5 : 1);
    ctx.restore();
  }
  // Rows lighting up as they clear.
  for (const f of flashes) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - f.t / 0.3)})`;
    ctx.fillRect(WELL.x, WELL.y + (f.y - HIDDEN) * CELL, WELL.w, CELL);
  }
  // Progress bar under the well for goals.
  const prog = progressOf(s);
  if (s.goal || s.limit || s.mode === 'dig') {
    ctx.fillStyle = p.panel;
    ctx.fillRect(WELL.x, WELL.y + WELL.h + 6, WELL.w, 6);
    ctx.fillStyle = p.k.I;
    ctx.fillRect(WELL.x, WELL.y + WELL.h + 6, WELL.w * prog, 6);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(WELL.x - 1, WELL.y - 1, WELL.w + 2, WELL.h + 2);
  // Labels float up from the middle of the well.
  labels.forEach((l, i) => {
    const a = Math.min(1, (1.2 - l.t) * 3);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.text;
    ctx.font = `800 ${l.big ? 26 : 18}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.fillText(l.text, WELL.x + WELL.w / 2, WELL.y + WELL.h * 0.38 + i * 28 - l.t * 30);
    ctx.shadowBlur = 0;
  });
  ctx.globalAlpha = 1;
  particles.draw(ctx, { width: W, height: H });
  ctx.restore();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

// ---------- Screen ----------

let lastHud = '';
function hudTick() {
  const key = `${s.score}|${s.lines}|${s.level}`;
  if (key !== lastHud) hud();
  if (host && phase === 'play') host.progress(Math.min(0.95, progressOf(s)));
}
function hud() {
  lastHud = `${s.score}|${s.lines}|${s.level}`;
  $('score').textContent = s.score.toLocaleString();
  $('lines').textContent = s.goal ? `${s.lines}/${s.goal}` : s.lines;
  let sub;
  if (host) sub = host.spec.mode === 'dig' ? 'Clear the junk' : `Clear ${host.spec.goal} lines`;
  else if (mode === 'marathon') sub = `Marathon · best ${store.get('best:marathon', 0).toLocaleString()}`;
  else if (mode === 'sprint') sub = `Sprint 40 · best ${store.get('best:sprint', null) == null ? '—' : fmtPrecise(store.get('best:sprint'))}`;
  else if (mode === 'blitz') sub = `Blitz · best ${store.get('best:blitz', 0).toLocaleString()}`;
  else if (mode === 'dig') sub = `Dig · best ${store.get('best:dig', null) == null ? '—' : fmtPrecise(store.get('best:dig'))}`;
  else sub = `Daily · best ${store.get(`daily:${dateKey()}`, 0).toLocaleString()}`;
  $('sub').textContent = sub;
}
function overlay(title, sub, keep = false) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = host || keep ? sub : `${sub} · tap to play again`;
}

function openModes() {
  const was = paused;
  if (!paused && phase === 'play') togglePause();
  let pick = mode;
  const help = el('p', { class: 'muted' }, MODES[pick].help);
  const levelField = el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Start at level'), segmented('lvl', [[1, '1'], [5, '5'], [10, '10'], [15, '15']], startLevel, (v) => (startLevel = Number(v))));
  levelField.hidden = pick !== 'marathon';
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Mode'),
        segmented('mode', Object.entries(MODES).map(([k, m]) => [k, m.name]), pick, (v) => {
          pick = v;
          help.textContent = MODES[v].help;
          levelField.hidden = v !== 'marathon';
        })),
      help,
      levelField,
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Play', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) {
      if (!was && paused) togglePause();
      return;
    }
    mode = pick;
    store.set('mode', mode);
    store.set('startLevel', startLevel);
    paused = false;
    reset();
  });
}

function openMenu() {
  const was = paused;
  if (!paused && phase === 'play') togglePause();
  openDialog({
    title: 'Tumble',
    body: el(
      'div',
      {},
      el('p', {}, 'Shapes of four squares fall into the well. Move and turn them so they fill whole rows; a full row clears. Clear four at once for the most points. If the stack reaches the top, the game is over.'),
      el('p', {}, 'On the well: tap to turn (tap the left side to turn back), drag sideways to move, drag down to drop faster, flick down to drop, flick up to hold a shape for later.'),
      el('p', { class: 'muted' }, 'Keys: ← → move, ↓ faster, ↑ or X turn, Z turn back, space drops, C holds, P pauses.'),
      toggle('Buttons', settings.get('pad'), (v) => settings.set('pad', v), 'Buttons under the well as well as gestures'),
      toggle('Ghost', settings.get('ghost'), (v) => settings.set('ghost', v), 'An outline of where the shape will land'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparks, shakes and flashes'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  }).then(() => {
    if (!was && paused) togglePause();
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
$('new-btn').addEventListener('click', () => {
  paused = false;
  reset();
});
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
