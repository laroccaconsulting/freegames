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
import ACHIEVEMENTS from './achievements.js';
import { SIZES, newGame, play, choose, winningPath, distance } from './js/hex.js';

const store = makeStore('hex');
const settings = makeSettings(store, { theme: null, sound: true, opponent: 'medium', size: 9, first: 'you' });
const ach = makeAchievements('hex', ACHIEVEMENTS);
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

// In a Long Game fight: the spec picks the board, the computer and who starts.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const OPPONENTS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['friend', 'Friend']];
const friend = () => game.opponent === 'friend';
const nameOf = (p) => (friend() ? (p === 1 ? 'Red' : 'Blue') : p === 1 ? 'You' : 'Computer');

const sfx = {
  place(p) {
    const ac = audio();
    if (ac) tone(ac, { freq: p === 1 ? 440 : 330, duration: 0.09, gain: 0.08, type: 'triangle' });
  },
  win: () => sounds.win(),
  lose() {
    const ac = audio();
    if (ac) [392, 311.13, 261.63].forEach((f, i) => tone(ac, { freq: f, duration: 0.2, gain: 0.05, when: i * 0.12, type: 'triangle' }));
  },
};

// ---------- Game ----------

// game: { opponent, state, history: [state], hint: i | null }
let game = null;
let thinking = null;

function start(opts = {}) {
  clearTimeout(thinking);
  const n = opts.size ?? settings.get('size');
  const firstPref = opts.first ?? settings.get('first');
  const first = firstPref === 'computer' ? 2 : firstPref === 'alternate' ? store.get('nextFirst', 1) : 1;
  if (firstPref === 'alternate') store.set('nextFirst', 3 - first);
  game = { opponent: opts.opponent ?? settings.get('opponent'), state: newGame(n, first), history: [], hint: null };
  save();
  build();
  next();
}
const save = () => store.set('game', game);

function move(i) {
  const s = game.state;
  const after = play(s, i);
  if (!after) return;
  game.history = [...game.history, s];
  game.state = after;
  game.hint = null;
  save();
  sfx.place(s.turn);
  navigator.vibrate?.(8);
  draw(i);
  if (after.winner) return finish();
  next();
}

function next() {
  draw();
  const s = game.state;
  if (s.winner || friend() || s.turn !== 2) return;
  thinking = setTimeout(() => {
    thinking = null;
    move(choose(game.state, game.opponent));
  }, 380);
}

function tap(i) {
  const s = game.state;
  if (s.winner || thinking || s.cells[i]) return;
  if (!friend() && s.turn !== 1) return;
  move(i);
}

function undo() {
  if (!game.history.length || host) return;
  clearTimeout(thinking);
  thinking = null;
  const h = game.history.slice();
  let s = h.pop();
  // Against the computer, go back to your own last turn.
  if (!friend()) while (h.length && s.turn !== 1) s = h.pop();
  if (!friend() && s.turn !== 1) return;
  game.history = h;
  game.state = s;
  game.hint = null;
  save();
  draw();
  next();
}

function hint() {
  const s = game.state;
  if (s.winner || thinking || host?.silence) return;
  game.hint = choose(s, 'hard');
  game.hints = (game.hints || 0) + 1;
  draw();
}

function finish() {
  const s = game.state;
  const w = s.winner;
  const mine = s.cells.filter((v) => v === 1).length;
  if (host) {
    if (w === 1) sfx.win();
    else sfx.lose();
    host.finish({ won: w === 1, stones: mine, hints: game.hints || 0, p: w === 1 ? 1 : Math.max(0, 0.8 - distance(s.cells, s.n, 1) / s.n) });
    return;
  }
  if (!friend() && w === 1) {
    ach.unlock('first-win');
    if (game.opponent === 'medium') ach.unlock('beat-medium');
    if (game.opponent === 'hard') ach.unlock('beat-hard');
    if (game.opponent === 'hard' && s.n === 11) ach.unlock('hard-11');
    if (mine <= s.n + 2) ach.unlock('quick');
    ach.add('wins-10');
  }
  if (friend()) ach.unlock('friend');
  if (w === 1 || friend()) sfx.win();
  else sfx.lose();
  if (!friend()) {
    const rec = store.get('record', {});
    const r = (rec[game.opponent] ||= { won: 0, lost: 0 });
    r[w === 1 ? 'won' : 'lost']++;
    store.set('record', rec);
  }
  setTimeout(() => {
    openDialog({
      title: friend() ? `${nameOf(w)} wins!` : w === 1 ? 'You win!' : 'The computer wins',
      body: el('p', { class: 'muted' }, w === 1 || friend() ? `Joined in ${mine} stones.` : 'It joined its sides first. Try blocking its shortest way across sooner.'),
      actions: [{ label: 'See the board', value: null }, { label: 'Play again', value: 'again', primary: true }],
    }).then((v) => v === 'again' && start());
  }, 700);
}

// ---------- Drawing ----------

const SVG = 'http://www.w3.org/2000/svg';
const R = 10; // hexagon radius (in SVG units)
const HW = Math.sqrt(3) * R; // hexagon width
let centres = [];

function hexPath(x, y, r) {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 30);
    d += `${k ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

function build() {
  const { n } = game.state;
  const svg = $('board');
  centres = Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n);
    const c = i % n;
    return [HW * (c + r / 2) + HW, R * 1.5 * r + R * 2];
  });
  const w = HW * (n + (n - 1) / 2) + HW * 1.2;
  const h = R * 1.5 * (n - 1) + R * 4;
  svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
  // Red edges top and bottom, blue edges left and right.
  const P = (i) => centres[i];
  const line = (a, b, cls, off) => `<path class="edge ${cls}" d="M${(P(a)[0] + off[0]).toFixed(1)} ${(P(a)[1] + off[1]).toFixed(1)}L${(P(b)[0] + off[0]).toFixed(1)} ${(P(b)[1] + off[1]).toFixed(1)}"/>`;
  const edges =
    line(0, n - 1, 'p1', [0, -R * 1.25]) +
    line(n * (n - 1), n * n - 1, 'p1', [0, R * 1.25]) +
    line(0, n * (n - 1), 'p2', [-HW * 0.62, 0]) +
    line(n - 1, n * n - 1, 'p2', [HW * 0.62, 0]);
  const defs = `<defs><radialGradient id="g-red" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="var(--red-2)"/><stop offset="1" stop-color="var(--red)"/></radialGradient><radialGradient id="g-blue" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="var(--blue-2)"/><stop offset="1" stop-color="var(--blue)"/></radialGradient></defs>`;
  const cells = centres.map(([x, y], i) => `<path class="cell" data-i="${i}" d="${hexPath(x, y, R - 0.4)}" role="gridcell" aria-label="row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}"/>`).join('');
  svg.innerHTML = `${defs}${edges}<g id="cells">${cells}</g><g id="stones"></g><g id="marks"></g>`;
  $('subtitle').textContent = host ? `${n}×${n} · vs ${game.opponent} computer` : `${n}×${n} · ${friend() ? 'two players' : `vs ${game.opponent} computer`}`;
}

function draw(fresh = -1) {
  const s = game.state;
  const stones = s.cells.map((v, i) => (v ? `<circle class="stone p${v}${i === fresh ? ' new' : ''}" cx="${centres[i][0].toFixed(1)}" cy="${centres[i][1].toFixed(1)}" r="${(R * 0.68).toFixed(1)}"/>` : '')).join('');
  $('stones').innerHTML = stones;
  let marks = '';
  const lastMove = s.moves[s.moves.length - 1];
  if (lastMove != null && !s.winner) marks += `<circle class="last" cx="${centres[lastMove][0].toFixed(1)}" cy="${centres[lastMove][1].toFixed(1)}" r="${(R * 0.3).toFixed(1)}"/>`;
  if (s.winner) {
    const path = winningPath(s, s.winner) || [];
    marks += path.map((i) => `<path class="win" d="${hexPath(centres[i][0], centres[i][1], R - 1.6)}"/>`).join('');
  }
  if (game.hint != null) marks += `<path class="hint" d="${hexPath(centres[game.hint][0], centres[game.hint][1], R - 1.6)}"/>`;
  $('marks').innerHTML = marks;
  const turn = s.winner ? 0 : s.turn;
  $('players').replaceChildren(
    ...[1, 2].map((p) => el('span', { class: `player${turn === p ? ' turn' : ''}` }, el('i', { style: `background: var(${p === 1 ? '--red' : '--blue'})` }), nameOf(p))),
  );
  $('status').textContent = s.winner
    ? `${nameOf(s.winner)} ${s.winner === 1 && !friend() ? 'win' : 'wins'}!`
    : thinking || (!friend() && s.turn === 2)
      ? 'The computer is thinking…'
      : friend()
        ? `${nameOf(s.turn)} to play: join ${s.turn === 1 ? 'top and bottom' : 'left and right'}.`
        : 'Your turn. Join the red edges, top and bottom.';
  $('undo-btn').disabled = !game.history.length || Boolean(host);
  $('hint-btn').disabled = Boolean(s.winner) || Boolean(host?.silence);
}

$('board').addEventListener('click', (e) => {
  const cell = e.target.closest('.cell');
  if (cell) tap(Number(cell.dataset.i));
});

// ---------- Menus ----------

function openMenu() {
  const rec = store.get('record', {});
  openDialog({
    title: 'Hex',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Take turns placing stones. You (red) join the top edge to the bottom; the computer (blue) joins left to right. Stones can’t be moved or taken, and someone always wins.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Opponent'), segmented('opponent', OPPONENTS, settings.get('opponent'), (v) => settings.set('opponent', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Board'), segmented('size', SIZES.map((n) => [n, `${n}×${n}`]), settings.get('size'), (v) => settings.set('size', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'First move'), segmented('first', [['you', 'You'], ['computer', 'Computer'], ['alternate', 'Take turns']], settings.get('first'), (v) => settings.set('first', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      el('p', { class: 'muted small' }, ['easy', 'medium', 'hard'].map((l) => `${l[0].toUpperCase() + l.slice(1)} ${rec[l]?.won || 0}–${rec[l]?.lost || 0}`).join(' · ')),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start());
}

for (const [id, name] of [['new-btn', 'flag'], ['undo-btn', 'equal'], ['hint-btn', 'bulb'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', () => start());
$('undo-btn').addEventListener('click', undo);
$('hint-btn').addEventListener('click', hint);
$('menu-btn').addEventListener('click', openMenu);
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
  if (e.key === 'z') undo();
});

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

const saved = store.get('game');
if (host) {
  host.hide('new-btn', 'undo-btn', 'menu-btn');
  start({ size: host.spec.size, opponent: host.spec.level, first: host.spec.first });
  host.ready();
} else if (saved?.state?.cells && !saved.state.winner) {
  game = saved;
  build();
  next();
} else start();
if (!host && !store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
