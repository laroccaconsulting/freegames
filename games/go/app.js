import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, noiseBurst, tone } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { icon } from './core/icons.js';
import ACHIEVEMENTS from './achievements.js';
import { KOMI, newGame, play, pass, score, choose } from './js/go.js';

const store = makeStore('go');
const settings = makeSettings(store, { theme: null, sound: true, opponent: 'medium', size: 9, colour: 'black' });
const ach = makeAchievements('go', ACHIEVEMENTS);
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

// In a Long Game fight: the spec picks the board and the computer; you play Black.
const host = challengeHost();
const $ = (id) => document.getElementById(id);
const OPPONENTS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['friend', 'Friend']];

const sfx = {
  stone() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.03, freq: 3200, gain: 0.14 });
  },
  capture(n) {
    const ac = audio();
    if (ac) for (let k = 0; k < Math.min(n, 4); k++) noiseBurst(ac, { duration: 0.03, freq: 2200, gain: 0.08, when: 0.05 + k * 0.05 });
  },
  pass() {
    const ac = audio();
    if (ac) tone(ac, { freq: 330, duration: 0.1, gain: 0.05, type: 'triangle' });
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let game = null; // { opponent, me: 1 | 2, state, history }
let thinking = null;
const friend = () => game.opponent === 'friend';
const nameOf = (p) => (friend() ? (p === 1 ? 'Black' : 'White') : p === game.me ? 'You' : 'Computer');

function start(opts = {}) {
  clearTimeout(thinking);
  thinking = null;
  const n = opts.size ?? settings.get('size');
  game = { opponent: opts.opponent ?? settings.get('opponent'), me: (opts.colour ?? settings.get('colour')) === 'white' ? 2 : 1, state: newGame(n), history: [] };
  build();
  next();
}

function apply(after, i) {
  game.history.push(game.state);
  game.state = after;
  if (i >= 0) {
    sfx.stone();
    if (after.taken?.length) setTimeout(() => sfx.capture(after.taken.length), 60);
  } else sfx.pass();
  if (after.over) return finish();
  next(i);
}

function next(fresh = -1) {
  render(fresh);
  const s = game.state;
  if (s.over || friend() || s.turn === game.me) return;
  thinking = setTimeout(() => {
    const i = choose(game.state, game.opponent);
    thinking = null;
    if (i < 0) {
      toast('The computer passes.', { duration: 1500 });
      apply(pass(game.state), -1);
    } else apply(play(game.state, i), i);
  }, 60);
  render(fresh);
}

function tap(i) {
  const s = game.state;
  if (thinking || s.over) return;
  if (!friend() && s.turn !== game.me) return;
  const after = play(s, i);
  if (!after) return toast(s.board[i] ? 'That point is taken.' : i === s.ko ? 'Ko: you can’t retake straight away. Play elsewhere first.' : 'That would leave your stones with no liberties.', { duration: 1800 });
  navigator.vibrate?.(6);
  apply(after, i);
}

function playerPass() {
  const s = game.state;
  if (thinking || s.over || (!friend() && s.turn !== game.me)) return;
  apply(pass(s), -1);
}

function undo() {
  if (host || !game.history.length) return;
  clearTimeout(thinking);
  thinking = null;
  let s = game.history.pop();
  if (!friend()) while (game.history.length && s.turn !== game.me) s = game.history.pop();
  game.state = s;
  next();
}

function finish() {
  const sc = score(game.state);
  render(-1, sc.owner);
  const blackWins = sc.margin > 0;
  const won = (game.me === 1) === blackWins;
  const by = Math.abs(sc.margin);
  if (host) {
    if (won) sfx.win();
    host.finish({ won, margin: by, p: won ? 1 : Math.max(0, 0.8 - by / 40) });
    return;
  }
  if (!friend() && won) {
    ach.unlock('first-win');
    if (game.opponent === 'medium') ach.unlock('beat-medium');
    if (game.opponent === 'hard') ach.unlock('beat-hard');
    if (by >= 20) ach.unlock('big-win');
    ach.add('wins-10');
  }
  if (friend()) ach.unlock('friend');
  if (won || friend()) sfx.win();
  setTimeout(() => {
    openDialog({
      title: friend() ? `${blackWins ? 'Black' : 'White'} wins by ${by}` : won ? `You win by ${by}` : `The computer wins by ${by}`,
      body: el('p', { class: 'muted' }, `Black ${sc.black} · White ${sc.white} (${sc.white - KOMI} + ${KOMI} komi). Shaded points show whose area they count for.`),
      actions: [{ label: 'See the board', value: null }, { label: 'Play again', value: 'again', primary: true }],
    }).then((v) => v === 'again' && start());
  }, 500);
}

// ---------- Drawing ----------

const STEP = 10;
function build() {
  const n = game.state.n;
  const size = STEP * (n + 1);
  const svg = $('board');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  const at = (k) => STEP * (k + 1);
  let lines = '';
  for (let k = 0; k < n; k++) lines += `<path d="M${at(0)} ${at(k)}H${at(n - 1)}M${at(k)} ${at(0)}V${at(n - 1)}"/>`;
  const stars = n === 9 ? [20, 24, 40, 56, 60] : n === 7 ? [16, 18, 24, 30, 32] : [];
  const starPts = stars.map((i) => `<circle cx="${at(i % n)}" cy="${at(Math.floor(i / n))}" r="0.9" fill="var(--line)"/>`).join('');
  const pts = Array.from({ length: n * n }, (_, i) => `<circle class="pt" data-i="${i}" cx="${at(i % n)}" cy="${at(Math.floor(i / n))}" r="${STEP / 2}" role="gridcell" aria-label="${'ABCDEFGHJ'[i % n]}${n - Math.floor(i / n)}"/>`).join('');
  svg.innerHTML = `<defs><radialGradient id="gb" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="var(--black-1)"/><stop offset="1" stop-color="var(--black-2)"/></radialGradient><radialGradient id="gw" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="var(--white-1)"/><stop offset="1" stop-color="var(--white-2)"/></radialGradient><linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--wood)"/><stop offset="1" stop-color="var(--wood-2)"/></linearGradient></defs><rect width="${size}" height="${size}" fill="url(#wood)"/><g stroke="var(--line)" stroke-width="0.35">${lines}</g>${starPts}<g id="area"></g><g id="stones"></g><g id="pts">${pts}</g>`;
}

function render(fresh = -1, owner = null) {
  const s = game.state;
  const n = s.n;
  const at = (k) => STEP * (k + 1);
  let stones = '';
  s.board.forEach((v, i) => {
    if (!v) return;
    stones += `<circle class="stone${i === fresh ? ' new' : ''}" cx="${at(i % n)}" cy="${at(Math.floor(i / n))}" r="${STEP * 0.47}" fill="url(#g${v === 1 ? 'b' : 'w'})" stroke="rgba(0,0,0,0.35)" stroke-width="0.3"/>`;
  });
  const last = s.moves[s.moves.length - 1];
  if (last >= 0) stones += `<circle cx="${at(last % n)}" cy="${at(Math.floor(last / n))}" r="1.8" fill="none" stroke="${s.board[last] === 1 ? '#fff' : '#000'}" stroke-width="0.6"/>`;
  $('stones').innerHTML = stones;
  $('area').innerHTML = owner ? owner.map((o, i) => (o && !s.board[i] ? `<rect x="${at(i % n) - 2.2}" y="${at(Math.floor(i / n)) - 2.2}" width="4.4" height="4.4" fill="${o === 1 ? '#111' : '#fff'}" opacity="0.75"/>` : '')).join('') : '';
  $('players').replaceChildren(
    ...[1, 2].map((p) => el('span', { class: `player${!s.over && s.turn === p ? ' turn' : ''}` }, el('i', { style: `background: ${p === 1 ? '#111' : '#f2efe8'}` }), nameOf(p), el('small', {}, `+${s.captures[p]}`))),
  );
  const sc = score(s);
  // The running count only means something once the borders are drawn.
  const late = s.moves.length > s.n * s.n * 0.6;
  $('status').textContent = s.over ? 'Game over.' : thinking ? 'The computer is thinking…' : `${friend() ? `${nameOf(s.turn)} to play` : 'Your turn'}${s.passes ? ' (your rival passed)' : ''}${late ? ` · count: ${sc.margin > 0 ? `Black +${sc.margin}` : `White +${-sc.margin}`}` : ''}`;
  $('pass-btn').disabled = s.over || Boolean(thinking) || (!friend() && s.turn !== game.me);
  $('undo-btn').disabled = !game.history.length || Boolean(host);
  $('subtitle').textContent = `${n}×${n} · ${friend() ? 'two players' : game.opponent} · komi ${KOMI}`;
}

$('board').addEventListener('click', (e) => {
  const p = e.target.closest('.pt');
  if (p) tap(Number(p.dataset.i));
});

function openMenu() {
  openDialog({
    title: 'Go',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Take turns placing stones. Stones with no empty point beside them are captured. Surround more of the board than your rival. Pass when nothing useful is left; two passes end the game. Play it out: capture any dead stones before you pass, because every stone on the board counts.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Opponent'), segmented('opponent', OPPONENTS, settings.get('opponent'), (v) => settings.set('opponent', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Board'), segmented('size', [[7, '7×7'], [9, '9×9']], settings.get('size'), (v) => settings.set('size', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'You play'), segmented('colour', [['black', 'Black (first)'], ['white', 'White']], settings.get('colour'), (v) => settings.set('colour', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start());
}

for (const [id, name] of [['pass-btn', 'flag'], ['undo-btn', 'equal'], ['new-btn', 'infinity'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('pass-btn').addEventListener('click', playerPass);
$('undo-btn').addEventListener('click', undo);
$('new-btn').addEventListener('click', () => start());
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('undo-btn', 'new-btn', 'menu-btn');
  start({ size: host.spec.size, opponent: host.spec.level, colour: 'black' });
  host.ready();
} else {
  start();
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
$('board').game = { tap, get state() { return game.state; } };
