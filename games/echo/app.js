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
import { dateKey, dailySeed } from './core/golf.js';
import { randomSeed } from './core/rng.js';
import ACHIEVEMENTS from './achievements.js';
import { PAD_COUNTS, NOTES, SHAPES, newGame, press, beat, expected } from './js/echo.js';

const store = makeStore('echo');
const settings = makeSettings(store, { theme: null, sound: true, pads: 4, reverse: false, daily: false });
const ach = makeAchievements('echo', ACHIEVEMENTS);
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

// In a Long Game fight: the spec sets the pads, the direction and how long
// a sequence to reach. Echo always makes sound there (it's half the game),
// unless the player turned sound off.
const host = challengeHost();

const $ = (id) => document.getElementById(id);

// Shapes, so every pad can be told apart without colour (viewBox 0 0 24 24).
const SHAPE_PATHS = {
  circle: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z',
  square: 'M4 4h16v16H4z',
  triangle: 'M12 3l10 18H2z',
  diamond: 'M12 2l10 10-10 10L2 12z',
  star: 'M12 2l3 7 7 .6-5.4 4.6L18.2 22 12 18.2 5.8 22l1.6-7.8L2 9.6 9 9z',
  heart: 'M12 21s-9-5.6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.4-9 12-9 12z',
  moon: 'M15 3a9 9 0 1 0 6 15A7.5 7.5 0 0 1 15 3z',
  drop: 'M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z',
  cross: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
};

const play = (pad, ms = 280) => {
  const ac = audio();
  if (ac) tone(ac, { freq: NOTES[pad], duration: ms / 1000, gain: 0.1, type: 'triangle' });
};
const sfx = {
  wrong() {
    const ac = audio();
    if (ac) [196, 155.56].forEach((f, i) => tone(ac, { freq: f, duration: 0.25, gain: 0.07, when: i * 0.14, type: 'sawtooth' }));
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let s = null;
let phase = 'idle'; // idle | showing | listening | over
let showToken = 0;
let replays = 0;
let mode = null;

function setup() {
  const spec = host?.spec;
  const pads = spec?.pads ?? settings.get('pads');
  const reverse = spec?.reverse ?? settings.get('reverse');
  const daily = !spec && settings.get('daily');
  mode = { pads, reverse, daily, speed: spec?.speed ?? 1 };
  const seed = spec ? spec.seed : daily ? dailySeed('echo', dateKey()) : randomSeed();
  s = newGame({ seed, pads, reverse });
  replays = 0;
  phase = 'idle';
  buildPads();
  $('go-btn').hidden = false;
  $('go-btn').textContent = host ? 'Start' : 'Start';
  $('subtitle').textContent = `${{ 4: 'Four', 6: 'Six', 9: 'Nine' }[pads]} pads${reverse ? ' · backwards' : ''}${daily ? ' · daily' : ''}${host ? ` · reach ${host.spec.target}` : ''}`;
  $('status').textContent = reverse ? 'Watch, then play it back backwards.' : 'Watch, then play it back.';
  hud();
}

function buildPads() {
  const cols = mode.pads === 4 ? 2 : 3;
  const box = $('pads');
  box.style.setProperty('--cols', cols);
  box.replaceChildren(
    ...Array.from({ length: mode.pads }, (_, k) =>
      el('button', { class: 'pad', dataset: { k }, style: `--c: var(--pad-${k})`, 'aria-label': `${SHAPES[k]} pad`, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SHAPE_PATHS[SHAPES[k]]}"/></svg>` }),
    ),
  );
}

const padEl = (k) => document.querySelector(`.pad[data-k="${k}"]`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function light(k, ms) {
  const p = padEl(k);
  p?.classList.add('lit');
  play(k, ms * 0.9);
  await wait(ms);
  p?.classList.remove('lit');
}

async function showRound() {
  const token = ++showToken;
  phase = 'showing';
  $('pads').classList.remove('listening');
  $('status').textContent = `Round ${s.length}: watch…`;
  hud();
  await wait(550);
  const ms = beat(s.length, mode.speed);
  for (let k = 0; k < s.length; k++) {
    if (token !== showToken) return;
    await light(s.seq[k], ms);
    await wait(ms * 0.35);
  }
  if (token !== showToken) return;
  phase = 'listening';
  $('pads').classList.add('listening');
  $('status').textContent = s.reverse ? 'Your turn, backwards.' : 'Your turn.';
}

async function tapPad(k) {
  if (phase !== 'listening') return;
  const r = press(s, k);
  light(k, 200);
  if (r === 'wrong') {
    phase = 'over';
    padEl(k)?.classList.add('wrong');
    const right = padEl(s.reverse ? s.seq[s.length - 1 - s.at] : s.seq[s.at]);
    right?.classList.add('lit');
    setTimeout(() => right?.classList.remove('lit'), 900);
    sfx.wrong();
    navigator.vibrate?.(60);
    return gameOver();
  }
  if (r === 'round') {
    navigator.vibrate?.(10);
    hud();
    achievementsFor();
    if (host && s.score >= host.spec.target) {
      phase = 'over';
      sfx.win();
      $('status').textContent = 'Every note, in order.';
      host.finish({ won: true, hints: replays, p: 1 });
      return;
    }
    host?.progress(Math.min(0.95, s.score / host.spec.target));
    await wait(600);
    if (phase === 'listening') showRound();
  }
}

function achievementsFor() {
  ach.unlock('first-round');
  ach.at('reach-8', s.score);
  ach.at('reach-15', s.score);
  ach.at('reach-25', s.score);
  if (mode.pads === 9) ach.at('nine-10', s.score);
  if (mode.reverse) ach.at('reverse-8', s.score);
}

function gameOver() {
  const key = `${mode.pads}${mode.reverse ? 'r' : ''}`;
  if (host) {
    host.finish({ won: false, hints: replays, p: Math.min(0.9, s.score / host.spec.target) });
    $('status').textContent = `That was ${SHAPES[expected(s)]}.`;
    return;
  }
  const bests = store.get('bests', {});
  const isBest = s.score > (bests[key] || 0);
  if (isBest) store.set('bests', { ...bests, [key]: s.score });
  if (mode.daily) store.set('daily', { ...store.get('daily', {}), [dateKey()]: Math.max(s.score, store.get('daily', {})[dateKey()] || 0) });
  $('status').textContent = `${isBest && s.score ? 'New best! ' : ''}You echoed ${s.score} in a row.`;
  $('go-btn').hidden = false;
  $('go-btn').textContent = 'Play again';
  hud();
}

function hud() {
  const key = `${mode.pads}${mode.reverse ? 'r' : ''}`;
  $('round').textContent = s.length;
  $('best').textContent = host ? host.spec.target : store.get('bests', {})[key] || 0;
  $('best').previousElementSibling.textContent = host ? 'Goal' : 'Best';
  $('replay-btn').disabled = phase !== 'listening' || s.at > 0 || Boolean(host?.silence);
}

function begin() {
  if (phase === 'over') setup();
  $('go-btn').hidden = true;
  showRound();
}

// Replay shows the round again (once you've started answering, it's too late).
function replay() {
  if (phase !== 'listening' || s.at > 0 || host?.silence) return;
  replays++;
  showRound();
}

$('pads').addEventListener('pointerdown', (e) => {
  const pad = e.target.closest('.pad');
  if (!pad) return;
  e.preventDefault();
  tapPad(Number(pad.dataset.k));
});
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
  const n = Number(e.key);
  if (n >= 1 && n <= mode.pads) tapPad(n - 1);
  else if ((e.key === ' ' || e.key === 'Enter') && !$('go-btn').hidden) {
    e.preventDefault();
    begin();
  }
});
$('go-btn').addEventListener('click', begin);
$('replay-btn').addEventListener('click', replay);

function openMode() {
  const bests = store.get('bests', {});
  openDialog({
    title: 'Mode',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Pads'), segmented('pads', PAD_COUNTS.map((n) => [n, String(n)]), settings.get('pads'), (v) => settings.set('pads', Number(v)))),
      toggle('Backwards', settings.get('reverse'), (v) => settings.set('reverse', v), 'Play each sequence back in reverse order'),
      toggle('Daily sequence', settings.get('daily'), (v) => settings.set('daily', v), 'The same sequence for everyone today'),
      el('p', { class: 'muted small' }, `Bests: ${PAD_COUNTS.map((n) => `${n} pads ${bests[n] || 0}${bests[`${n}r`] ? ` (backwards ${bests[`${n}r`]})` : ''}`).join(' · ')}`),
    ),
    actions: [{ label: 'Play', value: 'go', primary: true }],
  }).then(() => {
    showToken++;
    setup();
  });
}
function openSettings() {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Pads light up in a sequence, each with its own note and shape. Play the sequence back; each round adds one more. One wrong pad ends the run. Keys 1–9 press the pads.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v), 'Each pad has its own note: it helps.'),
    ),
  });
}

for (const [id, name] of [['mode-btn', 'levels'], ['replay-btn', 'equal'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('mode-btn').addEventListener('click', openMode);
$('menu-btn').addEventListener('click', openSettings);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

setup();
if (host) {
  host.hide('mode-btn', 'menu-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openSettings();
}
// Reachable from browser tests.
$('pads').game = { get state() { return s; }, get phase() { return phase; }, tapPad, begin };
