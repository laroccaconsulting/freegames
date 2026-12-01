import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { Particles } from './core/fx.js';
import ACHIEVEMENTS from './achievements.js';
import { W, newTower, step, drop } from './js/stacker.js';

const store = makeStore('stacker');
const settings = makeSettings(store, { theme: null, sound: true, effects: true });
const ach = makeAchievements('stacker', ACHIEVEMENTS);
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

// In a Long Game fight: a tower of a set height, with the spec's width and speed.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const announce = (t) => ($('announce').textContent = t);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fx = () => settings.get('effects') && !reduced.matches;

const sfx = {
  drop(combo) {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.06, freq: 900, gain: 0.12 });
    tone(ac, { freq: 220, duration: 0.12, gain: 0.06, type: 'triangle' });
  },
  perfect(combo) {
    const ac = audio();
    if (!ac) return;
    // A rising scale for a run of perfect drops.
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    tone(ac, { freq: notes[Math.min(notes.length - 1, combo - 1)], duration: 0.22, gain: 0.08 });
  },
  miss() {
    const ac = audio();
    if (ac) [330, 262, 196].forEach((f, i) => tone(ac, { freq: f, duration: 0.2, gain: 0.06, when: i * 0.11, type: 'triangle' }));
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let s = null;
let phase = 'ready'; // ready | playing | over
let falling = []; // cut pieces: { x, y, w, vy, vx, rot, vr, hue }
let flashes = []; // perfect-drop rings: { x, y, w, life }
let cam = 0; // camera height in layers (eased)
const particles = new Particles();

function reset() {
  const spec = host?.spec;
  s = newTower({ width: spec?.width, speed: spec?.speed ?? 1 });
  falling = [];
  flashes = [];
  cam = 0;
  particles.clear();
  phase = 'ready';
  hud();
}

function start() {
  if (phase === 'over') reset();
  phase = 'playing';
  $('overlay').hidden = true;
}

function tap() {
  if (phase !== 'playing') return start();
  const r = drop(s);
  if (!r) return;
  if (r.miss) {
    falling.push({ x: r.fall.x, y: s.layers.length, w: r.fall.w, vy: 0, vx: 0, rot: 0, vr: (Math.random() - 0.5) * 2, hue: hueOf(s.layers.length) });
    sfx.miss();
    navigator.vibrate?.(40);
    return gameOver();
  }
  const n = s.layers.length - 1;
  if (r.cut) {
    falling.push({ x: r.cut.x, y: n, w: r.cut.w, vy: 0, vx: r.cut.x < r.layer.x ? -40 : 40, rot: 0, vr: (r.cut.x < r.layer.x ? -1 : 1) * (1 + Math.random()), hue: hueOf(n) });
    sfx.drop(s.combo);
  } else {
    sfx.perfect(s.combo);
    flashes.push({ x: r.layer.x, w: r.layer.w, y: n, life: 1 });
    navigator.vibrate?.(12);
    if (r.grew) toast('Perfect ×3: the block grows back', { duration: 1200 });
  }
  achievementsFor(r);
  hud();
  if (host) {
    host.progress(Math.min(1, s.score / host.spec.target));
    if (s.score >= host.spec.target) {
      phase = 'over';
      sfx.win();
      if (fx()) particles.fountain(view.w, view.h, palette(), 'confetti', 0.7);
      host.finish({ won: true, perfects: s.perfects, drops: s.score, p: 1 });
    }
  }
}

function achievementsFor(r) {
  ach.unlock('first-drop');
  ach.at('tower-25', s.score);
  ach.at('tower-50', s.score);
  ach.at('tower-100', s.score);
  if (r.perfect) ach.at('perfect-5', s.combo);
  if (r.perfect) ach.at('perfect-10', s.combo);
  if (r.grew) ach.unlock('regrow');
}

function gameOver() {
  phase = 'over';
  const best = store.get('best', 0);
  const isBest = s.score > best;
  if (host) {
    host.finish({ won: false, drops: s.score, p: Math.min(0.9, s.score / host.spec.target) });
    return;
  }
  if (isBest) store.set('best', s.score);
  const games = store.get('games', 0) + 1;
  store.set('games', games);
  ach.at('games-25', games);
  $('ov-title').textContent = isBest && s.score > 0 ? 'New best!' : 'Tower down';
  $('ov-sub').textContent = `${s.score} block${s.score === 1 ? '' : 's'} · ${s.perfects} perfect${s.perfects === 1 ? '' : 's'}${isBest ? '' : ` · best ${best}`}`;
  $('ov-btn').textContent = 'Play again';
  setTimeout(() => ($('overlay').hidden = false), 700);
  announce(`Tower down at ${s.score}.`);
  hud();
}

function hud() {
  $('score').textContent = s.score;
  $('combo').textContent = s.combo >= 2 ? `Perfect ×${s.combo}` : host ? `of ${host.spec.target}` : '';
  $('best').textContent = host ? `Build ${host.spec.target} high` : `Best ${store.get('best', 0)}`;
}

// ---------- Drawing ----------

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, scale: 1, layerH: 24, dpr: 1 };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
let look = {};

function readLook() {
  look = {
    hue: Number(css('--hue-start')) || 205,
    step: Number(css('--hue-step')) || 9,
    sat: css('--block-sat') || '62%',
    light: parseFloat(css('--block-light')) || 56,
    christmas: document.documentElement.dataset.season === 'christmas',
    hallows: document.documentElement.dataset.theme === 'hallows',
  };
}
// Christmas alternates red, green and gold, Hallows pumpkin and plum; other
// looks walk round the hues.
const hueOf = (n) => (look.christmas ? [0, 140, 44][n % 3] : look.hallows ? [26, 280, 38, 300][n % 4] : look.hue + n * look.step);
const palette = () => [0, 1, 2, 3].map((k) => `hsl(${hueOf(k * 3)} 70% 60%)`);

function resize() {
  const r = canvas.getBoundingClientRect();
  view.dpr = Math.min(2, devicePixelRatio || 1);
  view.w = r.width;
  view.h = r.height;
  canvas.width = Math.round(r.width * view.dpr);
  canvas.height = Math.round(r.height * view.dpr);
  // The world (300 units) fits the width with a margin; blocks are 1/12 as tall as wide-ish.
  view.scale = Math.min(view.w / (W + 60), 2.2);
  view.layerH = Math.max(16, Math.round(26 * view.scale));
  readLook();
}

// Screen y of the bottom of layer n.
const yOf = (n) => view.h * 0.78 - (n - cam) * view.layerH;
const xOf = (x) => (view.w - W * view.scale) / 2 + x * view.scale;

function block(x, w, n, hue, { alpha = 1, glow = 0 } = {}) {
  const X = xOf(x);
  const Y = yOf(n);
  const Wd = w * view.scale;
  const H = view.layerH;
  const depth = Math.max(6, H * 0.45);
  ctx.globalAlpha = alpha;
  // Top face (a parallelogram going back), front face, and a right side.
  ctx.fillStyle = `hsl(${hue} ${look.sat} ${look.light + 16}%)`;
  ctx.beginPath();
  ctx.moveTo(X, Y - H);
  ctx.lineTo(X + depth * 0.7, Y - H - depth * 0.55);
  ctx.lineTo(X + Wd + depth * 0.7, Y - H - depth * 0.55);
  ctx.lineTo(X + Wd, Y - H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `hsl(${hue} ${look.sat} ${look.light - 14}%)`;
  ctx.beginPath();
  ctx.moveTo(X + Wd, Y - H);
  ctx.lineTo(X + Wd + depth * 0.7, Y - H - depth * 0.55);
  ctx.lineTo(X + Wd + depth * 0.7, Y - depth * 0.55);
  ctx.lineTo(X + Wd, Y);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, Y - H, 0, Y);
  g.addColorStop(0, `hsl(${hue} ${look.sat} ${look.light + 4}%)`);
  g.addColorStop(1, `hsl(${hue} ${look.sat} ${look.light - 6}%)`);
  ctx.fillStyle = g;
  ctx.fillRect(X, Y - H, Wd, H);
  // A lit edge along the top of the front face.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(X, Y - H, Wd, Math.max(1.5, H * 0.08));
  if (glow) {
    ctx.shadowColor = `hsl(${hue} 90% 70%)`;
    ctx.shadowBlur = 24 * glow;
    ctx.strokeStyle = `hsla(${hue} 100% 85% / ${glow})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(X - 1, Y - H - 1, Wd + 2, H + 2);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'playing') step(s, dt);
  // Ease the camera so the top of the tower stays in the upper middle.
  const want = Math.max(0, s.layers.length - 7);
  cam += (want - cam) * Math.min(1, dt * 4);
  for (const f of falling) {
    f.vy += 900 * dt;
    f.y -= (f.vy * dt) / view.layerH;
    f.x += f.vx * dt;
    f.rot += f.vr * dt;
  }
  falling = falling.filter((f) => yOf(f.y) < view.h + 200);
  for (const f of flashes) f.life -= dt * 1.6;
  flashes = flashes.filter((f) => f.life > 0);
  particles.step(dt);
  draw();
  // Reachable from browser tests.
canvas.game = { get state() { return s; }, tap, start };
requestAnimationFrame(frame);
}

function draw() {
  const { dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  // Height marks every 10 blocks, faint, on the left.
  ctx.fillStyle = 'rgba(127,127,127,0.35)';
  ctx.font = `600 ${Math.round(11 * Math.max(1, view.scale * 0.8))}px system-ui, sans-serif`;
  for (let m = 10; m < s.layers.length + 20; m += 10) {
    const y = yOf(m);
    if (y < 0 || y > view.h) continue;
    ctx.fillRect(xOf(-20), y, 10, 1.5);
    ctx.fillText(String(m), xOf(-20), y - 4);
  }
  // The ground.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, yOf(0) + 1, view.w, view.h);
  // The tower, from the bottom; only what's on screen.
  const first = Math.max(0, Math.floor(cam) - 2);
  for (let n = first; n < s.layers.length; n++) {
    const L = s.layers[n];
    block(L.x, L.w, n, hueOf(n));
  }
  for (const f of flashes) {
    const X = xOf(f.x) - 8 * (1 - f.life) * 3;
    const Y = yOf(f.y);
    ctx.strokeStyle = `rgba(255,255,255,${f.life})`;
    ctx.lineWidth = 3;
    const grow = (1 - f.life) * 16;
    ctx.strokeRect(xOf(f.x) - grow, Y - view.layerH - grow, f.w * view.scale + grow * 2, view.layerH + grow * 2);
    void X;
  }
  // The sliding block.
  if (phase === 'playing' || phase === 'ready') block(s.cur.x, s.cur.w, s.layers.length, hueOf(s.layers.length), { glow: s.combo >= 2 ? 0.6 : 0 });
  // Falling pieces, spinning a little.
  for (const f of falling) {
    const cx = xOf(f.x + f.w / 2);
    const cy = yOf(f.y) - view.layerH / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(f.rot * 0.3);
    ctx.translate(-cx, -cy);
    block(f.x, f.w, f.y, f.hue, { alpha: 0.9 });
    ctx.restore();
  }
  particles.draw(ctx, { width: view.w, height: view.h });
}

// ---------- Input ----------

$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.overlay')) return;
  e.preventDefault();
  tap();
});
$('ov-btn').addEventListener('click', start);
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
    e.preventDefault();
    tap();
  }
});

$('settings-btn').addEventListener('click', () => {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Tap (or press space) to drop the sliding block. Whatever hangs over the block below falls off. Land within a hair of it for a perfect drop: three in a row and the block grows back.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Confetti and glow'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
  });
});
settings.onChange((key) => key === 'theme' && setTimeout(readLook, 0));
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
  $('ov-title').textContent = `Build ${host.spec.target} high`;
  $('ov-sub').textContent = 'Tap to drop each block. Miss the tower and the fight is lost.';
  $('ov-btn').textContent = 'Start';
  host.ready();
}
// Reachable from browser tests.
canvas.game = { get state() { return s; }, tap, start };
requestAnimationFrame(frame);
