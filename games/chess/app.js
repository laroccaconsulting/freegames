import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { randomSeed } from './core/rng.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { START, fromFen, play, legalMoves, inCheck, kingSquare, status, keyOf, san, sameMove, squareName, colorOf, VALUE, material } from './js/chess.js';
import { think, LEVELS } from './js/ai.js';
import { pieceSvg, PIECE_NAMES } from './js/pieces.js';

// A Long Game fight (core/challenge.js): win from a set position as White.
const host = challengeHost();

const store = makeStore('chess');
const ach = makeAchievements('chess', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, coords: true, targets: true, autoFlip: true });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(value);
  if (key === 'coords' || key === 'targets') render();
});

const sfx = {
  move() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 1400, gain: 0.12 });
  },
  capture() {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.08, freq: 900, gain: 0.2 });
    tone(ac, { freq: 220, duration: 0.06, gain: 0.04, type: 'triangle' });
  },
  check() {
    const ac = audio();
    if (ac) tone(ac, { freq: 880, duration: 0.12, gain: 0.04, type: 'triangle' });
  },
  castle() {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.05, freq: 1400, gain: 0.12 });
    noiseBurst(ac, { duration: 0.05, freq: 1200, gain: 0.12, when: 0.09 });
  },
  win: () => sounds.win(),
  lose() {
    const ac = audio();
    if (ac) [392, 330, 262].forEach((f, i) => tone(ac, { freq: f, duration: 0.25, gain: 0.05, when: i * 0.18, type: 'triangle' }));
  },
  draw() {
    const ac = audio();
    if (ac) [440, 440].forEach((f, i) => tone(ac, { freq: f, duration: 0.18, gain: 0.04, when: i * 0.2, type: 'sine' }));
  },
};

// ---------- The computer (in a worker when possible) ----------

let worker = null;
let asked = 0;
const waiting = new Map();
function ask(pos, opts) {
  const id = ++asked;
  return new Promise((resolve) => {
    if (worker === null) {
      try {
        worker = new Worker(new URL('./js/worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          waiting.get(data.id)?.(data.result);
          waiting.delete(data.id);
        };
        worker.onerror = () => {
          worker = false;
          for (const [, done] of waiting) done(null);
          waiting.clear();
        };
      } catch {
        worker = false;
      }
    }
    if (!worker) {
      setTimeout(() => resolve(think(pos, opts)), 30);
      return;
    }
    waiting.set(id, (r) => resolve(r ?? think(pos, opts)));
    worker.postMessage({ id, pos, opts });
  });
}

// ---------- Game state ----------

// game: { start, moves: [{from,to,promo}], level, you, undos, hints, flipped, done }
let game = null;
let positions = [];
let keys = [];
let sans = [];
let played = []; // the full moves (with castle and ep flags)
let selected = -1;
let hintMove = null;
let thinking = 0; // the id of the computer's pending move, or 0
let result = null;
let lastMoved = -1;

const pos = () => positions[positions.length - 1];
const levelOf = (n) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, n - 1))];
const yourTurn = () => !result && !thinking && pos().turn === game.you;

function load(g) {
  game = g;
  positions = [fromFen(g.start)];
  keys = [keyOf(positions[0])];
  sans = [];
  played = [];
  for (const m of g.moves) {
    const full = legalMoves(pos()).find((o) => sameMove(o, m));
    if (!full) break;
    apply(full);
  }
  game.moves = played.map(({ from, to, promo }) => ({ from, to, ...(promo ? { promo } : {}) }));
  result = status(pos(), keys);
  selected = -1;
  hintMove = null;
  lastMoved = -1;
}

function apply(m) {
  sans.push(san(pos(), m));
  positions.push(play(pos(), m));
  keys.push(keyOf(pos()));
  played.push(m);
}

function save() {
  if (!host) store.set('game', game);
}

function newGame({ you = 'w', level = 3, start = START } = {}) {
  if (you === 'random') you = Math.random() < 0.5 ? 'w' : 'b';
  thinking = 0;
  load({ start, moves: [], level, you, undos: 0, hints: 0, flipped: you === 'b', done: false });
  save();
  render();
  next();
}

// Whose turn: the computer's means asking it.
function next() {
  render();
  if (result) return finish();
  if (pos().turn !== game.you) computerMove();
}

async function computerMove() {
  const id = ++asked + 1000000;
  thinking = id;
  render();
  const t0 = performance.now();
  const r = await ask(pos(), { level: game.level, seed: randomSeed(), history: keys });
  // A take-back or a new game while it thought: drop the answer.
  if (thinking !== id) return;
  const wait = Math.max(0, 350 - (performance.now() - t0));
  setTimeout(() => {
    if (thinking !== id) return;
    thinking = 0;
    if (!r?.move) return render();
    const full = legalMoves(pos()).find((o) => sameMove(o, r.move));
    if (full) move(full);
  }, wait);
}

function move(m) {
  const before = pos();
  const capture = Boolean(before.board[m.to]) || m.ep;
  apply(m);
  game.moves.push({ from: m.from, to: m.to, ...(m.promo ? { promo: m.promo } : {}) });
  selected = -1;
  hintMove = null;
  lastMoved = m.to;
  if (inCheck(pos())) sfx.check();
  else if (m.castle) sfx.castle();
  else if (capture) sfx.capture();
  else sfx.move();
  if (colorOf(before.board[m.from]) === game.you && !host) {
    if (m.ep) ach.unlock('en-passant');
    if (m.promo && m.promo.toLowerCase() === 'q') ach.unlock('promote');
  }
  result = status(pos(), keys);
  announce(`${colorOf(before.board[m.from]) === game.you ? 'You' : 'Computer'}: ${sans[sans.length - 1]}`);
  save();
  next();
}

function finish(quiet = false) {
  if (game.done) return render();
  game.done = true;
  save();
  const youWin = (result.result === '1-0' && game.you === 'w') || (result.result === '0-1' && game.you === 'b');
  const draw = result.result === '1/2';
  if (youWin) sfx.win();
  else if (draw) sfx.draw();
  else sfx.lose();
  if (host) {
    host.finish({ won: youWin, moves: Math.ceil(sans.length / 2) });
    return render();
  }
  const rec = store.get('record', {});
  const r = (rec[game.level] ||= { w: 0, d: 0, l: 0 });
  r[youWin ? 'w' : draw ? 'd' : 'l']++;
  store.set('record', rec);
  ach.add('games-25');
  if (youWin) {
    ach.unlock('first-win');
    const beat = { 3: 'beat-3', 4: 'beat-4', 5: 'beat-5', 6: 'beat-6' }[game.level];
    if (beat) ach.unlock(beat);
    if (game.you === 'b') ach.unlock('win-black');
    if (game.level >= 3 && !game.undos && !game.hints) ach.unlock('clean');
    if (Math.ceil(sans.length / 2) <= 25 && result.reason === 'checkmate') ach.unlock('quick');
  }
  render();
  if (quiet) return;
  const title = youWin ? 'You win!' : draw ? 'A draw' : 'The computer wins';
  const why = {
    checkmate: 'by checkmate',
    stalemate: 'by stalemate: no legal move, but not in check',
    material: 'neither side has enough left to mate',
    fifty: 'fifty moves with no capture or pawn move',
    repetition: 'the same position three times',
    resign: 'you resigned',
  }[result.reason];
  setTimeout(() => {
    openDialog({
      title,
      body: el('div', {}, el('p', {}, `${why[0].toUpperCase()}${why.slice(1)}, after ${Math.ceil(sans.length / 2)} moves against ${levelOf(game.level).name}.`), el('p', { class: 'muted record' }, recordLine(game.level))),
      actions: [{ label: 'See the board', value: null }, { label: 'New game', value: 'new', primary: true }],
    }).then((v) => v && openNew());
  }, 700);
}

const recordLine = (level) => {
  const r = store.get('record', {})[level] || { w: 0, d: 0, l: 0 };
  return `Against ${levelOf(level).name}: ${r.w} won, ${r.d} drawn, ${r.l} lost.`;
};

// ---------- Input ----------

const targetsFrom = (i) => legalMoves(pos()).filter((m) => m.from === i);

function tap(i) {
  if (!yourTurn()) return;
  const p = pos().board[i];
  if (selected >= 0) {
    const options = targetsFrom(selected).filter((m) => m.to === i);
    if (options.length) return choose(options);
    if (p && colorOf(p) === game.you && i !== selected) {
      selected = i;
      return render();
    }
    selected = -1;
    return render();
  }
  if (p && colorOf(p) === game.you) {
    selected = i;
    render();
  }
}

async function choose(options) {
  if (options.length === 1) return move(options[0]);
  // A promotion: ask which piece.
  const white = game.you === 'w';
  const pick = await openDialog({
    title: 'Promote to',
    body: el('div', { class: 'promo' }, ...['Q', 'R', 'B', 'N'].map((k) => {
      const p = white ? k : k.toLowerCase();
      return el('button', { 'aria-label': PIECE_NAMES[k.toLowerCase()], html: pieceSvg(p), onclick: (e) => e.target.closest('dialog').closeWith?.(p) });
    })),
    actions: [{ label: 'Cancel', value: null }],
  });
  if (!pick) return;
  const m = options.find((o) => o.promo === pick);
  if (m) move(m);
}

// Drag a piece: it follows the finger; let go on a square to move there.
let drag = null;
const boardEl = $('board');
boardEl.addEventListener('pointerdown', (e) => {
  const sq = e.target.closest('.sq');
  if (!sq) return;
  const i = Number(sq.dataset.i);
  drag = { i, x: e.clientX, y: e.clientY, piece: null, moved: false, id: e.pointerId };
  const p = pos().board[i];
  drag.canDrag = yourTurn() && p && colorOf(p) === game.you;
  if (drag.canDrag) boardEl.setPointerCapture?.(e.pointerId);
});
boardEl.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || !drag.canDrag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  if (!drag.moved) {
    drag.moved = true;
    selected = drag.i;
    render();
    drag.piece = boardEl.querySelector(`[data-i="${drag.i}"] .piece`);
  }
  if (drag.piece) {
    drag.piece.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
    drag.piece.style.zIndex = 5;
    drag.piece.style.transition = 'none';
    drag.piece.style.pointerEvents = 'none';
  }
});
boardEl.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  // A tap: select, or move to the tapped square.
  if (!d.moved) return tap(d.i);
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
  const to = under ? Number(under.dataset.i) : -1;
  const options = targetsFrom(d.i).filter((m) => m.to === to);
  if (options.length) choose(options);
  else render();
});
boardEl.addEventListener('pointercancel', () => {
  drag = null;
  render();
});
// Keyboard: Enter or space on a square (a click with no pointer).
boardEl.addEventListener('click', (e) => {
  const sq = e.target.closest('.sq');
  if (sq && e.detail === 0) tap(Number(sq.dataset.i));
});

function takeBack() {
  if (host || !game.moves.length) return;
  if (result && game.done) return toast('The game is over. Start a new one.', { duration: 1500 });
  thinking = 0;
  // Back to your last turn.
  let n = 0;
  const target = played.length;
  do n++;
  while (n < target && positions[target - n].turn !== game.you);
  if (positions[target - n].turn !== game.you) return;
  load({ ...game, moves: game.moves.slice(0, target - n), undos: game.undos + 1 });
  save();
  render();
}

async function hint() {
  if (host || !yourTurn()) return;
  const before = keys.length;
  setStatus('Looking for a good move…');
  const r = await ask(pos(), { level: 6, ms: 900, seed: 1, history: keys });
  if (keys.length !== before || !r?.move) return render();
  game.hints++;
  hintMove = r.best || r.move;
  save();
  render();
}

function resign(quiet = false) {
  result = { result: game.you === 'w' ? '0-1' : '1-0', reason: 'resign' };
  thinking = 0;
  finish(quiet);
}

// ---------- Drawing ----------

function buildBoard() {
  boardEl.replaceChildren(...Array.from({ length: 64 }, () => el('button', { class: 'sq' })));
}

function render() {
  if (!game) return;
  const p = pos();
  const flip = game.flipped;
  const checked = inCheck(p) ? kingSquare(p.board, p.turn) : -1;
  const targets = selected >= 0 && settings.get('targets') ? new Set(targetsFrom(selected).map((m) => m.to)) : new Set();
  const last = played[played.length - 1];
  const squares = boardEl.children;
  for (let v = 0; v < 64; v++) {
    const i = flip ? 63 - v : v;
    const sq = squares[v];
    const piece = p.board[i];
    sq.dataset.i = i;
    sq.className = 'sq';
    if (((i >> 3) + (i & 7)) % 2) sq.classList.add('dark');
    if (i === selected) sq.classList.add('sel');
    if (targets.has(i)) sq.classList.add('target');
    if (targets.has(i) && (piece || (p.ep === i && p.board[selected]?.toLowerCase() === 'p'))) sq.classList.add('capture');
    if (last && (i === last.from || i === last.to)) sq.classList.add('last');
    if (i === checked) sq.classList.add('check');
    if (hintMove && (i === hintMove.from || i === hintMove.to)) sq.classList.add('hint');
    if (i === lastMoved && !reduced.matches) sq.classList.add('moved');
    sq.innerHTML = piece ? pieceSvg(piece) : '';
    sq.setAttribute('aria-label', `${squareName(i)}${piece ? `, ${colorOf(piece) === 'w' ? 'white' : 'black'} ${PIECE_NAMES[piece.toLowerCase()]}` : ''}`);
  }
  lastMoved = -1;
  const coords = settings.get('coords');
  $('ranks').replaceChildren(...(coords ? (flip ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]).map((n) => el('span', {}, n)) : []));
  $('files').replaceChildren(...(coords ? (flip ? 'hgfedcba' : 'abcdefgh').split('').map((f) => el('span', {}, f)) : []));
  // Captured pieces and the material lead.
  const startPos = fromFen(game.start);
  const lost = (color) => {
    const have = {};
    for (const q of p.board) if (q && colorOf(q) === color) have[q] = (have[q] || 0) + 1;
    const out = [];
    for (const q of startPos.board) {
      if (!q || colorOf(q) !== color) continue;
      if (have[q]) have[q]--;
      else out.push(q);
    }
    return out.sort((a, b) => VALUE[b.toLowerCase()] - VALUE[a.toLowerCase()]);
  };
  const lead = material(p.board, 'w') - material(p.board, 'b');
  const side = (color) => {
    const them = color === 'w' ? 'b' : 'w';
    const mine = color === 'w' ? lead : -lead;
    const who = color === game.you ? 'You' : levelOf(game.level).name;
    return [el('span', { class: 'who' }, who), ...lost(them).map((q) => el('span', { html: pieceSvg(q) })), mine > 0 ? el('b', {}, `+${mine}`) : null].filter(Boolean);
  };
  const topColor = flip ? 'w' : 'b';
  $('side-top').replaceChildren(...side(topColor));
  $('side-bottom').replaceChildren(...side(topColor === 'w' ? 'b' : 'w'));
  // Moves.
  const startFull = startPos.full;
  const startBlack = startPos.turn === 'b';
  const list = [];
  for (let k = 0; k < sans.length; k++) {
    const ply = k + (startBlack ? 1 : 0);
    const n = startFull + Math.floor(ply / 2);
    if (ply % 2 === 0) list.push(el('span', {}, `${n}. `, el('b', {}, sans[k])));
    else if (k === 0) list.push(el('span', {}, `${n}… `, el('b', {}, sans[k])));
    else list[list.length - 1].append(' ', el('b', {}, sans[k]));
  }
  $('moves').replaceChildren(...list);
  $('moves').scrollLeft = $('moves').scrollWidth;
  // Status.
  if (result) {
    const youWin = (result.result === '1-0' && game.you === 'w') || (result.result === '0-1' && game.you === 'b');
    setStatus(result.reason === 'checkmate' ? (youWin ? 'Checkmate! You win.' : 'Checkmate. The computer wins.') : result.result === '1/2' ? `Draw: ${{ stalemate: 'stalemate', material: 'not enough to mate', fifty: 'fifty-move rule', repetition: 'repetition' }[result.reason]}.` : 'You resigned.', youWin);
  } else if (thinking) {
    $('status').replaceChildren(el('span', { class: 'thinking' }), `${levelOf(game.level).name} is thinking…`);
    $('status').classList.remove('good');
  } else if (hintMove) setStatus(`Try ${san(p, hintMove)}.`, true);
  else setStatus(inCheck(p) ? 'Check! Your move.' : 'Your move.');
  $('level-chip').textContent = host ? game.level : `${game.level}`;
  $('move-chip').textContent = p.full;
  $('sub').textContent = host ? (host.spec.kind === 'ending' ? 'Mate the lone king' : 'Win the odds game') : `vs ${levelOf(game.level).name} · you play ${game.you === 'w' ? 'White' : 'Black'}`;
  $('undo-btn').disabled = !game.moves.length || Boolean(result);
  $('hint-btn').disabled = !yourTurn();
  if (host && !result) {
    if (host.spec.kind === 'ending') {
      const black = p.turn === 'b' ? p : { ...p, turn: 'b' };
      host.progress(Math.min(0.9, 1 - legalMoves(black).length / 8));
    } else host.progress(Math.max(0, Math.min(0.9, lead / 25)));
  }
}

function setStatus(text, good = false) {
  $('status').textContent = text;
  $('status').classList.toggle('good', good);
}
function announce(text) {
  $('announce').textContent = text;
}

// ---------- Dialogs ----------

function openNew() {
  let you = store.get('lastColor', 'w');
  let level = store.get('lastLevel', 2);
  const levels = el('div', { class: 'levels' });
  const drawLevels = () =>
    levels.replaceChildren(
      ...LEVELS.map((L, k) => {
        const r = store.get('record', {})[k + 1];
        return el(
          'button',
          { 'aria-pressed': String(level === k + 1), onclick: () => ((level = k + 1), drawLevels()) },
          el('span', { html: pieceSvg(['P', 'N', 'B', 'R', 'Q', 'K'][k]) }),
          el('b', {}, `${k + 1} · ${L.name}`),
          el('small', {}, r ? `${r.w}–${r.d}–${r.l}` : ['Learning', 'Casual', 'Club', 'Solid', 'Strong', 'Strongest'][k]),
        );
      }),
    );
  drawLevels();
  const inGame = game && !result && game.moves.length >= 2 && !host;
  openDialog({
    title: 'New game',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'You play'), segmented('color', [['w', 'White'], ['b', 'Black'], ['random', 'Either']], you, (v) => (you = v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Computer'), levels),
      inGame ? el('p', { class: 'muted' }, 'Starting a new game resigns this one.') : null,
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Play', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    if (inGame) resign(true);
    store.set('lastColor', you);
    store.set('lastLevel', level);
    newGame({ you, level });
  });
}

function openMenu() {
  openDialog({
    title: 'Chess',
    body: el(
      'div',
      {},
      el('p', {}, 'Play the computer at six levels, from Pawn, which often slips, to King, which thinks as hard as it can. Tap a piece and then a square, or drag it.'),
      el('p', {}, 'Every rule is here: castling, en passant, promotion, and draws by stalemate, repetition, the fifty-move rule and too little left to mate. Take back a move or ask for a hint whenever you like.'),
      toggle('Show moves', settings.get('targets'), (v) => settings.set('targets', v), 'Dots on the squares a piece can go to'),
      toggle('Coordinates', settings.get('coords'), (v) => settings.set('coords', v), 'Letters and numbers around the board'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      game && !result && !host && game.moves.length ? el('button', { class: 'btn', onclick: (e) => (e.target.closest('dialog').closeWith?.(null), resign()) }, 'Resign this game') : null,
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}

$('new-btn').addEventListener('click', openNew);
$('undo-btn').addEventListener('click', takeBack);
$('hint-btn').addEventListener('click', hint);
$('flip-btn').addEventListener('click', () => {
  game.flipped = !game.flipped;
  save();
  render();
});
$('menu-btn').addEventListener('click', openMenu);
for (const [id, name] of [['new-btn', 'flag'], ['hint-btn', 'bulb'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
// Two drawn here: a turning-back arrow and a flip.
const svg = (d) => el('span', { html: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>` });
$('undo-btn').prepend(svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'));
$('flip-btn').prepend(svg('<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>'));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

buildBoard();
if (host) {
  const spec = host.spec;
  newGame({ you: 'w', level: spec.level, start: spec.fen });
  host.hide('new-btn', 'undo-btn', 'hint-btn', 'menu-btn');
  host.ready();
} else {
  const saved = store.get('game', null);
  if (saved && !saved.done) {
    load(saved);
    next();
  } else {
    newGame({ you: store.get('lastColor', 'w') === 'b' ? 'b' : 'w', level: store.get('lastLevel', 2) });
    if (!store.get('welcomed')) {
      store.set('welcomed', true);
      openMenu();
    }
  }
}
