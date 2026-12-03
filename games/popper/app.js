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
import { W, H, R, SHOOTER, LOSE_Y, newGame, shoot, trace, swap, pos, flightTime, clampAim } from './js/popper.js';

// A Long Game fight (core/challenge.js): clear one board.
const host = challengeHost();

const store = makeStore('popper');
const ach = makeAchievements('popper', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, guide: true });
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
  shoot() {
    const ac = audio();
    if (ac) tone(ac, { freq: 340, duration: 0.07, gain: 0.05, type: 'triangle' });
  },
  stick() {
    const ac = audio();
    if (ac) tone(ac, { freq: 220, duration: 0.05, gain: 0.05, type: 'sine' });
  },
  pop(n) {
    const ac = audio();
    if (!ac) return;
    for (let i = 0; i < Math.min(n, 8); i++) tone(ac, { freq: 700 + i * 90, duration: 0.05, gain: 0.04, when: i * 0.035, type: 'sine' });
  },
  drop() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.3, freq: 900, gain: 0.08 });
  },
  ceiling() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.35, freq: 160, gain: 0.3 });
  },
  win: () => sounds.win(),
  lose() {
    const ac = audio();
    if (ac) [392, 330, 262].forEach((f, i) => tone(ac, { freq: f, duration: 0.2, gain: 0.06, when: i * 0.14, type: 'triangle' }));
  },
};

// ---------- Game ----------

let mode = store.get('mode', 'level'); // level | endless | daily
let level = store.get('level', 1);
let s = null;
let phase = 'play'; // play | fly | over
let aim = null; // angle while a finger is down
let anim = null; // a bubble in flight
const falling = []; // bubbles dropping off the board
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;

// Level n: more rows, more colours, fewer misses allowed.
const levelSpec = (n) => ({ rows: Math.min(11, 4 + Math.floor(n / 2)), colours: Math.min(6, 3 + Math.floor((n - 1) / 3)), allow: Math.max(4, 8 - Math.floor(n / 4)) });

function reset() {
  const spec = host?.spec;
  if (spec) s = newGame({ seed: spec.seed, rows: spec.rows, colours: spec.colours, allow: spec.allow });
  else if (mode === 'endless') s = newGame({ seed: randomSeed(), mode: 'endless', rows: 6, colours: 4, allow: 5 });
  else if (mode === 'daily') s = newGame({ seed: dailySeed('popper', dateKey()), rows: 8, colours: 5, allow: 6 });
  else s = newGame({ seed: level * 104729 + 7, ...levelSpec(level) });
  phase = 'play';
  anim = null;
  aim = null;
  falling.length = 0;
  particles.clear();
  $('overlay').hidden = true;
  hud();
}

function fire(angle) {
  if (phase !== 'play' || s.over) return;
  const before = { cells: new Map(s.cells), top: s.top, parity: s.parity };
  const colour = s.current;
  const out = shoot(s, angle);
  sfx.shoot();
  anim = { out, colour, before, t: 0, total: Math.max(0.08, flightTime(out.path)) };
  phase = 'fly';
}

function land() {
  const { out } = anim;
  anim = null;
  const fx = settings.get('effects') && !reduced.matches;
  if (out.popped.length) {
    sfx.pop(out.popped.length);
    navigator.vibrate?.(10);
    if (fx) for (const p of out.popped) particles.burst(p.x, p.y, pal().bubbles[p.colour], 'spark', { count: 6, speed: 160 });
    if (out.gain && fx) particles.text(out.popped[0].x, out.popped[0].y, `+${out.gain}`, pal().text, 22);
  } else sfx.stick();
  if (out.dropped.length) {
    sfx.drop();
    for (const d of out.dropped) falling.push({ ...d, vx: (Math.random() - 0.5) * 120, vy: -80 - Math.random() * 120 });
    if (!host) {
      ach.at('drop-10', out.dropped.length);
    }
  }
  if (!host && out.popped.length + out.dropped.length >= 15) ach.unlock('big-15');
  if (out.events.includes('ceiling') || out.events.includes('row')) {
    sfx.ceiling();
    if (fx) particles.flash = 0.15;
  }
  if (!host) ach.add('pops-1000', out.popped.length + out.dropped.length);
  phase = 'play';
  if (out.events.includes('clear') && mode === 'endless') toast('Board cleared! +1000', { duration: 1400 });
  if (s.over) end();
  hud();
}

function end() {
  phase = 'over';
  if (host) {
    if (s.won) sfx.win();
    else sfx.lose();
    host.finish({ won: s.won, timeMs: 0, shots: s.shots, p: Math.min(0.9, s.popped / Math.max(1, s.popped + s.cells.size)) });
    return;
  }
  if (s.won) {
    sfx.win();
    ach.unlock('first-clear');
    if (mode === 'daily') {
      ach.unlock('daily');
      const k = `daily:${dateKey()}`;
      const best = store.get(k, null);
      if (best == null || s.shots < best) store.set(k, s.shots);
      return overlay('Daily board cleared!', `${s.shots} shots · ${s.score.toLocaleString()} points`, 'again');
    }
    ach.at('level-10', level);
    ach.at('level-25', level);
    const stars = store.get('stars', {});
    stars[level] = Math.max(stars[level] || 0, s.score);
    store.set('stars', stars);
    level++;
    store.set('level', level);
    store.set('reached', Math.max(store.get('reached', 1), level));
    return overlay(`Level ${level - 1} cleared!`, `${s.shots} shots · ${s.score.toLocaleString()} points`, 'next');
  }
  sfx.lose();
  if (mode === 'endless') {
    ach.at('endless-20000', s.score);
    const best = store.get('bestEndless', 0);
    if (s.score > best) store.set('bestEndless', s.score);
    return overlay(s.score > best ? 'New best!' : 'The bubbles reached the line', `${s.score.toLocaleString()} points`, 'again');
  }
  overlay('The bubbles reached the line', 'Tap to try again', 'again');
}

// ---------- Input ----------

const toWorld = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
};
const aimAt = (p) => clampAim(Math.atan2(Math.min(p.y, SHOOTER.y - 10) - SHOOTER.y, p.x - SHOOTER.x));
const NEXT = { x: SHOOTER.x + 70, y: SHOOTER.y + 8 };

canvas.addEventListener('pointerdown', (e) => {
  if (phase === 'over') return host ? null : reset();
  const p = toWorld(e);
  if (Math.hypot(p.x - NEXT.x, p.y - NEXT.y) < 30 || Math.hypot(p.x - SHOOTER.x, p.y - SHOOTER.y) < 28) {
    if (phase === 'play') {
      swap(s);
      sfx.stick();
    }
    return;
  }
  canvas.setPointerCapture?.(e.pointerId);
  aim = aimAt(p);
});
canvas.addEventListener('pointermove', (e) => {
  if (aim != null) aim = aimAt(toWorld(e));
  else if (e.pointerType === 'mouse' && phase === 'play') hover = aimAt(toWorld(e));
});
canvas.addEventListener('pointerup', (e) => {
  if (aim == null) return;
  const p = toWorld(e);
  const a = aim;
  aim = null;
  if (p.y < SHOOTER.y - 24) fire(a);
});
canvas.addEventListener('pointercancel', () => (aim = null));
canvas.addEventListener('pointerleave', () => (hover = null));
let hover = null;
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    keyAim = clampAim((keyAim ?? -Math.PI / 2) + (e.key === 'ArrowLeft' ? -0.04 : 0.04));
  } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
    if (phase === 'over' && !host) reset();
    else fire(keyAim ?? -Math.PI / 2);
  } else if (e.key === 'x' || e.key === 'Shift') swap(s);
  else return;
  e.preventDefault();
});
let keyAim = null;

// ---------- Loop ----------

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (anim) {
    anim.t += dt;
    if (anim.t >= anim.total) land();
  }
  for (const f of falling) {
    f.vy += 1400 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
  }
  for (let i = falling.length - 1; i >= 0; i--) if (falling[i].y > H + 40) falling.splice(i, 1);
  particles.step(dt);
  draw(t / 1000);
  requestAnimationFrame(frame);
}

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    board: css('--board'),
    board2: css('--board-2'),
    ceiling: css('--ceiling'),
    line: css('--line'),
    text: css('--text'),
    bubbles: [0, 1, 2, 3, 4, 5].map((i) => css(`--b${i}`)),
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

// Each colour also has a mark, so colour isn't the only clue.
function mark(c, x, y, r) {
  ctx.beginPath();
  const k = r * 0.42;
  if (c === 0) ctx.arc(x, y, k * 0.8, 0, Math.PI * 2);
  else if (c === 1) ctx.rect(x - k * 0.75, y - k * 0.75, k * 1.5, k * 1.5);
  else if (c === 2) {
    ctx.moveTo(x, y - k);
    ctx.lineTo(x + k, y + k * 0.7);
    ctx.lineTo(x - k, y + k * 0.7);
    ctx.closePath();
  } else if (c === 3) {
    ctx.moveTo(x, y - k);
    ctx.lineTo(x + k, y);
    ctx.lineTo(x, y + k);
    ctx.lineTo(x - k, y);
    ctx.closePath();
  } else if (c === 4) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? k * 0.45 : k;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(x - k, y - k * 0.2);
    ctx.lineTo(x + k, y - k * 0.2);
    ctx.moveTo(x - k, y + k * 0.4);
    ctx.lineTo(x + k, y + k * 0.4);
  }
  if (c === 5) {
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else ctx.fill();
}

function bubble(c, x, y, r = R - 1) {
  const p = pal();
  const col = p.bubbles[c] || '#888';
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, col);
  g.addColorStop(1, shade(col));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  mark(c, x, y + 1, r);
}
const shadeCache = new Map();
function shade(hex) {
  if (shadeCache.has(hex)) return shadeCache.get(hex);
  const n = parseInt(hex.replace('#', ''), 16);
  const out = `rgb(${((n >> 16) & 255) * 0.55},${((n >> 8) & 255) * 0.55},${(n & 255) * 0.55})`;
  shadeCache.set(hex, out);
  return out;
}

function draw() {
  const p = pal();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.board);
  g.addColorStop(1, p.board2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const view = anim ? { ...anim.before } : s;
  // Ceiling.
  if (view.top > 0) {
    ctx.fillStyle = p.ceiling;
    ctx.fillRect(0, 0, W, view.top);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 12; x < W; x += 40) ctx.fillRect(x, view.top - 10, 16, 4);
  }
  // Lose line.
  ctx.strokeStyle = p.line;
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, LOSE_Y);
  ctx.lineTo(W, LOSE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Bubbles.
  for (const [k, c] of view.cells) {
    const [r, col] = k.split(',').map(Number);
    const q = pos(view, r, col);
    bubble(c, q.x, q.y);
  }
  for (const f of falling) bubble(f.colour, f.x, f.y);
  // Aim guide.
  const a = aim ?? hover ?? keyAim;
  if (a != null && phase === 'play' && settings.get('guide')) {
    const t = trace(s, a, 1);
    ctx.fillStyle = p.bubbles[s.current];
    let along = 0;
    for (let i = 1; i < t.path.length; i++) {
      const p0 = t.path[i - 1];
      const p1 = t.path[i];
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      for (let d = (14 - (along % 14)) % 14; d < len; d += 14) {
        ctx.globalAlpha = Math.max(0.15, 0.8 - (along + d) / 700);
        ctx.beginPath();
        ctx.arc(p0.x + ((p1.x - p0.x) * d) / len, p0.y + ((p1.y - p0.y) * d) / len, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      along += len;
    }
    ctx.globalAlpha = 1;
    if (t.cell) {
      const q = pos(s, ...t.cell);
      ctx.strokeStyle = p.bubbles[s.current];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, R - 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The bubble in flight.
  if (anim) {
    const { path } = anim.out;
    let d = (anim.t / anim.total) * pathLength(path);
    let x = path[0].x;
    let y = path[0].y;
    for (let i = 1; i < path.length; i++) {
      const len = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
      if (d <= len) {
        x = path[i - 1].x + ((path[i].x - path[i - 1].x) * d) / len;
        y = path[i - 1].y + ((path[i].y - path[i - 1].y) * d) / len;
        break;
      }
      d -= len;
      x = path[i].x;
      y = path[i].y;
    }
    bubble(anim.colour, x, y);
  }
  // Launcher.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(SHOOTER.x, SHOOTER.y + 4, R + 10, 0, Math.PI * 2);
  ctx.fill();
  if (!anim && !s.over) bubble(s.current, SHOOTER.x, SHOOTER.y);
  else if (anim && !s.over) bubble(s.current, SHOOTER.x, SHOOTER.y, R * 0.6);
  if (!s.over) bubble(s.next, NEXT.x, NEXT.y, R * 0.7);
  ctx.fillStyle = p.text;
  ctx.globalAlpha = 0.6;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('next', NEXT.x, NEXT.y + 26);
  ctx.globalAlpha = 1;
  // Misses left before the ceiling or a new row.
  for (let i = 0; i < s.allow; i++) {
    ctx.fillStyle = i < s.allow - s.misses ? p.text : 'transparent';
    ctx.strokeStyle = p.text;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(20 + i * 14, SHOOTER.y + 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  particles.draw(ctx, { width: W, height: H });
}
const pathLength = (path) => path.reduce((d, q, i) => (i ? d + Math.hypot(q.x - path[i - 1].x, q.y - path[i - 1].y) : 0), 0);

// ---------- Screen ----------

function hud() {
  $('score').textContent = s.score.toLocaleString();
  $('shots').textContent = s.shots;
  $('sub').textContent = host ? 'Clear the board' : mode === 'endless' ? `Endless · best ${store.get('bestEndless', 0).toLocaleString()}` : mode === 'daily' ? 'Daily board' : `Level ${level}`;
  if (host && phase !== 'over') host.progress(Math.min(0.9, s.popped / Math.max(1, s.popped + s.cells.size)));
}
function overlay(title, sub, action) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = host ? sub : `${sub} · tap to ${action === 'next' ? 'go on' : 'play again'}`;
}

function openModes() {
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Levels: clear the board; misses bring the ceiling down. Endless: the board keeps coming. Daily: one board for everyone today.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Mode'), segmented('mode', [['level', `Level ${level}`], ['endless', 'Endless'], ['daily', 'Daily']], mode, (v) => (mode = v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Level'), segmented('lvl', [...new Map([[1, 'First'], [Math.max(1, level - 1), `${Math.max(1, level - 1)}`], [level, `${level}`], [store.get('reached', 1), `Furthest (${store.get('reached', 1)})`]]).entries()], level, (v) => (level = Number(v)))),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Play', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    store.set('mode', mode);
    store.set('level', level);
    reset();
  });
}

function openMenu() {
  openDialog({
    title: 'Popper',
    body: el(
      'div',
      {},
      el('p', {}, 'Put a finger on the board and drag to aim; let go to shoot. Bank shots off the walls. Land a bubble touching two or more of its colour to pop them, and anything left hanging falls for big points.'),
      el('p', {}, 'Every miss uses one of the dots at the bottom left; when they run out the ceiling comes down a row. Tap the launcher or the next bubble to swap them. Don’t let the bubbles reach the dashed line.'),
      el('p', { class: 'muted' }, 'Keys: ← → aim, space shoots, X swaps.'),
      toggle('Aiming guide', settings.get('guide'), (v) => settings.set('guide', v), 'Dots that show the path to the first bounce'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparks and flashes'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
$('new-btn').addEventListener('click', () => reset());
for (const [id, name] of [['menu-btn', 'settings'], ['modes-btn', 'levels'], ['new-btn', 'flag']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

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
