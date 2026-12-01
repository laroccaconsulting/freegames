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
import { SIZES, newGame, flip, close, done, pairsOf, par } from './js/pairs.js';
import { FACES } from './js/faces.js';

const LAUNCH_DAY = '2026-12-01';
const store = makeStore('pairs');
const settings = makeSettings(store, { theme: null, sound: true, size: 'medium' });
const ach = makeAchievements('pairs', ACHIEVEMENTS);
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

// In a Long Game fight: a board from the spec's seed and size.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const SIZE_NAMES = { small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' };

const sfx = {
  flip() {
    const ac = audio();
    if (ac) tone(ac, { freq: 700, duration: 0.04, gain: 0.05, type: 'triangle' });
  },
  match(streak) {
    const ac = audio();
    if (ac) [0, 4, 7].forEach((st, i) => tone(ac, { freq: 523.25 * 2 ** ((st + Math.min(streak, 5) * 2) / 12), duration: 0.12, gain: 0.07, when: i * 0.06 }));
  },
  miss() {
    const ac = audio();
    if (ac) tone(ac, { freq: 220, duration: 0.1, gain: 0.05, type: 'triangle' });
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let s = null;
let spec = null; // { size, daily } | { size } | { lg }
let closer = null;

function start(next) {
  clearTimeout(closer);
  spec = next;
  const seed = spec.lg ? spec.seed : spec.daily ? dailySeed('pairs', spec.daily) : randomSeed();
  s = newGame(seed, spec.size);
  build();
  render();
  $('subtitle').textContent = spec.lg ? `${SIZE_NAMES[spec.size]} · find every pair` : spec.daily ? `Daily #${dailyNumber(spec.daily, LAUNCH_DAY)} · ${SIZE_NAMES[spec.size]}` : `${SIZE_NAMES[spec.size]} · ${pairsOf(s)} pairs`;
  $('status').textContent = 'Turn two cards. Remember what you see.';
}

function tap(i) {
  // A tap while a miss is showing turns those two back first.
  if (s.open.length === 2) {
    clearTimeout(closer);
    close(s);
  }
  const r = flip(s, i);
  if (!r) return render();
  sfx.flip();
  if (r === 'match') {
    setTimeout(() => sfx.match(s.streak), 120);
    navigator.vibrate?.(12);
    render([s.faces[i]]);
    host?.progress(Math.min(0.95, s.found.filter(Boolean).length / s.faces.length));
    if (done(s)) finish();
    return;
  }
  if (r === 'miss') {
    setTimeout(sfx.miss, 200);
    closer = setTimeout(() => {
      close(s);
      render();
    }, 900);
  }
  render();
}

function finish() {
  const p = par(s);
  if (host && spec.lg) {
    setTimeout(sfx.win, 300);
    host.finish({ won: true, moves: s.turns, par: p, hints: 0 });
    return;
  }
  ach.unlock('first');
  if (s.turns <= p) ach.unlock('sharp');
  if (s.misses === 0) ach.unlock('no-repeat');
  if (s.best >= 5) ach.unlock('streak-5');
  if (spec.size === 'huge') ach.unlock('huge');
  ach.add('games-25');
  const key = spec.size;
  const bests = store.get('bests', {});
  const isBest = !bests[key] || s.turns < bests[key];
  if (isBest) store.set('bests', { ...bests, [key]: s.turns });
  if (spec.daily) {
    ach.unlock('daily');
    const log = store.get('daily', {});
    if (!log[spec.daily] || s.turns < log[spec.daily]) store.set('daily', { ...log, [spec.daily]: s.turns });
  }
  setTimeout(() => {
    sfx.win();
    openDialog({
      title: s.turns <= p ? 'Sharp memory!' : 'All pairs found',
      body: el('p', { class: 'muted' }, `${s.turns} turns (par ${p})${s.misses ? ` · ${s.misses} repeat miss${s.misses > 1 ? 'es' : ''}` : ' · no repeat misses'}${isBest ? ' · a new best' : ''}.`),
      actions: [{ label: 'Play again', value: 'again', primary: true }],
    }).then(() => start({ size: settings.get('size') }));
  }, 600);
}

// ---------- Drawing ----------

function build() {
  const box = $('cards');
  box.style.setProperty('--cols', s.cols);
  sizeCards();
  box.replaceChildren(
    ...s.faces.map((f, i) => {
      const [name, d] = FACES[f];
      return el(
        'button',
        { class: 'card', dataset: { i }, style: `--c: var(--face-${f % 6})`, 'aria-label': 'Face-down card', onclick: () => tap(i) },
        el('div', { class: 'card-inner' }, el('div', { class: 'card-face card-back' }), el('div', { class: 'card-face card-front', html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, 'aria-label': name })),
      );
    }),
  );
}
function sizeCards() {
  if (!s) return;
  const r = $('wrap').getBoundingClientRect();
  const gap = Math.max(6, Math.min(12, r.width / 40));
  const card = Math.floor(Math.min((r.width - gap * (s.cols - 1) - 8) / s.cols, (r.height - gap * (s.rows - 1) - 8) / s.rows / 1.3, 110));
  $('cards').style.setProperty('--card', `${card}px`);
  $('cards').style.setProperty('--gap', `${gap}px`);
}

function render(popFaces = []) {
  document.querySelectorAll('.card').forEach((c) => {
    const i = Number(c.dataset.i);
    const up = s.found[i] || s.open.includes(i);
    c.classList.toggle('up', up);
    c.classList.toggle('found', s.found[i]);
    c.classList.toggle('pop', popFaces.includes(s.faces[i]) && s.found[i]);
    c.setAttribute('aria-label', up ? FACES[s.faces[i]][0] : 'Face-down card');
  });
  const left = pairsOf(s) - s.found.filter(Boolean).length / 2;
  $('turns').textContent = s.turns;
  $('left').textContent = left;
  if (!done(s) && s.turns > 0) $('status').textContent = s.streak >= 2 ? `${s.streak} in a row!` : `Par ${par(s)} turns`;
}

addEventListener('resize', sizeCards);

function openMenu() {
  const today = dateKey();
  const bests = store.get('bests', {});
  const daily = store.get('daily', {})[today];
  openDialog({
    title: 'Pairs',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Turn two cards a turn. A pair stays up; anything else turns back over. Find every pair in as few turns as you can: par is about what a sharp memory needs.'),
      el('button', { class: 'btn btn-primary', style: 'width: 100%; margin-bottom: 10px', onclick: (e) => (e.target.closest('dialog').closeWith?.(null), start({ size: 'large', daily: today })) }, `Daily #${dailyNumber(today, LAUNCH_DAY)}${daily ? ` · ${daily} turns` : ''}`),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Size'), segmented('size', Object.keys(SIZES).map((k) => [k, `${SIZES[k][0] * SIZES[k][1]}`]), settings.get('size'), (v) => settings.set('size', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      el('p', { class: 'muted small' }, `Best turns: ${Object.keys(SIZES).map((k) => `${SIZE_NAMES[k]} ${bests[k] ?? '–'}`).join(' · ')}`),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start({ size: settings.get('size') }));
}

for (const [id, name] of [['new-btn', 'infinity'], ['menu-btn', 'levels']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', () => start({ size: settings.get('size') }));
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('new-btn', 'menu-btn');
  start({ lg: true, seed: host.spec.seed, size: host.spec.size });
  host.ready();
} else {
  start({ size: settings.get('size') });
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
// Reachable from browser tests.
$('cards').game = { tap, get state() { return s; } };
