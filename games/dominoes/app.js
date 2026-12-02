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
import { randomSeed } from './core/rng.js';
import ACHIEVEMENTS from './achievements.js';
import { deal, plays, play, draw, pass, choose, ends, handPips } from './js/dominoes.js';

const store = makeStore('dominoes');
const settings = makeSettings(store, { theme: null, sound: true, level: 'medium', target: 100 });
const ach = makeAchievements('dominoes', ACHIEVEMENTS);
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

// In a Long Game fight: a match to a points target against the spec's computer.
const host = challengeHost();
const $ = (id) => document.getElementById(id);

const sfx = {
  clack() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.04, freq: 2600, gain: 0.12 });
  },
  draw() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.06, freq: 1200, gain: 0.06 });
  },
  round(won) {
    const ac = audio();
    if (ac) (won ? [523.25, 659.25, 783.99] : [392, 311.13]).forEach((f, i) => tone(ac, { freq: f, duration: 0.15, gain: 0.07, when: i * 0.1 }));
  },
  win: () => sounds.win(),
};

// Pips on one half (viewBox 0 0 20 20).
const PIP = { 0: [], 1: [[10, 10]], 2: [[5, 5], [15, 15]], 3: [[5, 5], [10, 10], [15, 15]], 4: [[5, 5], [15, 5], [5, 15], [15, 15]], 5: [[5, 5], [15, 5], [10, 10], [5, 15], [15, 15]], 6: [[5, 4.5], [15, 4.5], [5, 10], [15, 10], [5, 15.5], [15, 15.5]] };
const half = (n) => `<svg class="half" viewBox="0 0 20 20" aria-hidden="true">${PIP[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1"/>`).join('')}</svg>`;
const tileEl = (t, cls = '') => el('span', { class: `tile ${cls}`, html: half(t[0]) + half(t[1]), 'aria-label': `${t[0]}–${t[1]}` });

// ---------- Game ----------

let s = null;
let match = null; // { seed, target, level, round }
let lacks = [[], []];
let picked = null;
let busy = false;
let lastPlaced = -1;

function newMatch() {
  match = { seed: host?.spec.seed ?? randomSeed(), target: host?.spec.target ?? settings.get('target'), level: host?.spec.level ?? settings.get('level'), round: 0, scores: [0, 0] };
  newRound();
}

function newRound(first = null) {
  s = deal(match.seed, match.round, match.scores, first);
  lacks = [[], []];
  picked = null;
  busy = false;
  lastPlaced = -1;
  render();
  step();
}

function step() {
  render();
  if (s.winner >= 0) return roundOver();
  if (s.turn === 0) return;
  busy = true;
  render();
  setTimeout(() => {
    const m = choose(s, match.level, Math.random, lacks[0]);
    if (m) {
      play(s, m.tile, m.side);
      lastPlaced = m.side === 'L' ? 0 : s.line.length - 1;
      sfx.clack();
    } else {
      noteLack(1);
      if (draw(s)) sfx.draw();
      else pass(s);
    }
    busy = false;
    step();
  }, 650);
}

// A player who can't play lacks both open numbers: the computer remembers.
function noteLack(p) {
  const e = ends(s);
  if (e) for (const n of e) if (!lacks[p].includes(n)) lacks[p].push(n);
}

function tapTile(k) {
  if (busy || s.turn !== 0 || s.winner >= 0) return;
  const tile = s.hands[0][k];
  const options = plays(s, 0).filter((o) => o.tile === tile);
  if (!options.length) return toast('That tile doesn’t match either end.', { duration: 1400 });
  if (options.length === 2 && ends(s)[0] !== ends(s)[1]) {
    picked = tile;
    render();
    return chooseSide(tile);
  }
  place(tile, options[0].side);
}

function chooseSide(tile) {
  const e = ends(s);
  openDialog({
    title: 'Which end?',
    body: el('p', { class: 'muted' }, `It fits the ${e[0]} on the left and the ${e[1]} on the right.`),
    actions: [{ label: `Left (${e[0]})`, value: 'L' }, { label: `Right (${e[1]})`, value: 'R', primary: true }],
  }).then((side) => {
    picked = null;
    if (side) place(tile, side);
    else render();
  });

}

function place(tile, side) {
  if (!play(s, tile, side)) return;
  lastPlaced = side === 'L' ? 0 : s.line.length - 1;
  sfx.clack();
  navigator.vibrate?.(8);
  step();
}

function playerDraw() {
  if (busy || s.turn !== 0) return;
  noteLack(0);
  if (draw(s)) {
    sfx.draw();
    render();
  }
}
function playerPass() {
  if (busy || s.turn !== 0) return;
  if (pass(s)) step();
}

function roundOver() {
  match.scores = s.scores.slice();
  const w = s.winner;
  if (w === 0) sfx.round(true);
  else if (w === 1) sfx.round(false);
  const done = match.scores.some((v) => v >= match.target);
  const won = match.scores[0] >= match.target;
  if (host && done) {
    if (won) sfx.win();
    host.finish({ won, margin: match.scores[0] - match.scores[1], p: Math.min(0.85, match.scores[0] / match.target) });
    return;
  }
  host?.progress(Math.min(0.9, match.scores[0] / match.target));
  if (!host) {
    if (w === 0) ach.unlock('first-round');
    if (w === 0 && s.won >= 30) ach.unlock('big-round');
    if (w === 0 && s.lastBlock) ach.unlock('blocked');
    if (done && won) {
      ach.unlock('match');
      if (match.level === 'hard') ach.unlock('beat-hard');
      if (match.scores[1] === 0) ach.unlock('shutout');
    }
  }
  const title = w === 2 ? 'Blocked: a tie' : `${w === 0 ? 'You' : 'The computer'} ${w === 0 ? 'take' : 'takes'} the round${s.lastBlock ? ' (blocked)' : ''}`;
  const body = el('p', { class: 'muted' }, `${w < 2 ? `+${s.won} points. ` : ''}Score ${match.scores[0]}–${match.scores[1]} (first to ${match.target}).`);
  setTimeout(() => {
    openDialog({
      title: done ? (won ? 'You win the match!' : 'The computer wins the match') : title,
      body,
      actions: [{ label: done ? 'New match' : 'Next round', value: 'next', primary: true }],
    }).then(() => {
      if (done) return newMatch();
      match.round++;
      newRound(w === 2 ? null : w);
    });
  }, 900);
}

// ---------- Drawing ----------

function render() {
  // The line winds back and forth in rows that fit the table.
  const width = $('table').clientWidth - 16;
  const unit = 22;
  const perRow = Math.max(3, Math.floor(width / (unit * 2 + 3)));
  const rows = [];
  for (let k = 0; k < s.line.length; k += perRow) rows.push(s.line.slice(k, k + perRow).map((x, j) => ({ ...x, at: k + j })));
  $('line').replaceChildren(
    ...rows.map((row, r) =>
      el('div', { class: `line-row${r % 2 ? ' rev' : ''}` }, ...row.map((x) => tileEl(r % 2 && !x.double ? [x.t[1], x.t[0]] : x.t, `${x.double ? 'double' : ''}${x.at === lastPlaced ? ' new' : ''}`))),
    ),
  );
  if (!s.line.length) $('line').replaceChildren(el('p', { class: 'muted', style: 'color: #f3efe2; margin: 30px 0' }, s.turn === 0 ? 'Lead with any tile.' : 'The computer leads…'));
  const can = s.turn === 0 && !busy && s.winner < 0 ? plays(s, 0) : [];
  $('hand').replaceChildren(
    ...s.hands[0].map((t, k) => el('button', { class: `${can.some((o) => o.tile === t) ? 'can' : ''}${picked === t ? ' picked' : ''}`, disabled: s.turn !== 0 || busy || s.winner >= 0 || null, onclick: () => tapTile(k) }, tileEl(t))),
  );
  $('backs').replaceChildren(...s.hands[1].map(() => el('i')));
  $('bone').textContent = `Boneyard ${s.bone.length}`;
  $('rival-label').textContent = `Computer · ${s.hands[1].length}`;
  const mine = s.turn === 0 && !busy && s.winner < 0;
  $('draw-btn').hidden = !(mine && !can.length && s.bone.length);
  $('pass-btn').hidden = !(mine && !can.length && !s.bone.length);
  $('me').textContent = s.scores[0];
  $('cpu').textContent = s.scores[1];
  $('status').textContent = s.winner >= 0 ? '' : busy ? 'The computer is playing…' : mine ? (can.length ? 'Your turn: play a glowing tile.' : s.bone.length ? 'No match: draw a tile.' : 'No match and the boneyard is empty: pass.') : '';
  $('subtitle').textContent = `First to ${match.target} · ${match.level} computer · you have ${handPips(s.hands[0])} pips`;
}

function openMenu() {
  openDialog({
    title: 'Dominoes',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Seven tiles each; the rest are the boneyard. Play a tile that matches an open end. Can’t? Draw until you can, or pass when the boneyard is empty. Empty your hand first to score the pips left in the other hand. If nobody can move, the lighter hand scores the difference.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Computer'), segmented('level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], settings.get('level'), (v) => settings.set('level', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Match to'), segmented('target', [[50, '50'], [100, '100'], [150, '150']], settings.get('target'), (v) => settings.set('target', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New match', value: 'new', primary: true }],
  }).then((v) => v === 'new' && newMatch());
}

for (const [id, name] of [['new-btn', 'flag'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', newMatch);
$('menu-btn').addEventListener('click', openMenu);
$('draw-btn').addEventListener('click', playerDraw);
$('pass-btn').addEventListener('click', playerPass);
addEventListener('resize', () => s && render());

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

newMatch();
if (host) {
  host.hide('new-btn', 'menu-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
$('hand').game = { get state() { return s; }, tapTile, playerDraw, playerPass };
