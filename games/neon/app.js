import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { randomSeed } from './core/rng.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { W, H, SHIP_R, newGame, step, multOf, streamsOf } from './js/neon.js';

// A Long Game fight (core/challenge.js): survive for spec.survive seconds.
const host = challengeHost();

const store = makeStore('neon');
const ach = makeAchievements('neon', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, sticks: 'twin' });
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

let lastFire = 0;
const sfx = {
  fire() {
    const ac = audio();
    if (!ac || ac.currentTime - lastFire < 0.12) return;
    lastFire = ac.currentTime;
    tone(ac, { freq: 1500, duration: 0.03, gain: 0.012, type: 'square' });
  },
  kill(big) {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: big ? 0.35 : 0.09, freq: big ? 300 : 1600, gain: big ? 0.3 : 0.12 });
  },
  spark() {
    const ac = audio();
    if (ac) tone(ac, { freq: 1900 + Math.random() * 300, duration: 0.04, gain: 0.02, type: 'sine' });
  },
  bomb() {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.9, freq: 180, gain: 0.4 });
    tone(ac, { freq: 90, duration: 0.6, gain: 0.12, type: 'sawtooth' });
  },
  death() {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.7, freq: 240, gain: 0.4 });
    [440, 330, 220].forEach((f, i) => tone(ac, { freq: f, duration: 0.18, gain: 0.06, when: i * 0.12, type: 'triangle' }));
  },
  extra() {
    const ac = audio();
    if (ac) [783.99, 1046.5, 1318.5].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.05, when: i * 0.06, type: 'square' }));
  },
  swarm() {
    const ac = audio();
    if (ac) [220, 233, 220, 233].forEach((f, i) => tone(ac, { freq: f, duration: 0.1, gain: 0.05, when: i * 0.1, type: 'sawtooth' }));
  },
};

// ---------- The warping grid ----------
// A sheet of points on springs. Explosions push them out; they settle back.
const GAP = 24;
const GX = Math.round(W / GAP) + 1;
const GY = Math.round(H / GAP) + 1;
const grid = Array.from({ length: GX * GY }, (_, i) => {
  const x = (i % GX) * (W / (GX - 1));
  const y = Math.floor(i / GX) * (H / (GY - 1));
  return { hx: x, hy: y, x, y, vx: 0, vy: 0 };
});
function push(x, y, power, radius) {
  for (const p of grid) {
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 0.1) {
      const f = power * (1 - d / radius);
      p.vx += (dx / d) * f;
      p.vy += (dy / d) * f;
    }
  }
}
function settleGrid(dt) {
  for (const p of grid) {
    p.vx += (p.hx - p.x) * 60 * dt;
    p.vy += (p.hy - p.y) * 60 * dt;
    p.vx *= Math.exp(-dt * 5);
    p.vy *= Math.exp(-dt * 5);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// ---------- Game ----------

let s = null;
let phase = 'ready'; // ready | playing | paused | over
let shake = 0;
let bombUsed = false;
let bestMult = 1;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;

function reset() {
  const spec = host?.spec;
  s = newGame({ seed: spec?.seed ?? randomSeed(), lives: spec?.lives ?? 3, pace: spec?.pace ?? 1, bombs: spec?.bombs ?? 3 });
  phase = 'ready';
  bombUsed = false;
  bestMult = 1;
  particles.clear();
  overlay(settings.get('sticks') === 'twin' ? 'Left thumb flies · right thumb aims' : 'Drag to fly · it aims by itself', 'Tap to start');
  hud();
}

function go() {
  if (phase === 'over' && host) return;
  if (phase === 'over') return reset();
  if (phase === 'ready' || phase === 'paused') {
    phase = 'playing';
    hideOverlay();
  }
}

const effects = () => settings.get('effects') && !reduced.matches;
function burst(x, y, color, count, speed) {
  if (!effects()) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.8);
    particles.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: 1.4 + Math.random() * 1.8, gravity: 0, drag: 2.6, life: 0.5 + Math.random() * 0.6 });
  }
}

function handle(events) {
  for (const e of events) {
    if (e.type === 'fire') sfx.fire();
    else if (e.type === 'kill') {
      const big = e.kind === 'well';
      sfx.kill(big);
      burst(e.x, e.y, pal()[e.kind], big ? 60 : 18, big ? 300 : 180);
      push(e.x, e.y, big ? 500 : 140, big ? 160 : 70);
      if (big) {
        shake = 8;
        ach.unlock('well');
      }
      if (!host) ach.add('kills-1000');
    } else if (e.type === 'hit') {
      burst(e.x, e.y, pal().well, 4, 120);
      push(e.x, e.y, 60, 50);
    } else if (e.type === 'spark') {
      sfx.spark();
      bestMult = Math.max(bestMult, e.mult);
      if (!host) {
        ach.at('mult-10', e.mult);
        ach.at('mult-20', e.mult);
        if (streamsOf(s) >= 4) ach.unlock('streams-4');
      }
    } else if (e.type === 'bomb') {
      sfx.bomb();
      bombUsed = true;
      push(e.x, e.y, 900, 400);
      if (effects()) {
        shake = 14;
        particles.ring(e.x, e.y, pal().ship, 260, 8);
        particles.flash = 0.5;
      }
    } else if (e.type === 'death') {
      sfx.death();
      navigator.vibrate?.(120);
      push(e.x, e.y, 700, 260);
      burst(e.x, e.y, pal().ship, 70, 320);
      if (effects()) shake = 16;
    } else if (e.type === 'extra') {
      sfx.extra();
      toast(e.what === 'life' ? 'Extra life!' : 'Extra bomb!', { duration: 1200 });
    } else if (e.type === 'swarm') {
      sfx.swarm();
    } else if (e.type === 'over') gameOver();
  }
  if (phase === 'playing' && host && s.t >= host.spec.survive) {
    phase = 'over';
    sfx.extra();
    overlay('You held the arena!');
    host.finish({ won: true, lost: host.spec.lives - s.lives, timeMs: s.t * 1000 });
  }
  if (!host && phase === 'playing' && !bombUsed) ach.at('no-bomb-90', Math.floor(s.t));
  hud();
}

function gameOver() {
  phase = 'over';
  if (host) {
    overlay('Out of lives');
    host.finish({ won: false, p: Math.min(0.9, s.t / host.spec.survive) });
    return;
  }
  ach.at('survive-60', Math.floor(s.t));
  ach.at('score-50000', s.score);
  ach.at('score-250000', s.score);
  const best = store.get('best', 0);
  if (s.score > best) store.set('best', s.score);
  store.set('bestTime', Math.max(store.get('bestTime', 0), Math.floor(s.t)));
  overlay(s.score > best ? `New best: ${s.score.toLocaleString()}!` : `Game over · ${s.score.toLocaleString()}`, `${fmt(s.t)} survived · best ×${bestMult} · tap to play again`);
}
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------- Input ----------
// Twin sticks: a finger on the left half flies, on the right half aims.
// A stick is measured from where the finger first landed. With no aim
// stick the ship aims at the nearest enemy. The mouse aims at the cursor.

const sticks = new Map(); // pointerId → { role, ox, oy, x, y }
let mouseAim = null;
const keys = new Set();
const toWorld = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
};
const RADIUS = 46; // stick travel in world units

$('stage').addEventListener('pointerdown', (e) => {
  if (phase !== 'playing') {
    go();
    return;
  }
  $('stage').setPointerCapture?.(e.pointerId);
  const p = toWorld(e);
  if (e.pointerType === 'mouse') {
    mouseAim = p;
    return;
  }
  const twin = settings.get('sticks') === 'twin';
  const role = twin && p.x > W / 2 && ![...sticks.values()].some((st) => st.role === 'aim') ? 'aim' : ![...sticks.values()].some((st) => st.role === 'move') ? 'move' : 'aim';
  sticks.set(e.pointerId, { role, ox: p.x, oy: p.y, x: p.x, y: p.y });
});
$('stage').addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    if (phase === 'playing') mouseAim = toWorld(e);
    return;
  }
  const st = sticks.get(e.pointerId);
  if (!st) return;
  const p = toWorld(e);
  // The base follows a finger that strays past the rim, so turning is quick.
  const dx = p.x - st.ox;
  const dy = p.y - st.oy;
  const d = Math.hypot(dx, dy);
  if (d > RADIUS) {
    st.ox = p.x - (dx / d) * RADIUS;
    st.oy = p.y - (dy / d) * RADIUS;
  }
  st.x = p.x;
  st.y = p.y;
});
const lift = (e) => sticks.delete(e.pointerId);
$('stage').addEventListener('pointerup', lift);
$('stage').addEventListener('pointercancel', lift);
$('stage').addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (mouseAim = null));
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Enter' || (e.key === ' ' && phase !== 'playing')) go();
  else if (e.key === 'p' || e.key === 'Escape') pause();
  else if (e.key === ' ' || e.key === 'b') wantBomb = true;
  else if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) keys.add(e.key.toLowerCase());
  else return;
  e.preventDefault();
});
document.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && pause());

let wantBomb = false;
$('bomb-btn').addEventListener('click', () => {
  if (phase === 'playing') wantBomb = true;
});

function controls() {
  const c = { move: { x: 0, y: 0 }, aim: null, bomb: wantBomb };
  wantBomb = false;
  if (keys.has('a')) c.move.x -= 1;
  if (keys.has('d')) c.move.x += 1;
  if (keys.has('w')) c.move.y -= 1;
  if (keys.has('s')) c.move.y += 1;
  const ax = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
  const ay = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
  if (ax || ay) c.aim = Math.atan2(ay, ax);
  for (const st of sticks.values()) {
    const dx = st.x - st.ox;
    const dy = st.y - st.oy;
    const d = Math.hypot(dx, dy);
    if (st.role === 'move') c.move = { x: dx / RADIUS, y: dy / RADIUS };
    else if (d > 8) c.aim = Math.atan2(dy, dx);
  }
  if (mouseAim && s.ship && c.aim == null) c.aim = Math.atan2(mouseAim.y - s.ship.y, mouseAim.x - s.ship.x);
  return c;
}

function pause() {
  if (phase !== 'playing') return;
  phase = 'paused';
  sticks.clear();
  overlay('Paused', 'Tap to carry on');
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'playing') handle(step(s, dt, controls()));
  particles.step(dt);
  settleGrid(dt);
  shake = Math.max(0, shake - dt * 40);
  draw(t / 1000);
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const NAMES = ['arena', 'grid', 'ship', 'shot', 'spark', 'drift', 'seek', 'split', 'mini', 'dodge', 'well'];
const pal = () => (palette ||= Object.fromEntries(NAMES.map((n) => [n, css(`--${n}`)])));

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

function shape(e, time) {
  const r = e.r;
  ctx.beginPath();
  if (e.kind === 'drift') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.75, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.75, 0);
    ctx.closePath();
  } else if (e.kind === 'seek') {
    ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    ctx.moveTo(-r * 0.8, 0);
    ctx.lineTo(0, -r * 0.8);
    ctx.lineTo(r * 0.8, 0);
    ctx.lineTo(0, r * 0.8);
    ctx.closePath();
  } else if (e.kind === 'split') {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.5, a, a + Math.PI * 1.2);
    }
  } else if (e.kind === 'mini') {
    ctx.moveTo(r, 0);
    ctx.lineTo(-r * 0.7, -r * 0.8);
    ctx.lineTo(-r * 0.7, r * 0.8);
    ctx.closePath();
  } else if (e.kind === 'dodge') {
    ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
    ctx.moveTo(-r * 0.85, -r * 0.85);
    ctx.lineTo(r * 0.85, r * 0.85);
    ctx.moveTo(r * 0.85, -r * 0.85);
    ctx.lineTo(-r * 0.85, r * 0.85);
  } else if (e.kind === 'well') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const pulse = (time * 1.5) % 1;
    ctx.moveTo(r * (1.3 + pulse), 0);
    ctx.arc(0, 0, r * (1.3 + pulse), 0, Math.PI * 2);
  }
}

function draw(time) {
  const p = pal();
  ctx.save();
  if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.fillStyle = p.arena;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  // Grid.
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 0; y < GY; y++) {
    for (let x = 0; x < GX; x++) {
      const q = grid[y * GX + x];
      if (x) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    }
  }
  for (let x = 0; x < GX; x++) {
    for (let y = 0; y < GY; y++) {
      const q = grid[y * GX + x];
      if (y) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = p.ship;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.globalAlpha = 1;
  const glow = effects();
  ctx.globalCompositeOperation = 'lighter';
  // Sparks.
  ctx.fillStyle = p.spark;
  for (const d of s.drops) {
    ctx.globalAlpha = d.life < 1 ? (Math.floor(d.life * 10) % 2 ? 0.3 : 1) : 1;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(time * 4);
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // Enemies.
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  for (const e of s.enemies) {
    const color = p[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.warn > 0) {
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 18));
      ctx.scale(1 + e.warn, 1 + e.warn);
    }
    ctx.rotate(e.kind === 'seek' || e.kind === 'split' ? e.spin : e.kind === 'mini' ? Math.atan2(e.vy, e.vx) : 0);
    if (e.kind === 'drift') ctx.scale(1, 1 + 0.12 * Math.sin(e.spin * 2));
    ctx.strokeStyle = color;
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
    shape(e, time);
    ctx.stroke();
    ctx.restore();
  }
  // Bullets.
  ctx.strokeStyle = p.shot;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const b of s.bullets) {
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.014, b.y - b.vy * 0.014);
  }
  ctx.stroke();
  // Ship.
  const sh = s.ship;
  if (sh && !(sh.shield > 0 && Math.floor(time * 12) % 2)) {
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.aim ?? sh.a);
    ctx.strokeStyle = p.ship;
    ctx.lineWidth = 2.5;
    if (glow) {
      ctx.shadowColor = p.ship;
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.moveTo(SHIP_R * 1.4, 0);
    ctx.lineTo(-SHIP_R, -SHIP_R);
    ctx.lineTo(-SHIP_R * 0.4, 0);
    ctx.lineTo(-SHIP_R, SHIP_R);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  particles.draw(ctx, { width: W, height: H, additive: true });
  ctx.globalCompositeOperation = 'source-over';
  // Thumb sticks.
  ctx.lineWidth = 2;
  for (const st of sticks.values()) {
    ctx.strokeStyle = st.role === 'move' ? p.ship : p.shot;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(st.ox, st.oy, RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------- Screen ----------

function hud() {
  $('score').textContent = s.score.toLocaleString();
  $('mult').textContent = `×${multOf(s)}`;
  $('lives').textContent = '▲'.repeat(Math.max(0, Math.min(6, s.lives)));
  $('bomb-count').textContent = s.bombs;
  $('bomb-btn').disabled = !s.bombs;
  $('best').textContent = host ? `Hold on ${fmt(Math.max(0, host.spec.survive - s.t))}` : `Best ${Math.max(store.get('best', 0), s.score).toLocaleString()}`;
  if (host && phase === 'playing') host.progress(Math.min(0.95, s.t / host.spec.survive));
}
function overlay(title, sub = '') {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
}
function hideOverlay() {
  $('overlay').hidden = true;
}

function openMenu() {
  pause();
  openDialog({
    title: 'Neon',
    body: el(
      'div',
      {},
      el('p', {}, 'Twin sticks: put your left thumb down anywhere on the left half and drag to fly; put your right thumb down on the right half and drag to aim. Your guns fire by themselves, and aim at the nearest enemy when your right thumb is up. Bombs clear the arena.'),
      el('p', {}, 'Every kill drops a spark: fly over it to raise the multiplier. Enough sparks add a third and fourth gun. Lose a life and you lose half your sparks.'),
      el('p', { class: 'muted' }, 'Keys: W A S D fly, arrows aim (or the mouse), space for a bomb, P pauses.'),
      el('div', { class: 'stat-grid' }, el('div', { class: 'stat' }, el('b', {}, store.get('best', 0).toLocaleString()), el('span', {}, 'Best score')), el('div', { class: 'stat' }, el('b', {}, fmt(store.get('bestTime', 0))), el('span', {}, 'Longest game'))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Controls'), segmented('sticks', [['twin', 'Twin sticks'], ['one', 'One thumb']], settings.get('sticks'), (v) => settings.set('sticks', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Glow, sparks and shake'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'New game', value: 'new' }, { label: 'Carry on', value: null, primary: true }],
  }).then((v) => v === 'new' && reset());
}
$('menu-btn').addEventListener('click', openMenu);
$('menu-btn').prepend(icon('settings', { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

reset();
if (host) {
  host.hide('menu-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
