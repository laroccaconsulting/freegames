// Hex: two players take turns placing stones on a rhombus of hexagons.
// Player 1 (red) joins the top edge to the bottom; player 2 (blue) joins
// the left edge to the right. Someone always wins: the board can't fill up
// without one of the two chains being complete. Pure (no DOM).
//
// Cells are numbered row by row: i = r * n + c. Each cell touches up to six
// others: left, right, up, up-right, down-left, down.
//
// state: { n, cells: [0 | 1 | 2], turn: 1 | 2, moves: [i], winner: 0 | 1 | 2 }

import { mulberry32 } from '../core/rng.js';

export const SIZES = [7, 9, 11];

export function newGame(n = 9, first = 1) {
  return { n, cells: Array(n * n).fill(0), turn: first, moves: [], winner: 0 };
}

const NEIGHBOURS = new Map();
export function neighbours(n, i) {
  const key = n * 1000 + i;
  if (NEIGHBOURS.has(key)) return NEIGHBOURS.get(key);
  const r = Math.floor(i / n);
  const c = i % n;
  const out = [];
  for (const [dr, dc] of [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, -1], [1, 0]]) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  NEIGHBOURS.set(key, out);
  return out;
}

// The cells on each of a player's two edges.
const startEdge = (n, p) => Array.from({ length: n }, (_, k) => (p === 1 ? k : k * n));
const onFarEdge = (n, p, i) => (p === 1 ? Math.floor(i / n) === n - 1 : i % n === n - 1);

// The chain that wins for player p (cells from one edge to the other), or null.
export function winningPath(s, p) {
  const { n, cells } = s;
  const from = new Map();
  const queue = [];
  for (const i of startEdge(n, p)) if (cells[i] === p) {
    from.set(i, -1);
    queue.push(i);
  }
  while (queue.length) {
    const i = queue.shift();
    if (onFarEdge(n, p, i)) {
      const path = [];
      for (let k = i; k !== -1; k = from.get(k)) path.push(k);
      return path;
    }
    for (const j of neighbours(n, i)) if (cells[j] === p && !from.has(j)) {
      from.set(j, i);
      queue.push(j);
    }
  }
  return null;
}

export function play(s, i) {
  if (s.winner || s.cells[i]) return null;
  const cells = s.cells.slice();
  cells[i] = s.turn;
  const next = { ...s, cells, moves: [...s.moves, i], turn: 3 - s.turn };
  if (winningPath(next, s.turn)) next.winner = s.turn;
  return next;
}

export const empties = (s) => s.cells.flatMap((v, i) => (v ? [] : [i]));

// How many more stones player p needs to join their edges (a 0-1 search:
// own stones are free, empty cells cost one, the other player's block).
export function distance(cells, n, p) {
  const INF = 1e9;
  const d = new Array(n * n).fill(INF);
  const dq = [];
  for (const i of startEdge(n, p)) {
    if (cells[i] === 3 - p) continue;
    const c = cells[i] === p ? 0 : 1;
    if (c < d[i]) {
      d[i] = c;
      c ? dq.push(i) : dq.unshift(i);
    }
  }
  let best = INF;
  while (dq.length) {
    const i = dq.shift();
    if (onFarEdge(n, p, i)) best = Math.min(best, d[i]);
    for (const j of neighbours(n, i)) {
      if (cells[j] === 3 - p) continue;
      const c = d[i] + (cells[j] === p ? 0 : 1);
      if (c < d[j]) {
        d[j] = c;
        cells[j] === p ? dq.unshift(j) : dq.push(j);
      }
    }
  }
  return best;
}

// A quick judgement of a move for the player to move: how much closer it
// brings them, and how much it slows the other player down.
function judge(s, i) {
  const p = s.turn;
  const cells = s.cells.slice();
  cells[i] = p;
  return distance(cells, s.n, 3 - p) - distance(cells, s.n, p);
}

// Random fills from here: the share of games player p wins if both sides
// play at random from now on. In Hex that is a good guide to who stands better.
function playouts(s, p, count, random) {
  const empty = empties(s);
  let wins = 0;
  const cells = s.cells.slice();
  for (let k = 0; k < count; k++) {
    for (let a = empty.length - 1; a > 0; a--) {
      const b = Math.floor(random() * (a + 1));
      [empty[a], empty[b]] = [empty[b], empty[a]];
    }
    let t = s.turn;
    for (const i of empty) {
      cells[i] = t;
      t = 3 - t;
    }
    if (winningPath({ n: s.n, cells }, p)) wins++;
    for (const i of empty) cells[i] = 0;
  }
  return wins / count;
}

// The computer's move. easy: a decent move, often not the best. medium: the
// move that does most for the shortest-path count. hard: the best few by that
// count, then random fills to choose between them.
export function choose(s, level = 'medium', random = Math.random) {
  const options = empties(s);
  if (!options.length) return -1;
  // The first move: near the middle.
  if (s.moves.length === 0) {
    const m = Math.floor(s.n / 2);
    return m * s.n + m - (random() < 0.5 ? 0 : 1);
  }
  const scored = options.map((i) => ({ i, v: judge(s, i) + random() * 0.3 })).sort((a, b) => b.v - a.v);
  if (level === 'easy') {
    const pool = scored.slice(0, Math.max(3, Math.ceil(scored.length / 4)));
    return random() < 0.45 ? pool[Math.floor(random() * pool.length)].i : scored[0].i;
  }
  if (level === 'medium') return scored[0].i;
  const top = scored.slice(0, Math.min(10, scored.length));
  const per = Math.max(40, Math.round(4000 / top.length / Math.max(1, s.n / 9)));
  const me = s.turn;
  let best = top[0];
  let bestV = -1;
  for (const o of top) {
    const next = play(s, o.i);
    if (next.winner === me) return o.i;
    const v = playouts(next, me, per, random) + o.v * 0.01;
    if (v > bestV) [best, bestV] = [o, v];
  }
  return best.i;
}

export const seeded = (seed) => mulberry32(seed);
