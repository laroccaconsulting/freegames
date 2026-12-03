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
import ACHIEVEMENTS from './achievements.js';
import { W, H, BALL_R, WALLS, BUMPERS, TARGETS, LANES, SAUCER, PLUNGER, MISSIONS, newTable, setFlipper, launch, step, missionOf, flipperEnds } from './js/flipside.js';

// A Long Game fight (core/challenge.js): reach a score or finish a mission.
const host = challengeHost();

const store = makeStore('flipside');
const ach = makeAchievements('flipside', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, vibrate: true });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fxOn = () => settings.get('effects') && !reduced.matches;
const fmt = (n) => n.toLocaleString('en-US');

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

const buzz = (ms) => {
  if (!settings.get('vibrate')) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
};
const sfx = {
  flip() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.04, freq: 900, gain: 0.08 });
  },
  bumper() {
    const ac = audio();
    if (ac) tone(ac, { freq: 520 + Math.random() * 80, duration: 0.07, gain: 0.06, type: 'square' });
  },
  sling() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 1800, gain: 0.08 });
  },
  wall(speed) {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.03, freq: 600, gain: Math.min(0.08, speed / 12000) });
  },
  ding(f = 880) {
    const ac = audio();
    if (ac) tone(ac, { freq: f, duration: 0.12, gain: 0.05, type: 'sine' });
  },
  launch(p) {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.15, freq: 300 + p * 400, gain: 0.15 });
  },
  drain() {
    const ac = audio();
    if (ac) [330, 262, 196].forEach((f, i) => tone(ac, { freq: f, duration: 0.18, gain: 0.06, when: i * 0.15, type: 'triangle' }));
  },
  fanfare() {
    const ac = audio();
    if (ac) [523, 659, 784, 1047].forEach((f, i) => tone(ac, { freq: f, duration: 0.14, gain: 0.05, when: i * 0.09, type: 'square' }));
  },
};

// ---------- The game ----------

let mode = store.get('mode', 'classic'); // classic (3 balls) | quick (1 ball)
let s = null;
let ended = false;
let charge = null; // plunger pull 0..1 while held
let lit = { bumpers: [0, 0, 0], targets: 0, lanes: 0, saucer: 0, mission: 0 };
let banner = null; // { text, t }
const trails = new Map();
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;
let recorded = false;

function start() {
  const balls = host ? host.spec.balls : mode === 'quick' ? 1 : 3;
  s = newTable({ balls, mission: host?.spec.mission ?? 0 });
  ended = false;
  recorded = false;
  charge = null;
  banner = { text: host ? hostGoal() : 'Hold, then let go to launch', t: 2.5 };
  particles.clear();
  trails.clear();
  $('overlay').hidden = true;
  hud();
}
const hostGoal = () => (host.spec.kind === 'score' ? `Score ${fmt(host.spec.target)}` : MISSIONS[host.spec.mission].name);

function finish() {
  ended = true;
  setFlipper(s, 'L', false);
  setFlipper(s, 'R', false);
  if (host) {
    const won = host.spec.kind === 'score' ? s.score >= host.spec.target : s.missionsDone > 0;
    const p = host.spec.kind === 'score' ? Math.min(0.95, s.score / host.spec.target) : Math.min(0.9, s.progress / MISSIONS[host.spec.mission].goal);
    host.finish({ won, timeMs: s.t * 1000, p });
    return;
  }
  record();
  const key = `best:${mode}`;
  const best = store.get(key, 0);
  const isBest = s.score > best;
  if (isBest) store.set(key, s.score);
  overlay(isBest && best ? 'New high score!' : 'Game over', `${fmt(s.score)} · ${s.missionsDone} mission${s.missionsDone === 1 ? '' : 's'} · tap to play again`);
  if (isBest) sounds.win();
}
function record() {
  if (recorded || host) return;
  recorded = true;
  if (s.score >= 100000) ach.unlock('score-100k');
  if (s.score >= 500000) ach.unlock('score-500k');
  if (mode === 'quick' && s.score >= 25000) ach.unlock('quick-25k');
}

// ---------- Input ----------

// Each touch holds the flipper on its side; while a ball waits in the
// plunger lane, a touch pulls the plunger instead.
const touches = new Map(); // pointerId -> 'L' | 'R' | 'P'
function press(kind) {
  if (kind === 'P') {
    if (charge == null) charge = 0;
    return;
  }
  setFlipper(s, kind, true);
  sfx.flip();
}
function release(kind) {
  if (kind === 'P') {
    if (charge != null && launch(s, charge)) sfx.launch(charge);
    charge = null;
    return;
  }
  const still = [...touches.values()].includes(kind) || keys.has(kind);
  if (!still) setFlipper(s, kind, false);
}
const readyToLaunch = () => s.balls.some((b) => b.inLane && b.y >= PLUNGER.y - 2 && Math.abs(b.vy) < 80);

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (ended) {
    if (!host) start();
    return;
  }
  const r = canvas.getBoundingClientRect();
  const kind = readyToLaunch() && s.balls.length === 1 ? 'P' : e.clientX - r.left < r.width / 2 ? 'L' : 'R';
  touches.set(e.pointerId, kind);
  canvas.setPointerCapture?.(e.pointerId);
  press(kind);
});
const lift = (e) => {
  const kind = touches.get(e.pointerId);
  if (!kind) return;
  touches.delete(e.pointerId);
  release(kind);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const keys = new Set();
const KEYMAP = { ArrowLeft: 'L', z: 'L', Z: 'L', Shift: 'L', ArrowRight: 'R', m: 'R', M: 'R', '/': 'R', ' ': 'P', ArrowDown: 'P', Enter: 'P' };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.repeat) return;
  const kind = KEYMAP[e.key];
  if (!kind) return;
  e.preventDefault();
  if (ended) {
    if (!host && kind === 'P') start();
    return;
  }
  keys.add(kind);
  press(kind);
});
document.addEventListener('keyup', (e) => {
  const kind = KEYMAP[e.key];
  if (!kind || !keys.has(kind)) return;
  keys.delete(kind);
  release(kind);
});

// ---------- Loop ----------

let last = 0;
function frame(time) {
  const dt = Math.min(0.033, (time - last) / 1000 || 0);
  last = time;
  const paused = Boolean(document.querySelector('dialog[open]')) || document.hidden;
  if (!paused && !ended) {
    if (charge != null) charge = Math.min(1, charge + dt * 1.4);
    step(s, dt);
    handle();
    if (host && !ended && (host.spec.kind === 'score' ? s.score >= host.spec.target : s.missionsDone > 0)) finish();
    else if (s.over && !ended) finish();
  }
  for (const k of ['targets', 'lanes', 'saucer', 'mission']) lit[k] = Math.max(0, lit[k] - dt);
  lit.bumpers = lit.bumpers.map((v) => Math.max(0, v - dt));
  if (banner) {
    banner.t -= dt;
    if (banner.t <= 0) banner = null;
  }
  particles.step(dt);
  draw(time / 1000);
  requestAnimationFrame(frame);
}

function say(text, t = 1.8) {
  banner = { text, t };
}

function handle() {
  for (const e of s.events) {
    switch (e.type) {
      case 'bumper': {
        sfx.bumper();
        const i = BUMPERS.findIndex((b) => b.x === e.x && b.y === e.y);
        if (i >= 0) lit.bumpers[i] = 0.15;
        if (fxOn()) particles.text(e.x, e.y - 24, `${e.points}`, pal().neon3, 14);
        buzz(8);
        break;
      }
      case 'sling':
        sfx.sling();
        buzz(6);
        break;
      case 'wall':
        sfx.wall(e.speed);
        break;
      case 'target':
        sfx.ding(700);
        lit.targets = 0.3;
        if (fxOn()) particles.burst(e.x, e.y, pal().neon1, 'spark', { count: 8, speed: 120 });
        break;
      case 'targetsAll':
        sfx.ding(990);
        say('Targets down!');
        break;
      case 'lane':
        sfx.ding(1170);
        lit.lanes = 0.3;
        break;
      case 'mult':
        say(`Bonus ×${e.mult}`);
        if (e.mult >= 5 && !host) ach.unlock('mult-5');
        break;
      case 'saucer':
        sfx.ding(520);
        lit.saucer = 1.2;
        if (fxOn()) particles.ring(SAUCER.x, SAUCER.y, pal().neon2, 30);
        break;
      case 'orbit':
        sfx.ding(1320);
        if (fxOn()) particles.text(301, 300, `${e.points}`, pal().neon2, 14);
        break;
      case 'mission':
        sfx.fanfare();
        lit.mission = 2;
        say(`${e.name}! +${fmt(e.points)}`, 2.4);
        if (fxOn()) for (const c of [pal().neon1, pal().neon2, pal().neon3]) particles.burst(W / 2, H / 2 - 60, c, 'spark', { count: 24, speed: 240 });
        if (!host) {
          ach.unlock('first-mission');
          ach.add('missions-25');
          if (s.missionsDone >= 5) ach.unlock('all-five');
        }
        break;
      case 'multiball':
        say('Multiball!', 2.4);
        if (!host) ach.unlock('multiball');
        break;
      case 'save':
        say('Ball saved');
        break;
      case 'drain':
        buzz(40);
        break;
      case 'ball-over':
        sfx.drain();
        if (!s.over) say(`Bonus ${fmt(e.bonus)}${e.mult > 1 ? ` (×${e.mult})` : ''}`, 2.2);
        touches.clear();
        keys.clear();
        break;
      case 'flip-hit':
        break;
    }
  }
  if (s.events.length) hud();
  s.events.length = 0;
}

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    table: css('--table'),
    table2: css('--table-2'),
    rail: css('--rail'),
    neon1: css('--neon-1'),
    neon2: css('--neon-2'),
    neon3: css('--neon-3'),
    flipper: css('--flipper'),
    off: css('--lamp-off'),
    steel: css('--steel'),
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

const glow = (color, blur) => {
  ctx.shadowColor = color;
  ctx.shadowBlur = fxOn() ? blur : 0;
};

function lamp(x, y, r, on, color) {
  ctx.fillStyle = on ? color : pal().off;
  glow(color, on ? 14 : 0);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function draw(time) {
  const p = pal();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.table2);
  g.addColorStop(1, p.table);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint art: the name and a star burst behind the bumpers.
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = p.rail;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.translate(166, 395);
  ctx.rotate(-0.12);
  ctx.fillText('FLIPSIDE', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = p.neon2;
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(165, 240);
    ctx.lineTo(165 + Math.cos(a) * 140, 240 + Math.sin(a) * 140);
    ctx.stroke();
  }
  ctx.restore();

  // Mission lamps across the middle.
  MISSIONS.forEach((m, i) => {
    const k = s.mission % MISSIONS.length;
    const done = !host && i < k;
    const current = i === k;
    lamp(96 + i * 35, 352, 6, done || (current && Math.sin(time * 8) > 0), current ? p.neon3 : p.neon1);
  });
  // Bonus multiplier lamps.
  for (let m = 2; m <= 5; m++) {
    lamp(120 + (m - 2) * 30, 450, 5, s.mult >= m, p.neon2);
    ctx.fillStyle = p.rail;
    ctx.globalAlpha = 0.7;
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`×${m}`, 120 + (m - 2) * 30, 468);
    ctx.globalAlpha = 1;
  }

  // Walls and rails.
  ctx.lineCap = 'round';
  for (const w of WALLS) {
    if (w.floor) continue;
    ctx.strokeStyle = w.kick ? p.neon1 : w.oneway ? p.off : p.rail;
    ctx.lineWidth = w.kick ? 4 : w.post ? 5 : 4;
    if (w.kick) glow(p.neon1, 10);
    ctx.beginPath();
    ctx.moveTo(...w.a);
    ctx.lineTo(...w.b);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Fill the slingshots and the space beside the guides.
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (const tri of [[[40, 395], [40, 450], [80, 488]], [[292, 395], [292, 450], [252, 488]]]) {
    ctx.beginPath();
    tri.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  }
  // Top lanes.
  LANES.forEach((x, i) => lamp(x, 78, 5, s.lanes[i], p.neon3));
  // Drop targets.
  TARGETS.forEach((t, i) => {
    if (s.targets[i]) {
      ctx.strokeStyle = p.off;
      ctx.lineWidth = 2;
    } else {
      ctx.strokeStyle = p.neon1;
      ctx.lineWidth = 6;
      glow(p.neon1, 8);
    }
    ctx.beginPath();
    ctx.moveTo(...t.a);
    ctx.lineTo(...t.b);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });
  // Saucer.
  ctx.fillStyle = '#0b0f1a';
  ctx.beginPath();
  ctx.arc(SAUCER.x, SAUCER.y, SAUCER.r + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = missionOf(s).id === 'lock' ? p.neon2 : p.off;
  ctx.lineWidth = 3;
  if (missionOf(s).id === 'lock') glow(p.neon2, 10);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Orbit arrow.
  const orbitOn = missionOf(s).id === 'orbit';
  ctx.fillStyle = orbitOn && Math.sin(time * 6) > 0 ? p.neon2 : p.off;
  ctx.beginPath();
  ctx.moveTo(301, 300);
  ctx.lineTo(311, 316);
  ctx.lineTo(291, 316);
  ctx.fill();
  // Bumpers.
  BUMPERS.forEach((b, i) => {
    const hot = lit.bumpers[i] > 0;
    ctx.fillStyle = hot ? '#ffffff' : p.neon1;
    glow(p.neon1, hot ? 26 : 10);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = p.table;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hot ? p.neon1 : p.neon3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
  // Plunger.
  const pull = charge ?? 0;
  ctx.fillStyle = p.off;
  ctx.fillRect(326, 612 + pull * 18, 20, 30);
  ctx.strokeStyle = p.rail;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) ctx.lineTo(336 + (i % 2 ? 6 : -6), 618 + pull * 18 + i * 3.5);
  ctx.stroke();
  // Flippers.
  for (const side of ['L', 'R']) {
    const [[ax, ay], [bx, by]] = flipperEnds(s, side);
    ctx.strokeStyle = p.flipper;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = p.neon2;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = p.off;
    ctx.beginPath();
    ctx.arc(ax, ay, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Balls with a short trail.
  for (const b of s.balls) {
    const tr = trails.get(b) || [];
    tr.push([b.x, b.y]);
    if (tr.length > 8) tr.shift();
    trails.set(b, tr);
    if (fxOn()) {
      tr.forEach(([x, y], i) => {
        ctx.fillStyle = `rgba(255,255,255,${(i / tr.length) * 0.15})`;
        ctx.beginPath();
        ctx.arc(x, y, BALL_R * (i / tr.length), 0, Math.PI * 2);
        ctx.fill();
      });
    }
    const bg = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BALL_R);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.4, p.steel);
    bg.addColorStop(1, '#6d7684');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
  }
  // Banner in the middle of the table.
  if (banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, banner.t * 2);
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.neon3;
    glow(p.neon3, 12);
    ctx.fillText(banner.text, 166, 330);
    ctx.restore();
  }
  particles.draw(ctx, { width: W, height: H });
}

// ---------- Screen ----------

function hud() {
  $('score').textContent = fmt(s.score);
  $('ball').textContent = s.over ? '–' : `${s.ballNo}/${s.ballNo + s.ballsLeft}`;
  const m = missionOf(s);
  const goal = host ? (host.spec.kind === 'score' ? `goal ${fmt(host.spec.target)}` : `${m.name} ${s.progress}/${m.goal}`) : `${m.name} ${s.progress}/${m.goal}`;
  $('sub').textContent = goal;
}
function overlay(title, sub) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
}

function openModes() {
  let pick = mode;
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Game'), segmented('mode', [['classic', 'Three balls'], ['quick', 'One ball']], pick, (v) => (pick = v))),
      el('table', { class: 'records' }, el('tbody', {}, el('tr', {}, el('td', {}, 'Best with three balls'), el('td', {}, fmt(store.get('best:classic', 0)))), el('tr', {}, el('td', {}, 'Best with one ball'), el('td', {}, fmt(store.get('best:quick', 0)))))),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    if (!ended && s.score) record();
    mode = pick;
    store.set('mode', mode);
    start();
  });
}

function openMenu() {
  openDialog({
    title: 'Flipside',
    body: el(
      'div',
      {},
      el('p', {}, 'Touch and hold to pull the plunger, let go to launch. Then touch the left or right half of the table to flip that flipper. Keep the ball out of the drain between them.'),
      el(
        'ul',
        {},
        el('li', {}, 'Light all three top lanes to raise the bonus multiplier (up to ×5).'),
        el('li', {}, 'Knock down the three targets on the left.'),
        el('li', {}, 'Shoot the orbit up the right side.'),
        el('li', {}, 'The saucer at the top left catches the ball for a moment.'),
      ),
      el('p', {}, 'Missions light one at a time in the middle of the table: pop the bumpers, light the lanes, drop the targets, shoot the orbit, then lock two balls in the saucer for multiball. A drained ball in its first few seconds comes back.'),
      el('p', { class: 'muted' }, 'Keys: ← or Z left flipper, → or M right flipper, space to launch.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Glow, sparks and trails'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      toggle('Vibration', settings.get('vibrate'), (v) => settings.set('vibrate', v), 'A tap on bumpers and drains, where the phone allows it'),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
for (const [id, name] of [['menu-btn', 'settings'], ['modes-btn', 'flag']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

start();
if (host) {
  host.hide('menu-btn', 'modes-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
