import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { dateKey, dailyNumber, dailySeed, dailyStreak, parseHash, buildHash, shareText, hashSeed } from './core/golf.js';
import { icon, withIcon, medal } from './core/icons.js';
import { mulberry32 } from './core/rng.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { fromFen, legalMoves, play, isMate, inCheck, kingSquare, mateMoves, stubbornReplies, sameMove, san, squareName } from './js/chess.js';
import { LEVELS, generate } from './js/puzzles.js';
import { pieceSvg, PIECE_NAMES } from './js/pieces.js';

// A Long Game fight (core/challenge.js): its spec comes from js/challenge.js.
const host = challengeHost();

const LAUNCH_DAY = '2026-11-30';
const DAILY = ['one', 'two', 'hard'];
const store = makeStore('mate');
const ach = makeAchievements('mate', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, coords: true });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const announce = (text) => ($('announce').textContent = text);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(value);
  if (key === 'coords' && game) build();
});

const sfx = {
  move(capture) {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: capture ? 0.08 : 0.04, freq: capture ? 900 : 1600, q: 1.4, gain: capture ? 0.3 : 0.18 });
  },
  check() {
    const ac = audio();
    if (ac) tone(ac, { freq: 880, duration: 0.12, gain: 0.05, type: 'triangle' });
  },
  wrong: () => sounds.invalid(),
  mate: () => sounds.win(),
};

// ---------- Puzzles ----------

let worker = null;
const jobs = new Map();
let nextId = 1;
function make(seed, level) {
  return new Promise((resolve) => {
    if (worker === null) {
      try {
        worker = new Worker(new URL('./js/worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          jobs.get(data.id)?.(data.result);
          jobs.delete(data.id);
        };
        worker.onerror = () => {
          worker = false;
        };
      } catch {
        worker = false;
      }
    }
    if (!worker) {
      setTimeout(() => resolve(generate(seed, level)), 20);
      return;
    }
    const id = nextId++;
    jobs.set(id, resolve);
    worker.postMessage({ id, seed, level });
  });
}

// set: { mode: 'daily', date } | { mode: 'practice', level, n } | { mode: 'lg', levels, seed }
// game: { set, index, puzzles: [..], pos, step, line, mistakes, hints, done, results: [{ mistakes, hints }] }
let game = null;
let selected = -1;
let hintSq = -1;
let lastMove = null;
let busy = false;
let loadToken = 0;

const seedsOf = (set) => (set.mode === 'daily' ? DAILY.map((_, i) => dailySeed(`mate-${i}`, set.date)) : set.mode === 'practice' ? [hashSeed(`mate:${set.level}:${set.n}`)] : set.levels.map((_, i) => hashSeed(`${set.seed}:${i}`)));
const levelsOf = (set) => (set.mode === 'daily' ? DAILY : set.mode === 'practice' ? [set.level] : set.levels);
const save = () => game && !host && store.set('game', { ...game, pos: null });
const puzzle = () => game.puzzles[game.index];

async function open(set, saved = null) {
  const token = ++loadToken;
  $('status').textContent = 'Setting up the board…';
  $('stage').replaceChildren();
  const seeds = seedsOf(set);
  const levels = levelsOf(set);
  const puzzles = [];
  for (let i = 0; i < seeds.length; i++) puzzles.push(store.get(`puz:${levels[i]}:${seeds[i]}`) || (await make(seeds[i], levels[i])));
  if (token !== loadToken) return;
  if (!host) puzzles.forEach((p, i) => store.set(`puz:${levels[i]}:${seeds[i]}`, p));
  game = saved && saved.puzzles?.length === puzzles.length ? { ...saved, puzzles } : { set, index: 0, puzzles, results: [], mistakes: 0, hints: 0, done: false };
  if (!host) store.set('last', set);
  // A saved set resumes at the first puzzle not yet solved.
  const next = game.results.length && game.results[game.index] ? Math.min(game.index + 1, puzzles.length - 1) : game.index;
  startPuzzle(next);
  host?.ready();
}

function startPuzzle(index) {
  game.index = index;
  game.solvedThis = false;
  game.pos = fromFen(puzzle().fen);
  game.step = 0;
  game.line = [];
  selected = -1;
  hintSq = -1;
  lastMove = null;
  busy = false;
  save();
  build();
  const p = puzzle();
  setStatus(`White to move: mate in ${p.depth}.`);
  announce(`${titleText()}. White to move and mate in ${p.depth}.`);
}

// ---------- Moves ----------

function tap(i) {
  if (!game || busy || game.solvedThis) return;
  const piece = game.pos.board[i];
  if (selected >= 0) {
    const moves = legalMoves(game.pos).filter((m) => m.from === selected && m.to === i);
    if (moves.length) return choose(moves);
  }
  if (piece && piece === piece.toUpperCase()) {
    selected = selected === i ? -1 : i;
    render();
    return;
  }
  selected = -1;
  render();
}

async function choose(moves) {
  let m = moves[0];
  if (moves.length > 1) {
    // A promotion: ask which piece.
    const pick = await openDialog({
      title: 'Promote to',
      body: el('div', { class: 'promo' }, ...['Q', 'R', 'B', 'N'].map((p) => el('button', { 'aria-label': PIECE_NAMES[p.toLowerCase()], html: pieceSvg(p), onclick: (e) => e.target.closest('dialog').closeWith?.(p) }))),
      actions: [],
    });
    if (!pick) return;
    m = moves.find((x) => x.promo === pick) || m;
  }
  attempt(m);
}

function attempt(m) {
  const p = puzzle();
  const left = p.depth - game.step;
  const after = play(game.pos, m);
  const right = left === 1 ? isMate(after) : game.step === 0 ? sameMove(m, p.solution) : mateMoves(game.pos, left, 1).some((k) => sameMove(k, m));
  if (!right) {
    game.mistakes++;
    game.thisMistakes = (game.thisMistakes || 0) + 1;
    selected = -1;
    sfx.wrong();
    const board = document.querySelector('.board');
    board?.classList.remove('shake');
    void board?.offsetWidth;
    board?.classList.add('shake');
    setStatus('Not that one: Black gets away. Try again.');
    save();
    render();
    host?.progress(game.index / game.puzzles.length);
    return;
  }
  movePiece(m);
  if (left === 1) return solved();
  // The computer answers with its most stubborn defence.
  busy = true;
  setStatus('Good. Black answers…');
  setTimeout(
    () => {
      const replies = stubbornReplies(game.pos, left - 1);
      const random = mulberry32(p.seed + game.step);
      movePiece(replies[Math.floor(random() * replies.length)]);
      game.step++;
      busy = false;
      setStatus(`Now mate in ${p.depth - game.step}.`);
      save();
      render();
    },
    reduced.matches ? 150 : 650,
  );
}

function movePiece(m) {
  const capture = Boolean(game.pos.board[m.to]);
  game.line.push(san(game.pos, m));
  game.pos = play(game.pos, m);
  lastMove = m;
  selected = -1;
  hintSq = -1;
  sfx.move(capture);
  if (inCheck(game.pos)) setTimeout(sfx.check, 120);
  render(m.to);
}

function solved() {
  game.solvedThis = true;
  const res = { mistakes: game.thisMistakes || 0, hints: game.thisHints || 0 };
  game.results[game.index] = res;
  game.thisMistakes = 0;
  game.thisHints = 0;
  sfx.mate();
  setStatus('Checkmate!', true);
  announce('Checkmate!');
  const p = puzzle();
  ach.unlock('first');
  ach.add('solved-50');
  if (p.depth === 1) ach.add('one-10');
  if (p.depth === 2) ach.unlock('two');
  if (p.level === 'hard') ach.unlock('hard');
  if (game.line.at(-1)?.includes('=')) ach.unlock('promote');
  if (lastMove && game.pos.board[lastMove.to]?.toLowerCase() === 'n') ach.unlock('knight');
  const last = game.index === game.puzzles.length - 1;
  if (host) {
    host.progress((game.index + 1) / game.puzzles.length);
    if (last) {
      game.done = true;
      host.finish({ won: true, hints: game.hints + game.mistakes });
    } else setTimeout(() => nextPuzzle(), 900);
    return;
  }
  const stats = store.get('stats', { solved: 0, clean: 0 });
  stats.solved++;
  if (!res.mistakes && !res.hints) stats.clean++;
  store.set('stats', stats);
  if (last) {
    game.done = true;
    save();
    render();
    setTimeout(finishSet, reduced.matches ? 200 : 900);
  } else {
    save();
    render();
  }
}

function nextPuzzle() {
  if (!game) return;
  if (game.set.mode === 'practice' && (game.done || game.solvedThis)) return open({ ...game.set, n: nextNumber(game.set.level) });
  if (game.index < game.puzzles.length - 1 && game.solvedThis) {
    game.solvedThis = false;
    startPuzzle(game.index + 1);
  }
}

function hint() {
  if (!game || busy || game.solvedThis || host?.silence) return;
  const p = puzzle();
  const key = game.step === 0 ? p.solution : mateMoves(game.pos, p.depth - game.step, 1)[0];
  if (!key) return;
  hintSq = key.from;
  selected = -1;
  game.hints++;
  game.thisHints = (game.thisHints || 0) + 1;
  setStatus(`Look at the ${PIECE_NAMES[game.pos.board[key.from].toLowerCase()]} on ${squareName(key.from)}.`);
  save();
  render();
}

// ---------- Results ----------

function finishSet() {
  const set = game.set;
  const clean = game.results.every((r) => !r.mistakes && !r.hints);
  if (set.mode === 'daily') {
    const log = store.get('daily', {});
    if (!log[set.date]) store.set('daily', { ...log, [set.date]: game.results });
    ach.unlock('daily');
    if (clean) ach.unlock('daily-clean');
    const streak = dailyStreak(store.get('daily', {}), dateKey());
    ach.at('streak-7', streak);
  }
  const marks = game.results.map((r) => (!r.mistakes && !r.hints ? '✅' : r.hints ? '💡' : '🟨')).join('');
  const title = set.mode === 'daily' ? `Daily #${dailyNumber(set.date, LAUNCH_DAY)}` : `${LEVELS[set.level].name} #${set.n}`;
  const text = `Checkmate · ${title}\n${marks}${game.mistakes ? ` · ${game.mistakes} miss${game.mistakes > 1 ? 'es' : ''}` : ''}`;
  const url = location.origin + location.pathname + buildHash(set.mode === 'daily' ? { d: set.date } : { l: set.level, n: set.n });
  openDialog({
    title: clean ? 'Clean sweep!' : 'Solved!',
    className: 'results',
    body: el(
      'div',
      {},
      el('div', { class: 'stamp show' }, medal(clean ? 'diamond' : 'check')),
      el('p', { class: 'result-note' }, marks),
      el('p', { class: 'result-note' }, game.line.join(' ')),
      set.mode === 'daily' && el('p', { class: 'result-note' }, icon('flame', { size: 18 }), `${dailyStreak(store.get('daily', {}), dateKey())}-day streak`),
      el('button', { class: 'btn share-btn', onclick: async () => (await shareText(text, url)) === 'copied' && toast('Result copied — paste it anywhere') }, icon('share'), 'Share result'),
    ),
    actions: [
      { label: 'See the board', value: null },
      { label: set.mode === 'daily' ? 'Practice' : 'Next puzzle', value: 'next', primary: true },
    ],
  }).then((v) => {
    if (v !== 'next') return;
    const level = set.mode === 'practice' ? set.level : 'two';
    open({ mode: 'practice', level, n: nextNumber(level) });
  });
}

function nextNumber(level) {
  const n = store.get(`next-${level}`, 1);
  store.set(`next-${level}`, n + 1);
  return n;
}

// ---------- Screen ----------

const titleText = () => {
  const set = game?.set;
  if (!set) return 'Checkmate';
  if (set.mode === 'lg') return 'Checkmate';
  if (set.mode === 'daily') return `Daily #${dailyNumber(set.date, LAUNCH_DAY)}`;
  return `${LEVELS[set.level].name} #${set.n}`;
};

function setStatus(text, good = false) {
  $('status').textContent = text;
  $('status').classList.toggle('good', good);
}

function build() {
  const board = el('div', { class: 'board', role: 'grid', 'aria-label': 'Chess board' });
  for (let i = 0; i < 64; i++) {
    const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
    board.append(el('button', { class: `sq ${dark ? 'dark' : ''}`, dataset: { i }, onclick: () => tap(i) }));
  }
  const coords = settings.get('coords');
  const wrap = el(
    'div',
    { class: 'board-wrap' },
    coords ? el('div', { class: 'ranks' }, ...[8, 7, 6, 5, 4, 3, 2, 1].map((n) => el('span', {}, n))) : el('div'),
    board,
    coords && el('div', { class: 'files' }, ...'abcdefgh'.split('').map((f) => el('span', {}, f))),
  );
  const dots = game.puzzles.length > 1 ? el('div', { class: 'dots', id: 'dots' }) : null;
  $('stage').replaceChildren(el('div', { class: 'board-area' }, dots, wrap, el('p', { class: 'line-played', id: 'line' })));
  render();
}

function render(moved = -1) {
  if (!game?.pos) return;
  const pos = game.pos;
  const targets = selected >= 0 ? legalMoves(pos).filter((m) => m.from === selected) : [];
  const targetSet = new Set(targets.map((m) => m.to));
  const checked = inCheck(pos) ? kingSquare(pos.board, pos.turn) : -1;
  for (const sq of document.querySelectorAll('.sq')) {
    const i = Number(sq.dataset.i);
    const p = pos.board[i];
    const html = p ? pieceSvg(p) : '';
    if (sq.dataset.p !== p) {
      sq.innerHTML = html;
      sq.dataset.p = p;
    }
    sq.classList.toggle('sel', i === selected);
    sq.classList.toggle('target', targetSet.has(i));
    sq.classList.toggle('capture', targetSet.has(i) && Boolean(p));
    sq.classList.toggle('last', Boolean(lastMove) && (i === lastMove.from || i === lastMove.to));
    sq.classList.toggle('check', i === checked);
    sq.classList.toggle('hint', i === hintSq);
    sq.classList.toggle('moved', i === moved && !reduced.matches);
    sq.setAttribute('aria-label', `${squareName(i)}${p ? `, ${p === p.toUpperCase() ? 'white' : 'black'} ${PIECE_NAMES[p.toLowerCase()]}` : ''}${targetSet.has(i) ? ', can move here' : ''}`);
  }
  $('line').textContent = game.line.length ? game.line.join(' ') : ' ';
  const dots = $('dots');
  if (dots) dots.replaceChildren(...game.puzzles.map((_, k) => el('i', { class: `${game.results[k] ? 'done' : ''} ${k === game.index ? 'now' : ''}` })));
  $('title').textContent = titleText();
  const p = puzzle();
  $('subtitle').textContent = `${LEVELS[p.level]?.name || `Mate in ${p.depth}`}${game.puzzles.length > 1 ? ` · ${game.index + 1} of ${game.puzzles.length}` : ''}`;
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Misses'), el('b', {}, game.mistakes)));
  $('hint-btn').disabled = busy || Boolean(game.solvedThis);
  $('next-btn').disabled = !game.solvedThis;
}

// ---------- Menus ----------

function menuCard(piece, title, sub, onClick) {
  return el('button', { class: 'menu-card', onclick: onClick }, el('span', { class: 'menu-icon', html: pieceSvg(piece) }), el('span', {}, el('b', {}, title), el('small', {}, sub)));
}

function openMenu() {
  const key = dateKey();
  const done = store.get('daily', {})[key];
  let dialog;
  const go = (set) => () => {
    dialog?.closeWith?.(null);
    open(set);
  };
  const body = el(
    'div',
    {},
    el(
      'div',
      { class: 'menu-list' },
      menuCard('K', `Daily #${dailyNumber(key, LAUNCH_DAY)}`, done ? `Done: ${done.map((r) => (!r.mistakes && !r.hints ? '✅' : r.hints ? '💡' : '🟨')).join('')}` : 'Three puzzles, the same for everyone', go({ mode: 'daily', date: key })),
      menuCard('Q', LEVELS.one.name, 'One move. Find it.', go({ mode: 'practice', level: 'one', n: store.get('next-one', 1) })),
      menuCard('R', LEVELS.two.name, 'A quiet move, then the mate', go({ mode: 'practice', level: 'two', n: store.get('next-two', 1) })),
      menuCard('N', LEVELS.hard.name, 'More pieces, more to see', go({ mode: 'practice', level: 'hard', n: store.get('next-hard', 1) })),
    ),
    el('div', { class: 'menu-row' }, el('button', { class: 'btn', onclick: () => (dialog?.closeWith?.(null), openSettings()) }, withIcon('settings', 'Settings')), el('button', { class: 'btn', onclick: () => (dialog?.closeWith?.(null), openHelp()) }, withIcon('help', 'How to play'))),
  );
  openDialog({ title: 'Checkmate', body });
  dialog = document.querySelector('dialog.dialog:last-of-type');
}

function openSettings() {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Board coordinates', settings.get('coords'), (v) => settings.set('coords', v)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
  });
}

function openHelp() {
  openDialog({
    title: 'How to play',
    body: el(
      'div',
      { class: 'help' },
      el('p', {}, 'White to move. Find the checkmate in the number of moves shown. Tap a piece, then tap where it goes.'),
      el('p', {}, 'In a mate in 2, your first move is usually quiet: it doesn’t have to be check. Black answers with its best defence, then you finish it.'),
      el('p', {}, el('b', {}, 'Every puzzle has exactly one first move that works. '), 'Each one is made on your device and checked by a solver, so there are endless puzzles and none of them has a second answer.'),
      el('p', { class: 'muted' }, 'Free forever. No ads, no tracking, works offline.'),
    ),
  });
}

$('menu-btn').addEventListener('click', openMenu);
$('mode-btn').addEventListener('click', openMenu);
$('hint-btn').addEventListener('click', hint);
$('next-btn').addEventListener('click', nextPuzzle);
$('hint-btn').prepend(icon('bulb', { size: 22 }));
$('next-btn').prepend(icon('infinity', { size: 22 }));
$('menu-btn').prepend(icon('levels', { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

function fromLink() {
  const h = parseHash(location.hash);
  if (!h.d && !h.l) return null;
  history.replaceState(null, '', location.pathname + location.search);
  if (h.d && /^\d{4}-\d{2}-\d{2}$/.test(h.d)) return { mode: 'daily', date: h.d > dateKey() ? dateKey() : h.d };
  if (LEVELS[h.l] && Number(h.n) >= 1) return { mode: 'practice', level: h.l, n: Math.floor(Number(h.n)) };
  return null;
}

if (host) {
  host.hide('menu-btn', 'next-btn');
  host.lock('mode-btn');
  open({ mode: 'lg', levels: host.spec.puzzles, seed: host.spec.seed });
} else {
  const link = fromLink();
  const saved = store.get('game');
  if (link) open(link);
  else if (saved?.set && !saved.done) open(saved.set, saved);
  else open({ mode: 'daily', date: dateKey() });
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openHelp();
  }
}
addEventListener('hashchange', () => {
  const next = fromLink();
  if (next) open(next);
});
