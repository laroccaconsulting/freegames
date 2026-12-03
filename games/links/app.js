import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { mulberry32 } from './core/rng.js';
import { dailySeed, dateKey } from './core/golf.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { W, H, BALL_R, CUP_R, HOLES, newBall, putt, step, spinnerAt } from './js/links.js';

// A Long Game fight (core/challenge.js): one hole or three, under a total.
const host = challengeHost();

const store = makeStore('links');
const ach = makeAchievements('links', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, guide: true });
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
});

const sfx = {
  putt(p) {
    const ac = audio();
    if (ac) tone(ac, { freq: 300 + p * 300, duration: 0.05, gain: 0.08, type: 'triangle' });
  },
  wall(speed) {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 500, gain: Math.min(0.15, speed / 3000) });
  },
  bumper() {
    const ac = audio();
    if (ac) tone(ac, { freq: 620, duration: 0.08, gain: 0.05, type: 'square' });
  },
  water() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.4, freq: 1400, gain: 0.12 });
  },
  sunk() {
    const ac = audio();
    if (!ac) return;
    tone(ac, { freq: 520, duration: 0.06, gain: 0.07, type: 'sine' });
    tone(ac, { freq: 390, duration: 0.09, gain: 0.07, type: 'sine', when: 0.08 });
  },
  cheer: () => sounds.win(),
};

// ---------- Rounds ----------

const MODES = {
  full: { name: 'All 12', holes: HOLES.map((_, i) => i) },
  front: { name: 'Front 6', holes: [0, 1, 2, 3, 4, 5] },
  back: { name: 'Back 6', holes: [6, 7, 8, 9, 10, 11] },
  daily: { name: 'Daily 3' },
};
const dailyHoles = () => {
  const random = mulberry32(dailySeed('links', dateKey()));
  const out = [];
  while (out.length < 3) {
    const h = Math.floor(random() * HOLES.length);
    if (!out.includes(h)) out.push(h);
  }
  return out;
};
const MAX_PER_HOLE = 10;

let mode = store.get('mode', 'full');
if (!MODES[mode]) mode = 'full';
let round = null; // { holes, k, scores: [], water: 0 }
let hole = null;
let b = null;
let phase = 'aim'; // aim | roll | sunk | done
let aim = null; // { x0, y0, x, y }
let trail = [];
let sunkT = 0;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;

function startRound() {
  const holes = host ? host.spec.holes : mode === 'daily' ? dailyHoles() : MODES[mode].holes;
  round = { holes, k: 0, scores: [], water: 0 };
  startHole();
}
function startHole() {
  hole = HOLES[round.holes[round.k]];
  b = newBall(hole);
  phase = 'aim';
  trail = [];
  particles.clear();
  $('overlay').hidden = true;
  hud();
}
const total = () => round.scores.reduce((n, x) => n + x, 0);
const parSoFar = () => round.holes.slice(0, round.scores.length).reduce((n, i) => n + HOLES[i].par, 0);

const NAMES = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
function holed() {
  phase = 'sunk';
  sunkT = 0;
  trail = [];
  const strokes = b.strokes;
  round.scores.push(strokes);
  const diff = strokes - hole.par;
  const name = strokes === 1 ? 'Hole in one!' : NAMES[diff] ?? `${diff > 0 ? '+' : ''}${diff}`;
  if (strokes === 1 || diff < 0) sfx.cheer();
  else sfx.sunk();
  if (fxOn()) {
    for (let i = 0; i < (diff < 0 ? 3 : 1); i++) particles.burst(hole.cup[0], hole.cup[1], ['#ffd54a', '#ffffff', '#ff7a8a'][i], 'spark', { count: 18, speed: 180 });
  }
  if (!host) {
    if (strokes === 1) {
      ach.unlock('ace');
      ach.add('aces-5');
    }
    if (diff === -1) ach.unlock('birdie');
    const bests = store.get('holeBest', {});
    const i = round.holes[round.k];
    if (bests[i] == null || strokes < bests[i]) bests[i] = strokes;
    store.set('holeBest', bests);
  }
  hud();
  if (host && total() > host.spec.max) return fail();
  const last = round.k === round.holes.length - 1;
  overlay(name, `${strokes} stroke${strokes > 1 ? 's' : ''} · par ${hole.par}${last ? '' : ' · tap for the next hole'}`);
  if (last) setTimeout(finishRound, 1200);
}

function pickUp() {
  // Too many strokes: the hole is scored at the most and the round goes on.
  round.scores.push(MAX_PER_HOLE);
  phase = 'sunk';
  hud();
  if (host) return fail();
  const last = round.k === round.holes.length - 1;
  overlay('Picked up', `${MAX_PER_HOLE} strokes is the most a hole can take${last ? '' : ' · tap for the next hole'}`);
  if (last) setTimeout(finishRound, 1200);
}

function fail() {
  phase = 'done';
  host.finish({ won: false, moves: total(), par: host.spec.par, p: round.scores.length / round.holes.length * 0.8 });
}

function nextHole() {
  if (phase !== 'sunk' || round.k >= round.holes.length - 1) return;
  round.k++;
  startHole();
}

function finishRound() {
  phase = 'done';
  const t = total();
  const par = round.holes.reduce((n, i) => n + HOLES[i].par, 0);
  if (host) return host.finish({ won: t <= host.spec.max, moves: t, par });
  ach.add('rounds-10');
  if (mode === 'full') {
    ach.unlock('round');
    if (t < par) ach.unlock('under-par');
    if (!round.water) ach.unlock('dry');
  }
  if (mode === 'daily') {
    ach.unlock('daily');
    const k = `daily:${dateKey()}`;
    const best = store.get(k, null);
    if (best == null || t < best) store.set(k, t);
  }
  const k = `best:${mode}`;
  const best = store.get(k, null);
  const isBest = mode !== 'daily' && (best == null || t < best);
  if (isBest) store.set(k, t);
  overlay(isBest ? 'New best round!' : 'Round over', `${t} strokes · par ${par} · tap to play again`);
  showCard(true);
}

// ---------- Input ----------

const toWorld = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
};
const PULL = 170; // world px of pull for full power
function aimShot() {
  if (!aim) return null;
  const dx = aim.x0 - aim.x;
  const dy = aim.y0 - aim.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return null;
  return { angle: Math.atan2(dy, dx), power: Math.min(1, len / PULL) };
}
canvas.addEventListener('pointerdown', (e) => {
  if (phase === 'sunk') return host ? (round.k < round.holes.length - 1 ? nextHole() : null) : nextHole();
  if (phase === 'done') return host ? null : startRound();
  if (phase !== 'aim') return;
  const p = toWorld(e);
  canvas.setPointerCapture?.(e.pointerId);
  aim = { x0: p.x, y0: p.y, x: p.x, y: p.y };
});
canvas.addEventListener('pointermove', (e) => {
  if (!aim) return;
  const p = toWorld(e);
  aim.x = p.x;
  aim.y = p.y;
});
canvas.addEventListener('pointerup', () => {
  const shot = aimShot();
  aim = null;
  if (!shot || phase !== 'aim') return;
  putt(b, shot.angle, shot.power);
  sfx.putt(shot.power);
  phase = 'roll';
  trail = [];
  hud();
});
canvas.addEventListener('pointercancel', () => (aim = null));

// Keys: arrows turn, space charges and lets go.
let keyAngle = -Math.PI / 2;
let charge = null;
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    keyAngle += e.key === 'ArrowLeft' ? -0.05 : 0.05;
    e.preventDefault();
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (phase === 'sunk') nextHole();
    else if (phase === 'done' && !host) startRound();
    else if (phase === 'aim' && charge == null) charge = 0;
  }
});
document.addEventListener('keyup', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && charge != null && phase === 'aim') {
    putt(b, keyAngle, Math.max(0.05, charge));
    sfx.putt(charge);
    charge = null;
    phase = 'roll';
    hud();
  }
});

// ---------- Loop ----------

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (!document.querySelector('dialog[open]')) {
    if (charge != null) charge = Math.min(1, charge + dt * 0.6);
    step(b, hole, dt);
    if (phase === 'roll') {
      trail.push([b.x, b.y]);
      if (trail.length > 24) trail.shift();
    }
    for (const e of b.events) {
      if (e.type === 'wall' || e.type === 'spinner') sfx.wall(e.speed);
      else if (e.type === 'bumper') {
        sfx.bumper();
        if (fxOn()) particles.ring(e.x, e.y, pal().bumper, 30);
      } else if (e.type === 'water') {
        sfx.water();
        round.water++;
        if (fxOn()) particles.burst(e.x, e.y, pal().water, 'spark', { count: 16, speed: 90 });
        toast('Splash! One stroke added.', { duration: 1200 });
        phase = 'aim';
        hud();
      } else if (e.type === 'stop') {
        phase = 'aim';
        trail = [];
        if (b.strokes >= MAX_PER_HOLE) pickUp();
        else if (host && total() + b.strokes >= host.spec.max + 1) fail();
        hud();
      } else if (e.type === 'sunk') holed();
    }
    b.events.length = 0;
    sunkT += dt;
    if (host && phase === 'roll') host.progress(Math.min(0.9, round.scores.length / round.holes.length));
  }
  particles.step(dt);
  draw(t / 1000);
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    rough: css('--rough'),
    green: css('--green'),
    green2: css('--green-2'),
    rail: css('--rail'),
    railHi: css('--rail-hi'),
    sand: css('--sand'),
    water: css('--water'),
    bumper: css('--bumper'),
    ball: css('--ball'),
    flag: css('--flag'),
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

const path = (poly) => {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

function draw(time) {
  const p = pal();
  ctx.fillStyle = p.rough;
  ctx.fillRect(0, 0, W, H);
  // Fairway with mowing stripes.
  ctx.save();
  path(hole.shape);
  ctx.clip();
  for (let y = 0; y < H; y += 30) {
    ctx.fillStyle = (y / 30) % 2 ? p.green : p.green2;
    ctx.fillRect(0, y, W, 30);
  }
  // Slopes: chevrons drifting the way they push.
  for (const s of hole.slopes || []) {
    ctx.save();
    path(s.poly);
    ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fill();
    const ang = Math.atan2(s.ay, s.ax);
    const xs = s.poly.map((q) => q[0]);
    const ys = s.poly.map((q) => q[1]);
    const off = (time * 18) % 26;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    for (let y = Math.min(...ys) - 26; y < Math.max(...ys) + 26; y += 26) {
      for (let x = Math.min(...xs) + 15; x < Math.max(...xs); x += 30) {
        const cx = x + Math.cos(ang) * off;
        const cy = y + Math.sin(ang) * off;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(ang - 0.7) * 7, cy - Math.sin(ang - 0.7) * 7);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx - Math.cos(ang + 0.7) * 7, cy - Math.sin(ang + 0.7) * 7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Sand and water.
  for (const s of hole.sand || []) {
    path(s);
    ctx.fillStyle = p.sand;
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    const xs = s.map((q) => q[0]);
    const ys = s.map((q) => q[1]);
    for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 7) for (let x = Math.min(...xs) + ((y * 3) % 9); x < Math.max(...xs); x += 11) ctx.fillRect(x, y, 1.5, 1.5);
  }
  for (const w of hole.water || []) {
    path(w);
    ctx.fillStyle = p.water;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    const xs = w.map((q) => q[0]);
    const ys = w.map((q) => q[1]);
    for (let y = Math.min(...ys) + 12; y < Math.max(...ys); y += 18) {
      ctx.beginPath();
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 4) {
        const yy = y + Math.sin(x / 9 + time * 2 + y) * 2;
        if (x === Math.min(...xs)) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  // Tee mat.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(hole.tee[0] - 14, hole.tee[1] - 8, 28, 16);
  // Rails: the fairway edge and blocks.
  ctx.lineJoin = 'round';
  path(hole.shape);
  ctx.strokeStyle = p.rail;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = p.railHi;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const blk of hole.blocks || []) {
    path(blk);
    ctx.fillStyle = p.rail;
    ctx.fill();
    ctx.strokeStyle = p.railHi;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Bumpers.
  for (const bp of hole.bumpers || []) {
    ctx.fillStyle = p.bumper;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, bp.r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Cup and flag.
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(hole.cup[0], hole.cup[1], CUP_R, 0, Math.PI * 2);
  ctx.fill();
  const near = Math.hypot(b.x - hole.cup[0], b.y - hole.cup[1]) < 60;
  if (!near && !b.sunk) {
    ctx.strokeStyle = '#eeeeee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hole.cup[0], hole.cup[1]);
    ctx.lineTo(hole.cup[0], hole.cup[1] - 36);
    ctx.stroke();
    ctx.fillStyle = p.flag;
    const wave = Math.sin(time * 4) * 2;
    ctx.beginPath();
    ctx.moveTo(hole.cup[0], hole.cup[1] - 36);
    ctx.lineTo(hole.cup[0] + 20, hole.cup[1] - 30 + wave);
    ctx.lineTo(hole.cup[0], hole.cup[1] - 24);
    ctx.fill();
  }
  // Windmill bars.
  for (const sp of hole.spinners || []) {
    const [[ax, ay], [bx, by]] = spinnerAt(sp, b.t);
    ctx.strokeStyle = p.railHi;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = p.rail;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = p.rail;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Trail and ball.
  if (trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  if (!b.sunk) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(b.x + 2, b.y + 2, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.ball;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Aim: a dotted line the way the ball will go, longer for more power.
  const shot = aimShot() || (charge != null ? { angle: keyAngle, power: charge } : phase === 'aim' && !aim ? { angle: keyAngle, power: 0, idle: true } : null);
  if (shot && phase === 'aim' && !(shot.idle && !keyUsed)) {
    const len = 20 + shot.power * 150;
    const col = shot.power > 0.8 ? '#ff6b5a' : shot.power > 0.5 ? '#ffd54a' : '#ffffff';
    ctx.fillStyle = col;
    if (settings.get('guide')) {
      for (let d = 12; d < len; d += 9) {
        ctx.globalAlpha = 1 - d / (len + 20);
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(shot.angle) * d, b.y + Math.sin(shot.angle) * d, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Power ring around the ball.
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shot.power);
    ctx.stroke();
  }
  particles.draw(ctx, { width: W, height: H });
}
let keyUsed = false;
document.addEventListener('keydown', (e) => {
  if (e.key.startsWith('Arrow')) keyUsed = true;
});

// ---------- Screen ----------

function hud() {
  $('hole').textContent = `${round.k + 1}/${round.holes.length}`;
  $('strokes').textContent = b.strokes;
  const so = total() - parSoFar();
  const run = round.scores.length ? ` · ${so === 0 ? 'even' : so > 0 ? `+${so}` : so}` : '';
  $('sub').textContent = `${hole.name} · par ${hole.par}${host ? ` · ${host.spec.max - total() - b.strokes} left` : run}`;
}
function overlay(title, sub) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
}

function showCard(final = false) {
  const rows = round.holes.map((i, k) =>
    el('tr', {}, el('td', {}, `${k + 1}. ${HOLES[i].name}`), el('td', {}, HOLES[i].par), el('td', { class: round.scores[k] != null && round.scores[k] < HOLES[i].par ? 'under' : '' }, round.scores[k] ?? '–'), el('td', {}, store.get('holeBest', {})[i] ?? '–')),
  );
  const par = round.holes.reduce((n, i) => n + HOLES[i].par, 0);
  openDialog({
    title: final ? 'Scorecard' : `Scorecard · ${MODES[mode]?.name ?? ''}`,
    body: el(
      'div',
      {},
      el('table', { class: 'card-table' }, el('thead', {}, el('tr', {}, el('th', {}, 'Hole'), el('th', {}, 'Par'), el('th', {}, 'You'), el('th', {}, 'Best'))), el('tbody', {}, ...rows), el('tfoot', {}, el('tr', {}, el('td', {}, 'Total'), el('td', {}, par), el('td', {}, total() || '–'), el('td', {}, store.get(`best:${mode}`, null) ?? '–')))),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}

function openModes() {
  let pick = mode;
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Play all twelve holes, half the course, or today’s three holes (the same for everyone).'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Round'), segmented('mode', Object.entries(MODES).map(([k, m]) => [k, m.name]), pick, (v) => (pick = v))),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Tee off', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    mode = pick;
    store.set('mode', mode);
    startRound();
  });
}

function openMenu() {
  openDialog({
    title: 'Little Links',
    body: el(
      'div',
      {},
      el('p', {}, 'Put a finger anywhere on the course and pull back, like a slingshot: the further you pull, the harder the putt. Let go to hit. Sink the ball in as few strokes as you can.'),
      el('p', {}, 'Bank off the rails, bounce off the red bumpers, time the windmill bars. Sand slows the ball, slopes push it, and water costs a stroke and puts you back where you hit from. Ten strokes is the most a hole can take.'),
      el('p', { class: 'muted' }, 'Keys: ← → aim, hold space for power and let go.'),
      toggle('Aiming dots', settings.get('guide'), (v) => settings.set('guide', v), 'Dots in the direction of the putt'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparkles and splashes'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
$('card-btn').addEventListener('click', () => showCard());
for (const [id, name] of [['menu-btn', 'settings'], ['modes-btn', 'flag'], ['card-btn', 'chart']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

startRound();
if (host) {
  host.hide('menu-btn', 'modes-btn', 'card-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
