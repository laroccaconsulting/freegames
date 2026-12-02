// Go on a small board. Black and White take turns placing stones on the
// points. A group of stones with no empty point next to it (no liberties)
// is captured. You may not play a move that leaves your own group with no
// liberties (unless it captures), nor retake a single stone straight back
// (ko). Two passes in a row end the game; it is scored by area (stones on
// the board plus empty points surrounded by one colour) with komi for
// White. Play it out: capture dead stones before you pass. Pure (no DOM).
//
// state: { n, board: [0 | 1 | 2], turn: 1 (black) | 2 (white), ko: point | -1,
//          captures: [_, black's, white's], passes, moves, over }

import { mulberry32 } from '../core/rng.js';

export const KOMI = 6.5;

export function newGame(n = 9) {
  return { n, board: new Array(n * n).fill(0), turn: 1, ko: -1, captures: [0, 0, 0], passes: 0, moves: [], over: false };
}

const NB = new Map();
export function neighbours(n, i) {
  const key = n * 1000 + i;
  let out = NB.get(key);
  if (out) return out;
  out = [];
  const r = Math.floor(i / n);
  const c = i % n;
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  NB.set(key, out);
  return out;
}

// The group containing point i, and its liberties.
export function group(board, n, i) {
  const colour = board[i];
  const stones = [i];
  const seen = new Set([i]);
  const libs = new Set();
  for (let k = 0; k < stones.length; k++) {
    for (const j of neighbours(n, stones[k])) {
      if (board[j] === 0) libs.add(j);
      else if (board[j] === colour && !seen.has(j)) {
        seen.add(j);
        stones.push(j);
      }
    }
  }
  return { stones, libs };
}

// Place a stone for the player to move. Returns the new state, or null if
// the move is illegal.
export function play(s, i) {
  if (s.over || s.board[i] || i === s.ko) return null;
  const board = s.board.slice();
  const me = s.turn;
  const them = 3 - me;
  board[i] = me;
  let taken = [];
  for (const j of neighbours(s.n, i)) {
    if (board[j] === them) {
      const g = group(board, s.n, j);
      if (!g.libs.size) {
        for (const k of g.stones) board[k] = 0;
        taken = taken.concat(g.stones);
      }
    }
  }
  const mine = group(board, s.n, i);
  if (!mine.libs.size) return null; // suicide
  const ko = taken.length === 1 && mine.stones.length === 1 && mine.libs.size === 1 ? taken[0] : -1;
  const captures = s.captures.slice();
  captures[me] += taken.length;
  return { ...s, board, turn: them, ko, captures, passes: 0, moves: [...s.moves, i], taken };
}

export function pass(s) {
  if (s.over) return s;
  const passes = s.passes + 1;
  return { ...s, turn: 3 - s.turn, ko: -1, passes, moves: [...s.moves, -1], over: passes >= 2, taken: [] };
}

// Area score: stones plus empty regions that touch only one colour.
export function score(s, komi = KOMI) {
  const { n, board } = s;
  const area = [0, 0, 0];
  const owner = new Array(n * n).fill(0);
  const seen = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    if (board[i]) {
      area[board[i]]++;
      owner[i] = board[i];
      continue;
    }
    if (seen[i]) continue;
    const region = [i];
    seen[i] = 1;
    const touches = new Set();
    for (let k = 0; k < region.length; k++) {
      for (const j of neighbours(n, region[k])) {
        if (board[j]) touches.add(board[j]);
        else if (!seen[j]) {
          seen[j] = 1;
          region.push(j);
        }
      }
    }
    if (touches.size === 1) {
      const c = [...touches][0];
      area[c] += region.length;
      for (const j of region) owner[j] = c;
    }
  }
  return { black: area[1], white: area[2] + komi, owner, margin: area[1] - area[2] - komi };
}

// A point where every neighbour is your own stone: filling it is never good.
function ownEye(board, n, i, me) {
  return neighbours(n, i).every((j) => board[j] === me);
}

export function legal(s) {
  const out = [];
  for (let i = 0; i < s.n * s.n; i++) if (!s.board[i] && i !== s.ko && play(s, i)) out.push(i);
  return out;
}

// ---------- The computer ----------

// Fast helpers for play-outs: a reusable mark array (a new "stamp" per
// search) and a liberty search that stops at the first liberty it finds.
let marks = new Int32Array(0);
let stamp = 1;
const stack = [];
function hasLiberty(board, n, i) {
  if (marks.length < n * n) marks = new Int32Array(n * n);
  stamp++;
  const colour = board[i];
  stack.length = 0;
  stack.push(i);
  marks[i] = stamp;
  while (stack.length) {
    const p = stack.pop();
    for (const j of neighbours(n, p)) {
      const v = board[j];
      if (v === 0) return true;
      if (v === colour && marks[j] !== stamp) {
        marks[j] = stamp;
        stack.push(j);
      }
    }
  }
  return false;
}
function removeGroup(board, n, i) {
  const colour = board[i];
  const out = [i];
  board[i] = 0;
  for (let k = 0; k < out.length; k++) {
    for (const j of neighbours(n, out[k])) {
      if (board[j] === colour) {
        board[j] = 0;
        out.push(j);
      }
    }
  }
  return out;
}

// A fast random game from here to the end (no eye-filling, no suicide).
function playout(s, random, limit) {
  const { n } = s;
  const board = s.board.slice();
  let turn = s.turn;
  let passes = 0;
  let ko = s.ko;
  const N = n * n;
  for (let m = 0; m < limit && passes < 2; m++) {
    let moved = false;
    const start = Math.floor(random() * N);
    for (let k = 0; k < N; k++) {
      const i = (start + k * 7) % N;
      if (board[i] || i === ko || ownEye(board, n, i, turn)) continue;
      board[i] = turn;
      let taken = 0;
      let lastTaken = -1;
      for (const j of neighbours(n, i)) {
        if (board[j] === 3 - turn && !hasLiberty(board, n, j)) {
          const gone = removeGroup(board, n, j);
          taken += gone.length;
          lastTaken = gone[0];
        }
      }
      if (!hasLiberty(board, n, i)) {
        board[i] = 0;
        continue;
      }
      ko = taken === 1 && neighbours(n, i).filter((j) => board[j] === 0).length === 1 && neighbours(n, i).every((j) => board[j] !== turn) ? lastTaken : -1;
      moved = true;
      break;
    }
    passes = moved ? 0 : passes + 1;
    turn = 3 - turn;
  }
  return score({ n, board }).margin;
}

// Points worth a look: next to stones, plus a few elsewhere.
function candidates(s, random) {
  const moves = legal(s).filter((i) => !ownEye(s.board, s.n, i, s.turn));
  if (s.moves.filter((m) => m >= 0).length < 2) {
    const centre = Math.floor((s.n * s.n) / 2);
    const near = moves.filter((i) => Math.abs((i % s.n) - (centre % s.n)) <= 2 && Math.abs(Math.floor(i / s.n) - Math.floor(centre / s.n)) <= 2);
    return near.length ? near : moves;
  }
  void random;
  return moves;
}

// A quick tactical score: capture, escape atari, don't self-atari.
function tactical(s, i) {
  const after = play(s, i);
  if (!after) return -Infinity;
  let v = after.taken.length * 10;
  const mine = group(after.board, s.n, i);
  if (mine.libs.size === 1) v -= 8 + mine.stones.length * 3;
  for (const j of neighbours(s.n, i)) {
    if (s.board[j] === s.turn && group(s.board, s.n, j).libs.size === 1 && mine.libs.size > 1) v += 6 + mine.stones.length;
    if (after.board[j] === 3 - s.turn && group(after.board, s.n, j).libs.size === 1) v += 3;
  }
  return v;
}

// The computer's move (a point, or -1 to pass).
//   easy: tactics with lots of randomness
//   medium: tactics, then a few play-outs per move
//   hard: many play-outs per move (flat Monte Carlo), tactics break ties
export function choose(s, level = 'medium', random = Math.random) {
  const me = s.turn;
  const sign = me === 1 ? 1 : -1;
  const moves = candidates(s, random);
  if (!moves.length) return -1;
  // If the other side just passed and we're ahead by the count, pass too.
  if (s.passes === 1 && score(s).margin * sign > 0) return -1;
  const scored = moves.map((i) => ({ i, t: tactical(s, i) + random() * (level === 'easy' ? 12 : 1) })).sort((a, b) => b.t - a.t);
  if (level === 'easy') return scored[0].i;
  const pool = scored.slice(0, level === 'hard' ? 20 : 8);
  const per = level === 'hard' ? 36 : 8;
  let best = pool[0];
  let bestV = -Infinity;
  for (const m of pool) {
    const after = play(s, m.i);
    let wins = 0;
    for (let k = 0; k < per; k++) if (playout(after, random, s.n * s.n * 2) * sign > 0) wins++;
    const v = wins / per + m.t * 0.004;
    if (v > bestV) [best, bestV] = [m, v];
  }
  // Hopeless or already won everything: pass rather than fill our own land.
  if (bestV < 0.02 && s.moves.length > s.n * s.n) return -1;
  return best.i;
}

export const seeded = (seed) => mulberry32(seed);
