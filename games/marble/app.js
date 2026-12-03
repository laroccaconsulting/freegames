import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { dailySeed, dateKey } from './core/golf.js';
import ACHIEVEMENTS from './achievements.js';
import { COLS, T, R, W, makeCourse, newRun, step, finalTime, starsFor, difficultyOf, BOOSTS } from './js/marble.js';

// A Long Game fight (core/challenge.js): finish one course.
const host = challengeHost();

const store = makeStore('marble');
const ach = makeAchievements('marble', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, tilt: false });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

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
});

const sfx = {
  jump() {
    const ac = audio();
    if (ac) tone(ac, { freq: 420, duration: 0.12, gain: 0.05, type: 'triangle', slide: 700 });
  },
  land() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 500, gain: 0.08 });
  },
  bump(p) {
    const ac = audio();
    if (ac) tone(ac, { freq: 180, duration: 0.06, gain: Math.min(0.1, p / 3000), type: 'square' });
  },
  gem() {
    const ac = audio();
    if (ac) [1318.5, 1760].forEach((f, i) => tone(ac, { freq: f, duration: 0.09, gain: 0.05, when: i * 0.06 }));
  },
  boost() {
    const ac = audio();
    if (ac) tone(ac, { freq: 300, duration: 0.25, gain: 0.05, type: 'sawtooth', slide: 900 });
  },
  fall() {
    const ac = audio();
    if (ac) tone(ac, { freq: 600, duration: 0.7, gain: 0.06, type: 'sine', slide: 120 });
  },
  check() {
    const ac = audio();
    if (ac) [659.25, 987.77].forEach((f, i) => tone(ac, { freq: f, duration: 0.1, gain: 0.05, when: i * 0.07, type: 'triangle' }));
  },
  goal: () => sounds.win(),
};

// ---------- Courses ----------
// Course n is made from seed n at difficulty difficultyOf(n). The daily
// course is made from the date, at a middling difficulty.

let mode = 'course'; // course | daily
let level = store.get('level', 1);
let course = null;
let s = null;
let phase = 'ready'; // ready | playing | paused | done
let camY = 0;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;
const VIEW_H = 600;

const records = () => store.get('records', {}); // course number → { time, stars }
const unlocked = () => Math.max(1, ...Object.keys(records()).map(Number).map((n) => n + 1));

function load() {
  const spec = host?.spec;
  if (spec) course = makeCourse(spec.seed, spec.difficulty);
  else if (mode === 'daily') course = makeCourse(dailySeed('marble', dateKey()), 5);
  else course = makeCourse(level * 7919 + 13, difficultyOf(level));
  s = newRun(course);
  camY = 0;
  phase = 'ready';
  particles.clear();
  overlay(mode === 'daily' && !host ? 'Daily course' : host ? 'Marble Run' : `Course ${level}`, `Par ${course.par} s · ${settings.get('tilt') ? 'tilt to roll' : 'drag to roll'} · tap to start`);
  hud();
}

function go() {
  if (phase === 'done') {
    if (host) return;
    if (mode === 'course' && s.done) level++;
    store.set('level', level);
    return load();
  }
  if (phase === 'ready' || phase === 'paused') {
    phase = 'playing';
    hideOverlay();
  }
}

const effects = () => settings.get('effects') && !reduced.matches;

function handle(events) {
  for (const e of events) {
    if (e.type === 'jump') sfx.jump();
    else if (e.type === 'land') sfx.land();
    else if (e.type === 'bump') sfx.bump(e.power);
    else if (e.type === 'boost') sfx.boost();
    else if (e.type === 'gem') {
      sfx.gem();
      navigator.vibrate?.(10);
      const g = course.gems[e.i];
      if (effects()) particles.burst(g.x, g.y - camY, pal().gem, 'stars', { count: 12, speed: 160 });
    } else if (e.type === 'fall') {
      sfx.fall();
      navigator.vibrate?.(60);
    } else if (e.type === 'check') {
      sfx.check();
      toast('Checkpoint', { duration: 900 });
    } else if (e.type === 'goal') finish();
  }
  hud();
}

function finish() {
  phase = 'done';
  sfx.goal();
  const time = finalTime(s);
  const stars = starsFor(course, time);
  const allGems = s.gems.every(Boolean) && course.gems.length > 0;
  if (effects()) particles.burst(s.x, s.y - camY, pal().goal, 'confetti', { count: 60, speed: 340 });
  if (host) {
    overlay('Home!', `${time.toFixed(1)} s`);
    host.finish({ won: true, timeMs: time * 1000, falls: s.falls });
    return;
  }
  ach.unlock('first');
  if (!s.falls) ach.unlock('no-falls');
  if (allGems) ach.unlock('all-gems');
  if (stars === 3) ach.unlock('par');
  ach.add('gems-100', s.gems.filter(Boolean).length);
  let line = `${time.toFixed(1)} s · par ${course.par} s · ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
  if (mode === 'daily') {
    const key = `daily:${dateKey()}`;
    const best = store.get(key, null);
    if (best == null || time < best) store.set(key, time);
    ach.unlock('daily');
    overlay(best == null || time < best ? 'Daily course: new best!' : 'Daily course', `${line} · tap to try again`);
    return;
  }
  const rec = records();
  const old = rec[level];
  if (!old || time < old.time) rec[level] = { time: Math.round(time * 10) / 10, stars: Math.max(stars, old?.stars || 0) };
  store.set('records', rec);
  ach.at('course-10', level);
  ach.at('course-25', level);
  ach.at('stars-30', Object.values(rec).reduce((n, r) => n + r.stars, 0));
  overlay(old && time < old.time ? `Course ${level}: new best!` : `Course ${level} done`, `${line} · tap for course ${level + 1}`);
}

// ---------- Input ----------
// Drag anywhere: the marble rolls the way you drag, harder the further you
// drag. A second finger (or the Jump button, or space) jumps. With tilt on,
// leaning the phone rolls it; any tap jumps.

const RADIUS = 60;
let stick = null; // { id, ox, oy, x, y } in CSS pixels
let wantJump = false;
let tilt = null; // { x, y } -1..1 from the phone
let neutral = null; // the lean when the course started
const keys = new Set();

$('stage').addEventListener('pointerdown', (e) => {
  if (phase !== 'playing') {
    go();
    return;
  }
  if (stick || settings.get('tilt')) {
    wantJump = true;
    return;
  }
  $('stage').setPointerCapture?.(e.pointerId);
  stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
});
$('stage').addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.ox;
  const dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  if (d > RADIUS) {
    stick.ox = e.clientX - (dx / d) * RADIUS;
    stick.oy = e.clientY - (dy / d) * RADIUS;
  }
  stick.x = e.clientX;
  stick.y = e.clientY;
});
const lift = (e) => {
  if (stick && e.pointerId === stick.id) stick = null;
};
$('stage').addEventListener('pointerup', lift);
$('stage').addEventListener('pointercancel', lift);
$('jump-btn').addEventListener('click', () => {
  if (phase === 'playing') wantJump = true;
  else go();
});
$('retry-btn').addEventListener('click', () => load());
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Enter') go();
  else if (e.key === ' ') {
    if (phase === 'playing') wantJump = true;
    else go();
  } else if (e.key === 'r') load();
  else if (e.key === 'p' || e.key === 'Escape') pause();
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's'].includes(e.key)) keys.add(e.key);
  else return;
  e.preventDefault();
});
document.addEventListener('keyup', (e) => keys.delete(e.key));
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && pause());

function onOrientation(e) {
  if (e.gamma == null) return;
  const portrait = (screen.orientation?.angle ?? 0) % 180 === 0;
  const raw = portrait ? { x: e.gamma, y: e.beta } : { x: e.beta * (screen.orientation.angle === 90 ? -1 : 1), y: -e.gamma * (screen.orientation.angle === 90 ? -1 : 1) };
  if (!neutral || phase !== 'playing') neutral = raw;
  tilt = { x: Math.max(-1, Math.min(1, (raw.x - neutral.x) / 18)), y: Math.max(-1, Math.min(1, (raw.y - neutral.y) / 18)) };
}
async function startTilt() {
  try {
    if (typeof DeviceOrientationEvent?.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') throw new Error('no');
    addEventListener('deviceorientation', onOrientation);
    return true;
  } catch {
    toast('This device won’t share its tilt. Drag to roll instead.');
    settings.set('tilt', false);
    return false;
  }
}
if (settings.get('tilt')) startTilt();

function controls() {
  const c = { x: 0, y: 0, jump: wantJump };
  wantJump = false;
  if (keys.has('ArrowLeft') || keys.has('a')) c.x -= 1;
  if (keys.has('ArrowRight') || keys.has('d')) c.x += 1;
  if (keys.has('ArrowUp') || keys.has('w')) c.y -= 1;
  if (keys.has('ArrowDown') || keys.has('s')) c.y += 1;
  if (stick) {
    c.x = (stick.x - stick.ox) / RADIUS;
    c.y = (stick.y - stick.oy) / RADIUS;
  } else if (settings.get('tilt') && tilt) {
    c.x = tilt.x;
    c.y = tilt.y;
  }
  return c;
}

function pause() {
  if (phase !== 'playing') return;
  phase = 'paused';
  stick = null;
  overlay('Paused', 'Tap to carry on');
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'playing') handle(step(s, dt, controls()));
  // The camera looks a little ahead of the marble.
  const want = Math.max(0, Math.min(course.rows * T - VIEW_H, s.y - VIEW_H * 0.38));
  camY += (want - camY) * Math.min(1, dt * 6);
  particles.step(dt);
  draw(t / 1000);
  if (phase === 'playing') $('time').textContent = s.time.toFixed(1);
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const NAMES = ['sky', 'sky-2', 'floor', 'floor-2', 'side', 'wall', 'wall-top', 'ice', 'mud', 'boost', 'check', 'goal', 'gem', 'marble', 'marble-2'];
const pal = () => (palette ||= Object.fromEntries(NAMES.map((n) => [n.replace(/-(\w)/, (_, k) => k.toUpperCase()), css(`--${n}`)])));

function resize() {
  const stage = $('stage');
  const cs = getComputedStyle(stage);
  const width = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const height = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  scale = Math.max(0.3, Math.min(width / W, height / VIEW_H));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(VIEW_H * scale * dpr);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

const DEPTH = 12; // how thick the course looks
const RISE = 14; // how tall walls look

function tile(ch, x, y, r, c, time) {
  const p = pal();
  let top = (r + c) % 2 ? p.floor : p.floor2;
  if (ch === 'i') top = p.ice;
  else if (ch === 'm') top = p.mud;
  else if (ch === 'C') top = p.check;
  ctx.fillStyle = top;
  ctx.fillRect(x, y, T, T);
  if (ch === 'i') {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 30);
    ctx.lineTo(x + 18, y + 20);
    ctx.moveTo(x + 22, y + 14);
    ctx.lineTo(x + 26, y + 10);
    ctx.stroke();
  } else if (ch === 'm') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const [dx, dy, rr] of [[10, 12, 4], [28, 22, 5], [16, 30, 3]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (BOOSTS[ch]) {
    ctx.fillStyle = p.boost;
    ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
    const [bx, by] = BOOSTS[ch];
    ctx.save();
    ctx.translate(x + T / 2, y + T / 2);
    ctx.rotate(Math.atan2(by, bx));
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    const shift = ((time * 30) % 12) - 6;
    for (const o of [-8, 4]) {
      ctx.beginPath();
      ctx.moveTo(o + shift - 5, -9);
      ctx.lineTo(o + shift + 4, 0);
      ctx.lineTo(o + shift - 5, 9);
      ctx.stroke();
    }
    ctx.restore();
  } else if (ch === 'G') {
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (k + j) % 2 ? p.goal : '#ffffff';
      ctx.fillRect(x + k * 10, y + j * 10, 10, 10);
    }
  } else if (ch === 'C') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y + T / 2 - 3, T, 6);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
}

function draw(time) {
  const p = pal();
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, p.sky);
  grad.addColorStop(1, p.sky2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, VIEW_H);
  // Specks far below, drifting slower than the course.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let k = 0; k < 40; k++) {
    const x = (k * 97) % W;
    const y = (((k * 151 - camY * 0.3) % VIEW_H) + VIEW_H) % VIEW_H;
    ctx.fillRect(x, y, 2, 2);
  }
  const r0 = Math.max(0, Math.floor(camY / T) - 1);
  const r1 = Math.min(course.rows - 1, Math.floor((camY + VIEW_H) / T) + 1);
  const walk = (r, c) => r >= 0 && r < course.rows && c >= 0 && c < COLS && course.tiles[r][c] !== '.';
  // Sides first (the course's thickness, seen from above and south).
  ctx.fillStyle = p.side;
  for (let r = r0; r <= r1; r++) {
    for (let c = 0; c < COLS; c++) {
      if (walk(r, c) && !walk(r + 1, c)) ctx.fillRect(c * T, (r + 1) * T - camY, T, DEPTH);
    }
  }
  // Tops.
  for (let r = r0; r <= r1; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = course.tiles[r][c];
      if (ch === '.') continue;
      tile(ch === 'W' ? '#' : ch, c * T, r * T - camY, r, c, time);
    }
  }
  // Gems.
  course.gems.forEach((g, i) => {
    if (s.gems[i]) return;
    const y = g.y - camY - 6 + Math.sin(time * 3 + i) * 3;
    if (y < -20 || y > VIEW_H + 20) return;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y - camY + 8, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    const w = 8 * Math.abs(Math.cos(time * 2 + i));
    ctx.fillStyle = p.gem;
    ctx.beginPath();
    ctx.moveTo(g.x, y - 10);
    ctx.lineTo(g.x + w, y);
    ctx.lineTo(g.x, y + 10);
    ctx.lineTo(g.x - w, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // The marble, under the walls that stand south of it.
  drawMarble(p);
  // Walls: raised blocks.
  for (let r = r0; r <= r1; r++) {
    for (let c = 0; c < COLS; c++) {
      if (course.tiles[r][c] !== 'W') continue;
      const x = c * T;
      const y = r * T - camY;
      ctx.fillStyle = p.wall;
      ctx.fillRect(x + 2, y - RISE + T, T - 4, RISE);
      ctx.fillStyle = p.wallTop;
      ctx.fillRect(x + 2, y - RISE + 2, T - 4, T - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.strokeRect(x + 2.5, y - RISE + 2.5, T - 5, T - 5);
    }
  }
  particles.draw(ctx, { width: W, height: VIEW_H });
  // The drag stick.
  if (stick) {
    const rect = canvas.getBoundingClientRect();
    const ox = (stick.ox - rect.left) / scale;
    const oy = (stick.oy - rect.top) / scale;
    ctx.strokeStyle = '#fff';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, oy, RADIUS / scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc((stick.x - rect.left) / scale, (stick.y - rect.top) / scale, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawMarble(p) {
  const fall = s.falling > 0 ? Math.max(0, s.falling / 0.9) : 1;
  const lift = s.z;
  const x = s.x;
  const y = s.y - camY;
  if (s.falling <= 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 3 + lift * 0.15, y + 5 + lift * 0.3, R * (1 - lift / 300), R * 0.55 * (1 - lift / 300), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const r = R * (1 + lift / 160) * (0.35 + 0.65 * fall);
  const cy = y - lift * 0.5 + (1 - fall) * 30;
  ctx.save();
  ctx.globalAlpha = 0.3 + 0.7 * fall;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * 0.4, cy - r * 0.45, r * 0.1, x, cy, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, p.marble);
  g.addColorStop(1, p.marble2);
  ctx.fillStyle = g;
  ctx.fill();
  // A band around the marble shows it rolling.
  ctx.clip();
  ctx.translate(x, cy);
  ctx.rotate(s.rollDir + Math.PI / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = r * 0.28;
  const off = Math.sin(s.roll) * r;
  ctx.beginPath();
  ctx.ellipse(0, off * 0.9, r, Math.abs(Math.cos(s.roll)) * r * 0.45 + 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---------- Screen ----------

function hud() {
  $('time').textContent = s.time.toFixed(1);
  $('gems').textContent = `${s.gems.filter(Boolean).length}/${course.gems.length}`;
  $('falls').textContent = s.falls;
  $('sub').textContent = host ? `Par ${course.par} s` : mode === 'daily' ? `Daily · par ${course.par} s` : `Course ${level} · par ${course.par} s`;
  if (host && phase === 'playing') {
    const left = course.path ? Math.max(0, course.rows - Math.floor(s.y / T)) / course.rows : 1;
    host.progress(Math.min(0.95, 1 - left));
  }
}
function overlay(title, sub = '') {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
}
function hideOverlay() {
  $('overlay').hidden = true;
}

function openCourses() {
  pause();
  const rec = records();
  const top = Math.min(unlocked(), 999);
  const buttons = [];
  for (let n = 1; n <= top; n++) {
    const r = rec[n];
    buttons.push(el('button', { class: `course${n === level && mode === 'course' ? ' on' : ''}`, 'data-n': n, 'aria-label': `Course ${n}${r ? `, ${r.stars} stars` : ''}` }, el('b', {}, n), el('small', {}, r ? '★'.repeat(r.stars) : '·')));
  }
  const grid = el('div', { class: 'course-grid' }, ...buttons);
  const today = store.get(`daily:${dateKey()}`, null);
  openDialog({
    title: 'Courses',
    body: el('div', {}, el('p', { class: 'muted' }, 'Each course is a little harder than the last: narrower paths, gaps to jump, ice, mud and boost pads. Finish one to open the next.'), grid, el('p', { class: 'muted small' }, today == null ? 'Daily course: not rolled yet today.' : `Daily course: your best today is ${today.toFixed(1)} s.`)),
    actions: [{ label: 'Daily course', value: 'daily' }, { label: 'Close', value: null, primary: true }],
  }).then((v) => {
    if (v === 'daily') {
      mode = 'daily';
      load();
    }
  });
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.course');
    if (!b) return;
    mode = 'course';
    level = Number(b.dataset.n);
    store.set('level', level);
    b.closest('dialog')?.closeWith(null);
    load();
  });
}

function openMenu() {
  pause();
  openDialog({
    title: 'Marble',
    body: el(
      'div',
      {},
      el('p', {}, 'Roll the marble down the course to the chequered goal. Put a finger down anywhere and drag the way you want to roll: the further you drag, the harder it rolls. Tap with a second finger (or press Jump) to hop over gaps.'),
      el('p', {}, 'Blue ice is slippery, brown mud is slow, arrow pads fling you along. Fall off and you start again from the last checkpoint stripe. Each gem takes a second off your time.'),
      el('p', { class: 'muted' }, 'Keys: arrows or W A S D roll, space jumps, R restarts, P pauses.'),
      toggle(
        'Tilt to roll',
        settings.get('tilt'),
        async (v) => {
          settings.set('tilt', v);
          if (v) await startTilt();
        },
        'Lean the phone; any tap jumps',
      ),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparkles and confetti'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('courses-btn').addEventListener('click', openCourses);
for (const [id, name] of [['menu-btn', 'settings'], ['courses-btn', 'grid'], ['retry-btn', 'flag']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

load();
if (host) {
  host.hide('menu-btn', 'courses-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
