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
import { SIZES, generate, press, allOff, solve } from './js/switchboard.js';

const LAUNCH_DAY = '2026-12-01';
const store = makeStore('switchboard');
const settings = makeSettings(store, { theme: null, sound: true, size: 5 });
const ach = makeAchievements('switchboard', ACHIEVEMENTS);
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

const sfx = {
  click(on) {
    const ac = audio();
    if (ac) tone(ac, { freq: on ? 620 : 420, duration: 0.05, gain: 0.06, type: 'square' });
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let spec = null; // { n, daily } | { n } | { lg }
let puzzle = null;
let lights = null;
let history = [];
let hints = 0;
let hintAt = -1;
let done = false;

function start(next) {
  spec = next;
  const seed = spec.lg ? spec.seed : spec.daily ? dailySeed('switchboard', spec.daily) : randomSeed();
  puzzle = generate(seed, spec.n);
  lights = puzzle.lights.slice();
  history = [];
  hints = 0;
  hintAt = -1;
  done = false;
  build();
  render();
  $('subtitle').textContent = spec.lg ? `${spec.n}×${spec.n} · all off` : spec.daily ? `Daily #${dailyNumber(spec.daily, LAUNCH_DAY)} · ${spec.n}×${spec.n}` : `${spec.n}×${spec.n}`;
}

function tap(i) {
  if (done) return;
  history.push(lights);
  lights = press(puzzle.n, lights, i);
  hintAt = -1;
  sfx.click(lights[i]);
  navigator.vibrate?.(6);
  render();
  if (allOff(lights)) finish();
}

function undo() {
  if (done || !history.length) return;
  lights = history.pop();
  hintAt = -1;
  render();
}

function hint() {
  if (done || host?.silence) return;
  const best = solve(puzzle.n, lights);
  if (!best?.length) return;
  hintAt = best[0];
  hints++;
  render();
}

function finish() {
  done = true;
  const taps = history.length;
  sfx.win();
  if (host && spec.lg) {
    host.finish({ won: true, moves: taps, par: puzzle.par, hints });
    return;
  }
  ach.unlock('first');
  if (taps <= puzzle.par && !hints) ach.unlock('par');
  if (puzzle.n >= 7) ach.unlock('seven');
  ach.add('solved-25');
  if (spec.daily) {
    ach.unlock('daily');
    const log = store.get('daily', {});
    if (!log[spec.daily] || taps < log[spec.daily]) store.set('daily', { ...log, [spec.daily]: taps });
  }
  setTimeout(() => {
    openDialog({
      title: taps <= puzzle.par ? 'Lights out, at par!' : 'Lights out',
      body: el('p', { class: 'muted' }, `${taps} taps (par ${puzzle.par})${hints ? ` · ${hints} hint${hints > 1 ? 's' : ''}` : ''}. ${taps > puzzle.par ? 'The order never matters, and tapping a switch twice undoes it.' : ''}`),
      actions: [{ label: 'Next', value: 'next', primary: true }],
    }).then(() => start({ n: settings.get('size') }));
  }, 500);
}

// ---------- Drawing ----------

function build() {
  const box = $('lights');
  const n = puzzle.n;
  box.style.setProperty('--n', n);
  const s = Math.floor(Math.min((innerWidth - 70) / (n + (n - 1) * 0.16), (innerHeight - 280) / (n + (n - 1) * 0.16), 76));
  box.style.setProperty('--s', `${s}px`);
  box.replaceChildren(...Array.from({ length: n * n }, (_, i) => el('button', { class: 'light', dataset: { i }, onclick: () => tap(i), 'aria-label': `Light ${Math.floor(i / n) + 1}, ${(i % n) + 1}` })));
}

function render() {
  document.querySelectorAll('.light').forEach((b) => {
    const i = Number(b.dataset.i);
    b.classList.toggle('on', Boolean(lights[i]));
    b.classList.toggle('hint', i === hintAt);
    b.setAttribute('aria-pressed', lights[i] ? 'true' : 'false');
  });
  $('taps').textContent = history.length;
  $('par').textContent = puzzle.par;
  const on = lights.filter(Boolean).length;
  $('status').textContent = done ? 'All dark.' : `${on} light${on === 1 ? '' : 's'} on`;
  $('undo-btn').disabled = !history.length || done;
  $('hint-btn').disabled = done || Boolean(host?.silence);
}

addEventListener('resize', () => puzzle && (build(), render()));

function openMenu() {
  const today = dateKey();
  const daily = store.get('daily', {})[today];
  openDialog({
    title: 'Switchboard',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Tapping a light flips it and its neighbours above, below, left and right. Turn every light off. The order of taps never matters, and tapping twice undoes it, so par is exactly the fewest taps.'),
      el('button', { class: 'btn btn-primary', style: 'width: 100%; margin-bottom: 10px', onclick: (e) => (e.target.closest('dialog').closeWith?.(null), start({ n: 5, daily: today })) }, `Daily #${dailyNumber(today, LAUNCH_DAY)}${daily ? ` · ${daily} taps` : ''}`),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Size'), segmented('size', SIZES.map((n) => [n, `${n}×${n}`]), settings.get('size'), (v) => settings.set('size', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New board', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start({ n: settings.get('size') }));
}

for (const [id, name] of [['undo-btn', 'equal'], ['hint-btn', 'bulb'], ['new-btn', 'infinity'], ['menu-btn', 'levels']]) $(id).prepend(icon(name, { size: 22 }));
$('undo-btn').addEventListener('click', undo);
$('hint-btn').addEventListener('click', hint);
$('new-btn').addEventListener('click', () => start({ n: settings.get('size') }));
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('new-btn', 'menu-btn');
  start({ lg: true, seed: host.spec.seed, n: host.spec.n });
  host.ready();
} else {
  start({ n: settings.get('size') });
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
$('lights').game = { tap, get state() { return { lights, puzzle, done }; } };
