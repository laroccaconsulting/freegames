import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { icon } from './core/icons.js';
import { dateKey, dailySeed, dailyNumber } from './core/golf.js';
import ACHIEVEMENTS from './achievements.js';
import { SIZES, DIRS, generate, move, solved, onGoal } from './js/warehouse.js';

const LAUNCH_DAY = '2026-12-01';
const store = makeStore('warehouse');
const settings = makeSettings(store, { theme: null, sound: true, size: 'medium' });
const ach = makeAchievements('warehouse', ACHIEVEMENTS);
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

// In a Long Game fight: a level from the spec's seed and size.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const SIZE_NAMES = { small: 'Small', medium: 'Medium', large: 'Large' };

const sfx = {
  step() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.02, freq: 600, gain: 0.04 });
  },
  push() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.07, freq: 300, gain: 0.12 });
  },
  home() {
    const ac = audio();
    if (ac) tone(ac, { freq: 660, duration: 0.14, gain: 0.08, type: 'triangle' });
  },
  bump() {
    const ac = audio();
    if (ac) tone(ac, { freq: 120, duration: 0.05, gain: 0.06, type: 'square' });
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

// spec: { size, daily: 'YYYY-MM-DD' } or { size, n }
let spec = null;
let lv = null;
let pos = null;
let history = [];
let pushes = 0;
let moves = 0;
let done = false;
let walking = null;

const seedOf = (sp) => (sp.lg ? sp.seed : sp.daily ? dailySeed('warehouse', sp.daily) : sp.n * 7919 + ({ small: 1, medium: 2, large: 3 }[sp.size] || 0));
const titleOf = (sp) => (sp.lg ? `${SIZE_NAMES[sp.size]} · push them all home` : sp.daily ? `Daily #${dailyNumber(sp.daily, LAUNCH_DAY)} · ${SIZE_NAMES[sp.size]}` : `${SIZE_NAMES[sp.size]} #${sp.n}`);

function open(next) {
  spec = next;
  if (!spec.lg) store.set('last', spec);
  $('status').textContent = 'Stacking crates…';
  setTimeout(() => {
    lv = generate(seedOf(spec), spec.size);
    pos = { player: lv.start, boxes: lv.boxes.slice() };
    history = [];
    pushes = 0;
    moves = 0;
    done = false;
    build();
    render();
    $('subtitle').textContent = titleOf(spec);
    $('status').textContent = 'Push every crate onto a target.';
    if (host && spec.lg) host.ready();
  }, 20);
}

function go(d) {
  if (done || !lv) return false;
  const r = move(lv, pos, d);
  if (!r) {
    sfx.bump();
    return false;
  }
  history.push({ pos, pushes, moves });
  const before = onGoal(lv, pos);
  pos = r.pos;
  moves++;
  if (r.pushed) {
    pushes++;
    if (onGoal(lv, pos) > before) sfx.home();
    else sfx.push();
  } else sfx.step();
  render(d);
  if (solved(lv, pos)) finish();
  return true;
}

// Tap a square: walk there (without pushing), or push a crate next to you.
function tapSquare(i) {
  if (done || walking) return;
  const px = pos.player % lv.w;
  const py = Math.floor(pos.player / lv.w);
  const x = i % lv.w;
  const y = Math.floor(i / lv.w);
  if (Math.abs(px - x) + Math.abs(py - y) === 1) {
    const d = DIRS.findIndex(([dx, dy]) => px + dx === x && py + dy === y);
    return go(d);
  }
  const path = pathTo(i);
  if (!path) return;
  walking = path;
  const tick = () => {
    if (!walking?.length) {
      walking = null;
      return;
    }
    go(walking.shift());
    setTimeout(tick, 70);
  };
  tick();
}

// The shortest walk to a square without moving any crate (as directions).
function pathTo(target) {
  if (lv.walls[target] || pos.boxes.includes(target)) return null;
  const prev = new Map([[pos.player, null]]);
  const queue = [pos.player];
  while (queue.length) {
    const i = queue.shift();
    if (i === target) break;
    for (let d = 0; d < 4; d++) {
      const x = (i % lv.w) + DIRS[d][0];
      const y = Math.floor(i / lv.w) + DIRS[d][1];
      const j = y * lv.w + x;
      if (x < 0 || y < 0 || x >= lv.w || y >= lv.h || lv.walls[j] || pos.boxes.includes(j) || prev.has(j)) continue;
      prev.set(j, [i, d]);
      queue.push(j);
    }
  }
  if (!prev.has(target)) return null;
  const dirs = [];
  for (let k = target; prev.get(k); k = prev.get(k)[0]) dirs.unshift(prev.get(k)[1]);
  return dirs;
}

function undo() {
  if (done || !history.length) return;
  walking = null;
  const h = history.pop();
  pos = h.pos;
  pushes = h.pushes;
  moves = h.moves;
  render();
}

function restart() {
  if (!lv || done) return;
  walking = null;
  pos = { player: lv.start, boxes: lv.boxes.slice() };
  history = [];
  pushes = 0;
  moves = 0;
  render();
}

function finish() {
  done = true;
  walking = null;
  sfx.win();
  if (host && spec.lg) {
    host.finish({ won: true, moves: pushes, par: lv.par, hints: 0 });
    return;
  }
  ach.unlock('first');
  if (pushes <= lv.par) ach.unlock('par');
  if (spec.size === 'large') ach.unlock('large');
  ach.add('solved-10');
  ach.add('solved-50');
  if (spec.daily) {
    ach.unlock('daily');
    const log = store.get('daily', {});
    if (!log[spec.daily] || pushes < log[spec.daily].pushes) store.set('daily', { ...log, [spec.daily]: { pushes, par: lv.par } });
  }
  const best = pushes <= lv.par;
  setTimeout(() => {
    openDialog({
      title: best ? 'At par!' : 'All home!',
      body: el('p', { class: 'muted' }, `${pushes} pushes (par ${lv.par}) in ${moves} moves.${best ? '' : ' The fewest pushes it can be done in is the par.'}`),
      actions: [{ label: 'Replay', value: 'replay' }, { label: 'Next', value: 'next', primary: true }],
    }).then((v) => {
      if (v === 'replay') {
        done = false;
        restart();
      } else if (v === 'next') nextLevel();
    });
  }, 500);
}

function nextLevel() {
  const size = spec.size;
  const n = store.get(`next-${size}`, 1);
  store.set(`next-${size}`, n + 1);
  open({ size, n });
}

// ---------- Drawing ----------

let pieces = [];
function build() {
  const board = $('board');
  board.style.setProperty('--w', lv.w);
  board.style.setProperty('--h', lv.h);
  sizeBoard();
  const sqs = [];
  for (let i = 0; i < lv.w * lv.h; i++) {
    const x = i % lv.w;
    const y = Math.floor(i / lv.w);
    if (lv.walls[i] && isHidden(i)) continue;
    sqs.push(el('div', { class: `sq ${lv.walls[i] ? 'wall' : `floor${(x + y) % 2 ? ' alt' : ''}`}${lv.goals.includes(i) ? ' goal' : ''}`, dataset: { i }, style: `left: calc(var(--cell) * ${x}); top: calc(var(--cell) * ${y})` }));
  }
  pieces = [...lv.boxes.map(() => el('div', { class: 'piece crate' })), el('div', { class: 'piece keeper' })];
  board.replaceChildren(...sqs, ...pieces);
}
// Outer walls with no floor next to them are left out, so the room has a shape.
function isHidden(i) {
  const x = i % lv.w;
  const y = Math.floor(i / lv.w);
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < lv.w && yy < lv.h && !lv.walls[yy * lv.w + xx]) return false;
    }
  return true;
}
function sizeBoard() {
  if (!lv) return;
  const r = $('wrap').getBoundingClientRect();
  const cell = Math.floor(Math.min((r.width - 8) / lv.w, (r.height - 8) / lv.h, 64));
  $('board').style.setProperty('--cell', `${cell}px`);
}

function render() {
  const cell = parseFloat(getComputedStyle($('board')).getPropertyValue('--cell')) || 40;
  const at = (i) => `translate(${(i % lv.w) * cell}px, ${Math.floor(i / lv.w) * cell}px)`;
  pos.boxes.forEach((b, k) => {
    pieces[k].style.transform = at(b);
    pieces[k].classList.toggle('home', lv.goals.includes(b));
  });
  pieces[pieces.length - 1].style.transform = at(pos.player);
  $('pushes').textContent = pushes;
  $('par').textContent = lv.par;
  $('undo-btn').disabled = !history.length || done;
  $('status').textContent = done ? 'Every crate is home.' : `${onGoal(lv, pos)} of ${lv.goals.length} crates home · ${moves} moves`;
}

// ---------- Input ----------

const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
  if (e.key in KEYS) {
    e.preventDefault();
    walking = null;
    go(KEYS[e.key]);
  } else if (e.key === 'z' || e.key === 'u') undo();
  else if (e.key === 'r') restart();
});
// Swipe to step (and keep stepping while you hold the swipe), tap to walk.
let touch = null;
$('wrap').addEventListener('pointerdown', (e) => {
  touch = { x: e.clientX, y: e.clientY, moved: false };
});
$('wrap').addEventListener('pointermove', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  const cell = parseFloat(getComputedStyle($('board')).getPropertyValue('--cell')) || 40;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > cell * 0.7) {
    walking = null;
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
    touch = { x: e.clientX, y: e.clientY, moved: true };
  }
});
$('wrap').addEventListener('pointerup', (e) => {
  if (touch && !touch.moved) {
    const sq = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    if (sq) tapSquare(Number(sq.dataset.i));
  }
  touch = null;
});
addEventListener('resize', () => {
  sizeBoard();
  if (lv) render();
});

function openMenu() {
  const today = dateKey();
  const daily = store.get('daily', {})[today];
  openDialog({
    title: 'Warehouse',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Push every crate onto a target. You can push one crate at a time but never pull, so a crate in a corner is stuck. Swipe or use the arrow keys to step; tap a square to walk there. Par is the fewest pushes it can be done in.'),
      el('button', { class: 'btn btn-primary', style: 'width: 100%; margin-bottom: 10px', onclick: (e) => (e.target.closest('dialog').closeWith?.(null), open({ size: 'medium', daily: today })) }, `Daily #${dailyNumber(today, LAUNCH_DAY)}${daily ? ` · ${daily.pushes} pushes (par ${daily.par})` : ''}`),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Size'), segmented('size', Object.keys(SIZES).map((k) => [k, `${SIZE_NAMES[k]} · ${SIZES[k].boxes} crates`]), settings.get('size'), (v) => settings.set('size', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New level', value: 'new', primary: true }],
  }).then((v) => {
    if (v === 'new') {
      const size = settings.get('size');
      const n = store.get(`next-${size}`, 1);
      store.set(`next-${size}`, n + 1);
      open({ size, n });
    }
  });
}

for (const [id, name] of [['undo-btn', 'equal'], ['restart-btn', 'flag'], ['new-btn', 'infinity'], ['menu-btn', 'levels']]) $(id).prepend(icon(name, { size: 22 }));
$('undo-btn').addEventListener('click', undo);
$('restart-btn').addEventListener('click', restart);
$('new-btn').addEventListener('click', nextLevel);
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('new-btn', 'menu-btn');
  open({ lg: true, seed: host.spec.seed, size: host.spec.size });
} else {
  open(store.get('last') || { size: 'small', n: 1 });
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    setTimeout(openMenu, 100);
  }
}
// Reachable from browser tests.
$('board').game = { go, get state() { return { lv, pos, pushes, done }; } };
