// Ultimate noughts and crosses: nine small boards make one big board. Play
// in a cell of a small board, and your rival must play next in the small
// board in the matching position. Win a small board with three in a row;
// win the game with three small boards in a row. If you are sent to a board
// that is already won or full, you may play anywhere. Pure (no DOM).
//
// Cell index: board * 9 + cell (both 0..8, row by row).
// state: { cells: [0 | 1 | 2] × 81, boards: [0 | 1 | 2 | 3 (drawn)] × 9,
//          next: board to play in, or -1 for anywhere; turn: 1 | 2;
//          winner: 0 (playing) | 1 | 2 | 3 (draw); moves: [index] }

import { mulberry32 } from '../core/rng.js';

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function newGame(first = 1) {
  return { cells: new Array(81).fill(0), boards: new Array(9).fill(0), next: -1, turn: first, winner: 0, moves: [] };
}

const lineWinner = (get) => {
  for (const [a, b, c] of LINES) {
    const v = get(a);
    if (v && v !== 3 && v === get(b) && v === get(c)) return v;
  }
  return 0;
};

export function legal(s) {
  if (s.winner) return [];
  const out = [];
  const boards = s.next >= 0 && !s.boards[s.next] ? [s.next] : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => !s.boards[b]);
  for (const b of boards) for (let c = 0; c < 9; c++) if (!s.cells[b * 9 + c]) out.push(b * 9 + c);
  return out;
}

export function play(s, i) {
  if (!legal(s).includes(i)) return null;
  const cells = s.cells.slice();
  cells[i] = s.turn;
  const boards = s.boards.slice();
  const b = Math.floor(i / 9);
  const w = lineWinner((k) => cells[b * 9 + k]);
  if (w) boards[b] = w;
  else if ([0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => cells[b * 9 + k])) boards[b] = 3;
  let winner = lineWinner((k) => boards[k]);
  if (!winner && boards.every(Boolean)) {
    // Every board decided and no line: the most boards won takes it.
    const a = boards.filter((v) => v === 1).length;
    const c = boards.filter((v) => v === 2).length;
    winner = a > c ? 1 : c > a ? 2 : 3;
  }
  const next = i % 9;
  return { cells, boards, next: boards[next] ? -1 : next, turn: 3 - s.turn, winner, moves: [...s.moves, i] };
}

// ---------- The computer ----------

// A quick score for player p: small boards won, plus threats.
function evaluate(s, p) {
  if (s.winner === p) return 1000;
  if (s.winner === 3 - p) return -1000;
  let v = 0;
  for (let b = 0; b < 9; b++) {
    const weight = b === 4 ? 1.4 : b % 2 === 0 ? 1.2 : 1;
    if (s.boards[b] === p) v += 10 * weight;
    else if (s.boards[b] === 3 - p) v -= 10 * weight;
    else if (!s.boards[b]) {
      for (const line of LINES) {
        const vals = line.map((k) => s.cells[b * 9 + k]);
        const mine = vals.filter((x) => x === p).length;
        const theirs = vals.filter((x) => x === 3 - p).length;
        if (mine === 2 && !theirs) v += 2 * weight;
        if (theirs === 2 && !mine) v -= 2 * weight;
      }
    }
  }
  return v;
}

function randomPlayout(s, random) {
  let cur = s;
  for (let guard = 0; guard < 90 && !cur.winner; guard++) {
    const moves = legal(cur);
    cur = play(cur, moves[Math.floor(random() * moves.length)]);
  }
  return cur.winner;
}

// The computer's move. easy: wins a small board when it can, otherwise
// random; medium: one move deep by the score above; hard: Monte Carlo tree
// search (UCT) for a fixed number of play-outs.
export function choose(s, level = 'medium', random = Math.random, budget = 2500) {
  const moves = legal(s);
  if (moves.length <= 1) return moves[0] ?? -1;
  const me = s.turn;
  if (level === 'easy') {
    const winning = moves.filter((m) => play(s, m).boards[Math.floor(m / 9)] === me);
    if (winning.length && random() < 0.7) return winning[Math.floor(random() * winning.length)];
    return moves[Math.floor(random() * moves.length)];
  }
  if (level === 'medium') {
    let best = moves[0];
    let bestV = -Infinity;
    for (const m of moves) {
      const n = play(s, m);
      // Don't send the rival somewhere they can win a board at once.
      let v = evaluate(n, me) + random() * 0.5;
      const replies = legal(n);
      for (const r of replies.slice(0, 40)) if (play(n, r).winner === 3 - me) v -= 500;
      if (v > bestV) [best, bestV] = [m, v];
    }
    return best;
  }
  // UCT.
  const root = { s, moves: moves.slice(), children: [], n: 0, w: 0, parent: null, move: -1 };
  for (let k = 0; k < budget; k++) {
    let node = root;
    while (!node.moves.length && node.children.length) {
      const logN = Math.log(node.n);
      node = node.children.reduce((a, c) => {
        const u = c.w / c.n + 1.25 * Math.sqrt(logN / c.n);
        return u > a.u ? { c, u } : a;
      }, { c: null, u: -Infinity }).c;
    }
    if (node.moves.length && !node.s.winner) {
      const m = node.moves.splice(Math.floor(random() * node.moves.length), 1)[0];
      const child = { s: play(node.s, m), children: [], n: 0, w: 0, parent: node, move: m };
      child.moves = legal(child.s);
      node.children.push(child);
      node = child;
    }
    const w = node.s.winner || randomPlayout(node.s, random);
    for (let x = node; x; x = x.parent) {
      x.n++;
      // Credit the player who moved into x.
      const mover = 3 - x.s.turn;
      if (w === mover) x.w += 1;
      else if (w === 3) x.w += 0.5;
    }
  }
  return root.children.reduce((a, c) => (c.n > a.n ? c : a)).move;
}

export const seeded = (seed) => mulberry32(seed);
