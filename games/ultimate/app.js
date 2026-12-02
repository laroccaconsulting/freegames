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
import { newGame, play, legal, choose } from './js/ultimate.js';

const store = makeStore('ultimate');
const settings = makeSettings(store, { theme: null, sound: true, opponent: 'medium', first: 'you' });
const ach = makeAchievements('ultimate', ACHIEVEMENTS);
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

// In a Long Game fight: the spec picks the computer and who starts.
const host = challengeHost();
const $ = (id) => document.getElementById(id);
const OPPONENTS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['friend', 'Friend']];
const MARK = {
  1: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="x" d="M6 6l12 12M18 6L6 18"/></svg>',
  2: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="o" cx="12" cy="12" r="7"/></svg>',
};

const sfx = {
  place(p) {
    const ac = audio();
    if (ac) tone(ac, { freq: p === 1 ? 520 : 390, duration: 0.07, gain: 0.07, type: 'triangle' });
  },
  board() {
    const ac = audio();
    if (ac) [523.25, 659.25].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.07, when: i * 0.08 }));
  },
  win: () => sounds.win(),
};

// ---------- Game ----------

let game = null; // { opponent, state, history, hint }
let thinking = null;
const friend = () => game.opponent === 'friend';
const nameOf = (p) => (friend() ? (p === 1 ? 'Crosses' : 'Noughts') : p === 1 ? 'You' : 'Computer');

function start(opts = {}) {
  clearTimeout(thinking);
  thinking = null;
  const first = (opts.first ?? settings.get('first')) === 'computer' ? 2 : 1;
  game = { opponent: opts.opponent ?? settings.get('opponent'), state: newGame(first), history: [] };
  build();
  next();
}

function move(i) {
  const s = game.state;
  const after = play(s, i);
  if (!after) return;
  game.history.push(s);
  game.state = after;
  sfx.place(s.turn);
  if (after.boards[Math.floor(i / 9)] && !s.boards[Math.floor(i / 9)]) setTimeout(sfx.board, 90);
  navigator.vibrate?.(6);
  if (after.winner) {
    render();
    return finish();
  }
  next();
}

function next() {
  render();
  const s = game.state;
  if (s.winner || friend() || s.turn !== 2) return;
  thinking = setTimeout(() => {
    thinking = null;
    move(choose(game.state, game.opponent));
  }, 350);
  render();
}

function tap(i) {
  const s = game.state;
  if (thinking || s.winner) return;
  if (!friend() && s.turn !== 1) return;
  if (!legal(s).includes(i)) return;
  move(i);
}

function undo() {
  if (host || !game.history.length) return;
  clearTimeout(thinking);
  thinking = null;
  let s = game.history.pop();
  if (!friend()) while (game.history.length && s.turn !== 1) s = game.history.pop();
  game.state = s;
  next();
}

function finish() {
  const s = game.state;
  const w = s.winner;
  const boards = s.boards.filter((v) => v === 1).length;
  if (host) {
    if (w === 1) sfx.win();
    host.finish({ won: w === 1, boards, p: w === 3 ? 0.5 : Math.min(0.8, boards / 5) });
    return;
  }
  if (!friend() && w === 1) {
    ach.unlock('first-win');
    if (game.opponent === 'medium') ach.unlock('beat-medium');
    if (game.opponent === 'hard') ach.unlock('beat-hard');
    if (s.boards.filter((v) => v === 2).length === 0) ach.unlock('clean');
    ach.add('wins-10');
  }
  if (friend()) ach.unlock('friend');
  if (w === 1 || friend()) sfx.win();
  setTimeout(() => {
    openDialog({
      title: w === 3 ? 'A draw' : friend() ? `${nameOf(w)} win!` : w === 1 ? 'You win!' : 'The computer wins',
      body: el('p', { class: 'muted' }, `Boards won: ${boards} to ${s.boards.filter((v) => v === 2).length}.`),
      actions: [{ label: 'See the board', value: null }, { label: 'Play again', value: 'again', primary: true }],
    }).then((v) => v === 'again' && start());
  }, 600);
}

// ---------- Drawing ----------

function build() {
  const big = $('big');
  big.replaceChildren(
    ...Array.from({ length: 9 }, (_, b) =>
      el('div', { class: 'small', dataset: { b } }, ...Array.from({ length: 9 }, (_, c) => el('button', { class: 'sq', dataset: { i: b * 9 + c }, onclick: () => tap(b * 9 + c), 'aria-label': `Board ${b + 1}, square ${c + 1}` })), el('div', { class: 'won' })),
    ),
  );
  size();
}
function size() {
  const sz = Math.floor(Math.min(innerWidth - 24, innerHeight - 230, 560));
  $('big').style.setProperty('--size', `${sz}px`);
}
addEventListener('resize', size);

function render() {
  const s = game.state;
  const moves = new Set(!s.winner && (friend() || s.turn === 1) && !thinking ? legal(s) : []);
  const last = s.moves[s.moves.length - 1];
  document.querySelectorAll('.small').forEach((box) => {
    const b = Number(box.dataset.b);
    const active = !s.winner && !s.boards[b] && (s.next === -1 || s.next === b);
    box.classList.toggle('active', active);
    box.classList.toggle('decided', Boolean(s.boards[b]));
    box.querySelector('.won').innerHTML = s.boards[b] === 1 || s.boards[b] === 2 ? MARK[s.boards[b]] : '';
  });
  document.querySelectorAll('.sq').forEach((q) => {
    const i = Number(q.dataset.i);
    const v = s.cells[i];
    q.innerHTML = v ? MARK[v] : '';
    q.disabled = !moves.has(i);
    q.classList.toggle('last', i === last);
  });
  $('players').replaceChildren(...[1, 2].map((p) => el('span', { class: `player${!s.winner && s.turn === p ? ' turn' : ''}`, html: `${MARK[p]}${nameOf(p)}` })));
  $('status').textContent = s.winner
    ? s.winner === 3
      ? 'A draw.'
      : `${nameOf(s.winner)} ${s.winner === 1 && !friend() ? 'win' : 'wins'}!`
    : thinking
      ? 'The computer is thinking…'
      : `${friend() ? `${nameOf(s.turn)} to play` : 'Your turn'}${s.next >= 0 && !s.boards[s.next] ? ': the highlighted board' : ': any open board'}.`;
  $('undo-btn').disabled = !game.history.length || Boolean(host);
  $('subtitle').textContent = friend() ? 'Two players' : `vs ${game.opponent} computer`;
}

function openMenu() {
  openDialog({
    title: 'Ultimate Noughts',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Nine noughts-and-crosses boards in one. Where you play inside a small board sends your rival to the small board in that position. Win small boards with three in a row; win the game with three small boards in a row. Sent to a finished board? Play anywhere.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Opponent'), segmented('opponent', OPPONENTS, settings.get('opponent'), (v) => settings.set('opponent', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'First move'), segmented('first', [['you', 'You'], ['computer', 'Computer']], settings.get('first'), (v) => settings.set('first', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => v === 'new' && start());
}

for (const [id, name] of [['new-btn', 'flag'], ['undo-btn', 'equal'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', () => start());
$('undo-btn').addEventListener('click', undo);
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (host) {
  host.hide('new-btn', 'undo-btn', 'menu-btn');
  start({ opponent: host.spec.level, first: host.spec.first });
  host.ready();
} else {
  start();
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
$('big').game = { tap, get state() { return game.state; } };
