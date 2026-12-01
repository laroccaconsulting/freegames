import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { icon } from './core/icons.js';
import { dateKey, dailySeed, dailyNumber } from './core/golf.js';
import { randomSeed } from './core/rng.js';
import ACHIEVEMENTS from './achievements.js';
import { N, newGame, move, maxTile, clone } from './js/merge.js';

const LAUNCH_DAY = '2026-12-01';
const store = makeStore('merge');
const settings = makeSettings(store, { theme: null, sound: true });
const ach = makeAchievements('merge', ACHIEVEMENTS);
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

// In a Long Game fight: reach a tile before time runs out.
const host = challengeHost();
const $ = (id) => document.getElementById(id);

const sfx = {
  slide() {
    const ac = audio();
    if (ac) tone(ac, { freq: 300, duration: 0.04, gain: 0.03, type: 'triangle' });
  },
  merge(v) {
    const ac = audio();
    if (ac) tone(ac, { freq: 220 * 2 ** (Math.log2(v) / 3), duration: 0.09, gain: 0.07 });
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let s = null;
let mode = null; // { daily } | {} | { lg }
let undoState = null;
let reached = 0;
const tileEls = new Map();

function start(next) {
  mode = next;
  const seed = mode.lg ? host.spec.seed : mode.daily ? dailySeed('merge', mode.daily) : randomSeed();
  s = newGame(seed);
  undoState = null;
  reached = 0;
  tileEls.clear();
  build();
  render();
  $('subtitle').textContent = mode.lg ? `Reach ${host.spec.target}` : mode.daily ? `Daily #${dailyNumber(mode.daily, LAUNCH_DAY)}` : 'Swipe to slide';
  if (!mode.lg) store.set('game', { mode, seed, moves: [] });
}

function slide(dir) {
  if (!s || s.over) return;
  const before = clone(s);
  const r = move(s, dir);
  if (!r.moved) return;
  undoState = before;
  if (r.merges.length) {
    const top = Math.max(...r.merges.map((m) => m.v));
    sfx.merge(top);
    if (top >= 64) navigator.vibrate?.(10);
  } else sfx.slide();
  render();
  const best = maxTile(s);
  if (best > reached) {
    reached = best;
    milestone(best);
  }
  if (s.over) finish();
}

function milestone(v) {
  if (host && mode.lg) {
    host.progress(Math.min(0.95, Math.log2(v) / Math.log2(host.spec.target)));
    if (v >= host.spec.target) {
      s.over = true;
      sfx.win();
      host.finish({ won: true, p: 1 });
    }
    return;
  }
  if (v >= 128) ach.unlock('t128');
  if (v >= 512) ach.unlock('t512');
  if (v >= 1024) ach.unlock('t1024');
  if (v >= 2048) {
    ach.unlock('t2048');
    if (v === 2048) toast('2048! Keep going if you like.', { duration: 2500 });
  }
}

function undo() {
  if (!undoState || (host && mode.lg)) return;
  s = undoState;
  undoState = null;
  render();
}

function finish() {
  if (host && mode.lg) {
    host.finish({ won: false, p: Math.min(0.85, Math.log2(maxTile(s)) / Math.log2(host.spec.target)) });
    return;
  }
  const best = store.get('best', 0);
  if (s.score > best) store.set('best', s.score);
  ach.add('games-10');
  if (mode.daily) {
    const log = store.get('daily', {});
    if (!log[mode.daily] || s.score > log[mode.daily]) store.set('daily', { ...log, [mode.daily]: s.score });
    ach.unlock('daily');
  }
  setTimeout(() => {
    openDialog({
      title: 'No moves left',
      body: el('p', { class: 'muted' }, `Score ${s.score} · highest tile ${maxTile(s)}${s.score > best ? ' · a new best' : ''}.`),
      actions: [{ label: 'Undo', value: 'undo' }, { label: 'New game', value: 'new', primary: true }],
    }).then((v) => {
      if (v === 'undo') {
        s.over = false;
        undo();
      } else start({});
    });
  }, 400);
}

// ---------- Drawing ----------

function size() {
  const r = $('wrap').parentElement.getBoundingClientRect();
  const sz = Math.floor(Math.min(r.width - 8, r.height - 60, 480));
  $('board').style.setProperty('--size', `${sz}px`);
  return sz;
}
const posOf = (i) => {
  const r = Math.floor(i / N);
  const c = i % N;
  return `translate(calc(var(--gap) + (var(--cellsize) + var(--gap)) * ${c}), calc(var(--gap) + (var(--cellsize) + var(--gap)) * ${r}))`;
};

function build() {
  size();
  const board = $('board');
  board.replaceChildren(...Array.from({ length: N * N }, (_, i) => el('div', { class: 'cell', style: `transform: ${posOf(i)}` })));
}

function render() {
  const board = $('board');
  const live = new Set();
  for (const t of s.tiles) {
    live.add(t.id);
    let e = tileEls.get(t.id);
    if (!e) {
      e = el('div', { class: 'tile' });
      tileEls.set(t.id, e);
      board.append(e);
    }
    const k = Math.log2(t.v);
    e.textContent = t.v;
    e.style.setProperty('--k', k - 1);
    e.style.setProperty('--fs', t.v >= 1024 ? 0.28 : t.v >= 128 ? 0.34 : 0.42);
    e.classList.toggle('dark', k >= 5);
    e.classList.toggle('fresh', Boolean(t.fresh));
    e.classList.toggle('merged', Boolean(t.merged));
    e.style.transform = posOf(t.i);
  }
  for (const [id, e] of tileEls) if (!live.has(id)) {
    e.remove();
    tileEls.delete(id);
  }
  $('score').textContent = s.score;
  $('best').textContent = host ? host.spec.target : Math.max(store.get('best', 0), s.score);
  $('best').previousElementSibling.textContent = host ? 'Goal' : 'Best';
  $('undo-btn').disabled = !undoState || Boolean(host);
  $('status').textContent = s.over ? 'No moves left.' : `Highest tile ${maxTile(s)}`;
}

addEventListener('resize', () => s && size());

// ---------- Input ----------

const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
  if (e.key in KEYS) {
    e.preventDefault();
    slide(KEYS[e.key]);
  } else if (e.key === 'z' || e.key === 'u') undo();
});
let touch = null;
$('wrap').addEventListener('pointerdown', (e) => (touch = { x: e.clientX, y: e.clientY }));
$('wrap').addEventListener('pointerup', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
});

function openMenu() {
  const today = dateKey();
  const daily = store.get('daily', {})[today];
  openDialog({
    title: 'Merge',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Swipe (or use the arrow keys) to slide every tile. Two equal tiles that meet merge into their sum. A new tile appears after every move. Keep going until the board fills up.'),
      el('button', { class: 'btn btn-primary', style: 'width: 100%; margin-bottom: 10px', onclick: (e) => (e.target.closest('dialog').closeWith?.(null), start({ daily: today })) }, `Daily #${dailyNumber(today, LAUNCH_DAY)}${daily ? ` · ${daily} points` : ''}`),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start({}));
}

for (const [id, name] of [['undo-btn', 'equal'], ['new-btn', 'infinity'], ['menu-btn', 'levels']]) $(id).prepend(icon(name, { size: 22 }));
$('undo-btn').addEventListener('click', undo);
$('new-btn').addEventListener('click', () => start({}));
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('undo-btn', 'new-btn', 'menu-btn');
  start({ lg: true });
  host.ready();
} else {
  start({});
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
$('board').game = { slide, get state() { return s; } };
