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
import { W, H, GROUND, newGame, step, fire, radius } from './js/skyguard.js';

const store = makeStore('skyguard');
const settings = makeSettings(store, { theme: null, sound: true, effects: true });
const ach = makeAchievements('skyguard', ACHIEVEMENTS);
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

// In a Long Game fight: hold out for a number of waves.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const sfx = {
  fire() {
    const ac = audio();
    if (ac) tone(ac, { freq: 880, duration: 0.07, gain: 0.04, type: 'square' });
  },
  burst(chain) {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.25, freq: 500 + chain * 120, gain: 0.14 });
    if (chain > 1) tone(ac, { freq: 440 * 2 ** (Math.min(chain, 8) / 12), duration: 0.12, gain: 0.05 });
  },
  city() {
    const ac = audio();
    if (ac) {
      noiseBurst(ac, { duration: 0.5, freq: 160, gain: 0.25 });
      tone(ac, { freq: 110, duration: 0.4, gain: 0.08, type: 'sawtooth' });
    }
  },
  wave() {
    const ac = audio();
    if (ac) [523.25, 659.25, 783.99].forEach((f, i) => tone(ac, { freq: f, duration: 0.15, gain: 0.06, when: i * 0.1 }));
  },
  empty() {
    const ac = audio();
    if (ac) tone(ac, { freq: 140, duration: 0.06, gain: 0.05, type: 'square' });
  },
};

// ---------- Game ----------

let s = null;
let phase = 'ready'; // ready | playing | over
let shake = 0;
let banner = null; // { text, life }
const stars = Array.from({ length: 70 }, (_, k) => ({ x: (k * 97.3) % W, y: (k * 53.7) % (GROUND * 0.7), r: 0.4 + ((k * 13) % 7) / 8 }));

function reset() {
  s = newGame({ seed: host?.spec.seed ?? randomSeed(), speed: host?.spec.speed ?? 1 });
  phase = 'ready';
  hud();
}

function begin() {
  if (phase === 'over') reset();
  phase = 'playing';
  $('overlay').hidden = true;
  banner = { text: 'Wave 1', life: 1.6 };
}

function handleEvents() {
  for (const e of s.events) {
    if (e.type === 'fire') sfx.fire();
    else if (e.type === 'hit') {
      sfx.burst(e.chain);
      if (!host && e.chain >= 3) ach.unlock('chain-3');
    } else if (e.type === 'city') {
      sfx.city();
      shake = 0.5;
      navigator.vibrate?.(50);
    } else if (e.type === 'battery') {
      sfx.city();
      shake = 0.3;
    } else if (e.type === 'wave') {
      sfx.wave();
      banner = { text: `Wave ${e.wave} held · ${e.cities} cities`, life: 2.2 };
      if (!host) {
        ach.unlock('wave-1');
        ach.at('wave-5', e.wave);
        ach.at('wave-10', e.wave);
        if (e.cities === 6) ach.unlock('untouched');
      }
      if (host) {
        host.progress(Math.min(0.95, e.wave / host.spec.waves));
        if (e.wave >= host.spec.waves) {
          phase = 'over';
          sounds.win();
          host.finish({ won: true, cities: e.cities, p: 1 });
        }
      }
    } else if (e.type === 'over') gameOver();
  }
  s.events.length = 0;
  hud();
}

function gameOver() {
  phase = 'over';
  if (host) {
    host.finish({ won: false, cities: 0, p: Math.min(0.85, (s.wave - 1) / host.spec.waves) });
    return;
  }
  const best = store.get('best', 0);
  const isBest = s.score > best;
  if (isBest) store.set('best', s.score);
  ach.add('games-20');
  $('ov-title').textContent = isBest ? 'New best!' : 'The cities fell';
  $('ov-sub').textContent = `Wave ${s.wave} · ${s.score} points${isBest ? '' : ` · best ${best}`}`;
  $('ov-btn').textContent = 'Play again';
  setTimeout(() => ($('overlay').hidden = false), 1200);
}

function hud() {
  $('wave').textContent = s.wave;
  $('score').textContent = s.score;
  $('sub').textContent = host ? `Hold ${host.spec.waves} wave${host.spec.waves > 1 ? 's' : ''}` : `Best ${store.get('best', 0)}`;
}

// ---------- Drawing ----------

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, scale: 1, ox: 0, oy: 0, dpr: 1 };
let look = {};
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function readLook() {
  look = Object.fromEntries(['--sky-top', '--sky-bottom', '--ground', '--city', '--window', '--missile', '--shot', '--burst'].map((k) => [k.slice(2), css(k)]));
}

function resize() {
  const r = canvas.getBoundingClientRect();
  view.dpr = Math.min(2, devicePixelRatio || 1);
  view.w = r.width;
  view.h = r.height;
  canvas.width = Math.round(r.width * view.dpr);
  canvas.height = Math.round(r.height * view.dpr);
  view.scale = Math.min(view.w / W, view.h / H);
  view.ox = (view.w - W * view.scale) / 2;
  view.oy = view.h - H * view.scale;
  readLook();
}

function draw(dt) {
  const { dpr, scale } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, look['sky-top']);
  g.addColorStop(1, look['sky-bottom']);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  const sx = shake > 0 && !reduced.matches ? (Math.random() - 0.5) * 8 * shake : 0;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (view.ox + sx), dpr * view.oy);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const st of stars) {
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(s.t * 1.3 + st.x);
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ground and hills.
  ctx.fillStyle = look.ground;
  ctx.beginPath();
  ctx.moveTo(-40, H + 40);
  ctx.lineTo(-40, GROUND + 4);
  for (let x = -40; x <= W + 40; x += 20) ctx.lineTo(x, GROUND + 4 + Math.sin(x * 0.05) * 3);
  ctx.lineTo(W + 40, H + 40);
  ctx.fill();
  // Cities: a cluster of towers with lit windows; ruins when hit.
  for (const c of s.cities) {
    if (c.alive) {
      const heights = [18, 28, 22, 34, 16];
      heights.forEach((h, k) => {
        const x = c.x - 15 + k * 6;
        ctx.fillStyle = look.city;
        ctx.fillRect(x, GROUND - h, 5.5, h);
        ctx.fillStyle = look.window;
        for (let y = GROUND - h + 3; y < GROUND - 3; y += 5) if ((x * 7 + y) % 3 < 2) ctx.fillRect(x + 1.5, y, 2, 2);
      });
    } else {
      ctx.fillStyle = 'rgba(80,70,70,0.8)';
      ctx.beginPath();
      ctx.moveTo(c.x - 16, GROUND);
      ctx.lineTo(c.x - 8, GROUND - 7);
      ctx.lineTo(c.x, GROUND - 3);
      ctx.lineTo(c.x + 9, GROUND - 9);
      ctx.lineTo(c.x + 16, GROUND);
      ctx.fill();
    }
  }
  // Batteries: domes with their ammo as pips.
  s.batteries.forEach((b) => {
    ctx.fillStyle = look.city;
    ctx.beginPath();
    ctx.arc(b.x, GROUND, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = look.shot;
    for (let k = 0; k < b.ammo; k++) ctx.fillRect(b.x - 12 + (k % 5) * 5, GROUND + 6 + Math.floor(k / 5) * 5, 3, 3);
  });
  // Missiles: a fading trail and a glowing head.
  ctx.lineWidth = 1.6;
  for (const m of s.missiles) {
    const tg = ctx.createLinearGradient(m.x0, m.y0, m.x, m.y);
    tg.addColorStop(0, 'rgba(255,255,255,0)');
    tg.addColorStop(1, look.missile);
    ctx.strokeStyle = tg;
    ctx.beginPath();
    ctx.moveTo(m.x0, m.y0);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Interceptors and their target marks.
  for (const sh of s.shots) {
    ctx.strokeStyle = look.shot;
    ctx.beginPath();
    ctx.moveTo(s.batteries[sh.battery].x, GROUND - 14);
    ctx.lineTo(sh.x, sh.y);
    ctx.stroke();
    ctx.strokeStyle = look.shot;
    ctx.beginPath();
    ctx.moveTo(sh.tx - 4, sh.ty - 4);
    ctx.lineTo(sh.tx + 4, sh.ty + 4);
    ctx.moveTo(sh.tx + 4, sh.ty - 4);
    ctx.lineTo(sh.tx - 4, sh.ty + 4);
    ctx.stroke();
  }
  // Bursts.
  for (const b of s.blasts) {
    const r = radius(b);
    if (r <= 0) continue;
    const bg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.45, look.burst);
    bg.addColorStop(1, b.ground ? 'rgba(255,90,60,0)' : 'rgba(255,200,120,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A wave banner.
  if (banner) {
    ctx.globalAlpha = Math.min(1, banner.life);
    ctx.fillStyle = '#fff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(banner.text, W / 2, H * 0.36);
    ctx.globalAlpha = 1;
    banner.life -= dt;
    if (banner.life <= 0) banner = null;
  }
  if (s.between > 0 && s.between < 1.2 && phase === 'playing') banner = banner || { text: `Wave ${s.wave + 1}`, life: 1.2 };
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (phase === 'playing') {
    step(s, dt);
    handleEvents();
  }
  shake = Math.max(0, shake - dt);
  draw(dt);
  requestAnimationFrame(frame);
}

// ---------- Input ----------

$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.overlay')) return;
  e.preventDefault();
  if (phase !== 'playing') return begin();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left - view.ox) / view.scale;
  const y = (e.clientY - r.top - view.oy) / view.scale;
  if (!fire(s, x, y)) sfx.empty();
  handleEvents();
});
$('ov-btn').addEventListener('click', begin);

$('settings-btn').addEventListener('click', () => {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Tap the sky to fire from the nearest battery. The burst catches any missile that flies into it, and a caught missile bursts too, so aim ahead of a group. Each battery has 10 shots a wave; surviving cities and spare shots score at the end of every wave.'),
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
  $('ov-title').textContent = `Hold ${host.spec.waves} wave${host.spec.waves > 1 ? 's' : ''}`;
  $('ov-sub').textContent = 'Tap the sky ahead of the missiles. Lose every city and the fight is lost.';
  $('ov-btn').textContent = 'Start';
  host.ready();
}
requestAnimationFrame(frame);
// Reachable from browser tests.
canvas.game = { get state() { return s; }, begin, fire: (x, y) => fire(s, x, y) };


