// Tumble: falling blocks. Seven shapes of four squares fall into a well ten
// wide; move and turn them to fill rows, which clear. Shapes come in shuffled
// bags of seven (so droughts stay short), with a hold slot, a ghost and a
// preview queue. Pure (no DOM) and seeded.
//
// Actions: move(s, dx), turn(s, dir), hardDrop(s), hold(s), soft(s, on);
// step(s, dt) advances gravity and the lock timer. What happened goes in
// s.events (the caller empties it).
//
// Modes: marathon (speeds up every 10 lines, until the stack tops out),
// sprint (clear `goal` lines), blitz (score in `limit` seconds) and dig
// (clear `garbage` rows of junk, each with one gap).

import { mulberry32, shuffle } from '../core/rng.js';

export const COLS = 10;
export const ROWS = 20;
export const HIDDEN = 2; // rows above the top where pieces start

// Each shape: its cells in a box, turned by cellsOf.
export const SHAPES = {
  I: { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  O: { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  T: { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  J: { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
};
export const KINDS = Object.keys(SHAPES);

// Cells of a shape turned `rot` quarter turns clockwise.
export function cellsOf(kind, rot) {
  const { size, cells } = SHAPES[kind];
  return cells.map(([x, y]) => {
    let cx = x;
    let cy = y;
    for (let k = 0; k < ((rot % 4) + 4) % 4; k++) [cx, cy] = [size - 1 - cy, cx];
    return [cx, cy];
  });
}

const LINE_POINTS = [0, 100, 300, 500, 800];
export const gravityFor = (level) => Math.max(0.03, 0.8 * 0.83 ** (level - 1)); // seconds per row
const LOCK = 0.5;
const LOCK_RESETS = 15;

export function newGame({ seed = 1, level = 1, mode = 'marathon', goal = 0, limit = 0, garbage = 0 } = {}) {
  const s = {
    goal,
    limit,
    won: false,
    seed,
    random: mulberry32(seed),
    mode,
    grid: Array.from({ length: ROWS + HIDDEN }, () => Array(COLS).fill(null)),
    queue: [],
    piece: null,
    held: null,
    canHold: true,
    score: 0,
    lines: 0,
    level,
    startLevel: level,
    pieces: 0,
    time: 0,
    fall: 0,
    lock: 0,
    resets: 0,
    softOn: false,
    combo: -1,
    b2b: false,
    over: false,
    events: [],
    tetras: 0,
    spins: 0,
    perfects: 0,
    garbage: 0,
    dug: 0,
  };
  // Junk rows at the bottom, each with one gap, never two gaps in a row
  // in the same column.
  let gap = -1;
  for (let k = 0; k < garbage; k++) {
    let g;
    do g = Math.floor(s.random() * COLS);
    while (g === gap);
    gap = g;
    s.grid[ROWS + HIDDEN - 1 - k] = Array.from({ length: COLS }, (_, x) => (x === g ? null : 'G'));
  }
  s.garbage = garbage;
  refill(s);
  spawn(s);
  return s;
}

function refill(s) {
  while (s.queue.length < 7) s.queue.push(...shuffle([...KINDS], s.random));
}

function fits(s, kind, rot, x, y) {
  for (const [cx, cy] of cellsOf(kind, rot)) {
    const gx = x + cx;
    const gy = y + cy;
    if (gx < 0 || gx >= COLS || gy >= ROWS + HIDDEN) return false;
    if (gy >= 0 && s.grid[gy][gx]) return false;
  }
  return true;
}

function spawn(s, kind) {
  kind ||= s.queue.shift();
  refill(s);
  const size = SHAPES[kind].size;
  const p = { kind, rot: 0, x: Math.floor((COLS - size) / 2), y: kind === 'I' ? HIDDEN - 2 : HIDDEN - 1 };
  s.piece = p;
  s.fall = 0;
  s.lock = 0;
  s.resets = 0;
  if (!fits(s, p.kind, p.rot, p.x, p.y)) {
    s.over = true;
    s.events.push({ type: 'over' });
  }
}

const grounded = (s) => !fits(s, s.piece.kind, s.piece.rot, s.piece.x, s.piece.y + 1);

function moved(s) {
  // Moving or turning on the ground buys a little more time, up to a point.
  if (grounded(s) && s.resets < LOCK_RESETS) {
    s.lock = 0;
    s.resets++;
  }
}

export function move(s, dx) {
  if (s.over || !s.piece) return false;
  const p = s.piece;
  if (!fits(s, p.kind, p.rot, p.x + dx, p.y)) return false;
  p.x += dx;
  moved(s);
  s.events.push({ type: 'move' });
  return true;
}

// Turn, nudging sideways or up a little if the plain turn doesn't fit.
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
export function turn(s, dir = 1) {
  if (s.over || !s.piece) return false;
  const p = s.piece;
  if (p.kind === 'O') return false;
  const rot = (p.rot + dir + 4) % 4;
  for (const [kx, ky] of KICKS) {
    if (fits(s, p.kind, rot, p.x + kx, p.y + ky)) {
      p.x += kx;
      p.y += ky;
      p.rot = rot;
      p.lastTurn = true;
      moved(s);
      s.events.push({ type: 'turn' });
      return true;
    }
  }
  return false;
}

// One row down by hand (a finger dragging down). Returns false on the ground.
export function down(s) {
  if (s.over || !s.piece) return false;
  const p = s.piece;
  if (!fits(s, p.kind, p.rot, p.x, p.y + 1)) return false;
  p.y++;
  p.lastTurn = false;
  s.fall = 0;
  s.score += 1;
  return true;
}

export function soft(s, on) {
  s.softOn = on;
}

export function ghostY(s) {
  const p = s.piece;
  let y = p.y;
  while (fits(s, p.kind, p.rot, p.x, y + 1)) y++;
  return y;
}

export function hardDrop(s) {
  if (s.over || !s.piece) return;
  const y = ghostY(s);
  s.score += (y - s.piece.y) * 2;
  s.events.push({ type: 'drop', rows: y - s.piece.y, x: s.piece.x, kind: s.piece.kind });
  s.piece.y = y;
  lockPiece(s);
}

export function hold(s) {
  if (s.over || !s.canHold) return false;
  const kind = s.piece.kind;
  const swap = s.held;
  s.held = kind;
  s.canHold = false;
  spawn(s, swap || undefined);
  s.events.push({ type: 'hold' });
  return true;
}

// A T turned into a spot with three corners filled.
function tSpin(s) {
  const p = s.piece;
  if (p.kind !== 'T' || !p.lastTurn) return false;
  let corners = 0;
  for (const [cx, cy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    const gx = p.x + cx;
    const gy = p.y + cy;
    if (gx < 0 || gx >= COLS || gy >= ROWS + HIDDEN || (gy >= 0 && s.grid[gy][gx])) corners++;
  }
  return corners >= 3;
}

function lockPiece(s) {
  const p = s.piece;
  const spin = tSpin(s);
  let above = true;
  for (const [cx, cy] of cellsOf(p.kind, p.rot)) {
    const gy = p.y + cy;
    if (gy >= 0) s.grid[gy][p.x + cx] = p.kind;
    if (gy >= HIDDEN) above = false;
  }
  s.pieces++;
  s.events.push({ type: 'lock' });
  // Clear full rows.
  const full = [];
  for (let y = 0; y < ROWS + HIDDEN; y++) if (s.grid[y].every(Boolean)) full.push(y);
  for (const y of full) {
    s.grid.splice(y, 1);
    s.grid.unshift(Array(COLS).fill(null));
  }
  const n = full.length;
  if (n || spin) {
    const hard = n === 4 || (spin && n > 0);
    let points = spin ? [400, 800, 1200, 1600][n] : LINE_POINTS[n];
    if (hard && s.b2b && n) points = Math.round(points * 1.5);
    if (n) s.b2b = hard;
    s.combo = n ? s.combo + 1 : s.combo;
    if (n && s.combo > 0) points += 50 * s.combo;
    s.score += points * s.level;
    if (n === 4) s.tetras++;
    if (spin && n) s.spins++;
    const clear = s.grid.every((row) => row.every((c) => !c));
    if (clear && n) {
      s.score += 2000 * s.level;
      s.perfects++;
    }
    s.events.push({ type: 'clear', rows: full, n, spin, b2b: hard && s.b2b, combo: s.combo, perfect: clear && n > 0 });
  } else s.combo = -1;
  s.lines += n;
  if (s.garbage) {
    const left = s.grid.filter((row) => row.includes('G')).length;
    s.dug += s.garbage - left;
    s.garbage = left;
  }
  const level = s.mode === 'marathon' || s.mode === 'blitz' ? s.startLevel + Math.floor(s.lines / 10) : s.level;
  if (level > s.level) {
    s.level = level;
    s.events.push({ type: 'level', level });
  }
  s.canHold = true;
  if ((s.goal && s.lines >= s.goal) || (s.mode === 'dig' && !s.garbage)) {
    s.won = true;
    s.over = true;
    s.events.push({ type: 'won' });
    return;
  }
  if (above) {
    s.over = true;
    s.events.push({ type: 'over' });
    return;
  }
  spawn(s);
}

export function step(s, dt) {
  if (s.over) return;
  s.time += dt;
  if (s.limit && s.time >= s.limit) {
    s.time = s.limit;
    s.won = true;
    s.over = true;
    s.events.push({ type: 'won' });
    return;
  }
  const p = s.piece;
  if (grounded(s)) {
    s.lock += dt;
    if (s.lock >= LOCK) lockPiece(s);
    return;
  }
  const g = s.softOn ? Math.min(gravityFor(s.level), 0.04) : gravityFor(s.level);
  s.fall += dt;
  while (s.fall >= g && !s.over) {
    s.fall -= g;
    if (fits(s, p.kind, p.rot, p.x, p.y + 1)) {
      p.y++;
      p.lastTurn = false;
      if (s.softOn) s.score += 1;
    } else break;
  }
}

// How far through the goal (0..1), for the Long Game's progress bar.
export function progressOf(s) {
  if (s.goal) return Math.min(1, s.lines / s.goal);
  if (s.limit) return Math.min(1, s.time / s.limit);
  if (s.mode === 'dig') return s.dug / Math.max(1, s.dug + s.garbage);
  return 0;
}

export const placeable = fits;

// The stack's height, for bots and tests.
export function stackHeight(s) {
  for (let y = 0; y < ROWS + HIDDEN; y++) if (s.grid[y].some(Boolean)) return ROWS + HIDDEN - y;
  return 0;
}
