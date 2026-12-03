// The computer player: alpha-beta search with iterative deepening, a
// capture-only search at the leaves, move ordering and piece-square
// tables. Pure (no DOM); app.js runs it in a worker.
//
// Levels 1..6 trade depth, thinking time and deliberate slips:
//   1 Pawn: looks one move ahead and often picks a weaker move.
//   6 Grandpa: as deep as two seconds allow.

import { pseudo, play, inCheck, legalMoves, keyOf, insufficient, colorOf } from './chess.js';
import { mulberry32 } from '../core/rng.js';

export const LEVELS = [
  { name: 'Pawn', depth: 1, ms: 200, noise: 220, slip: 0.35 },
  { name: 'Knight', depth: 2, ms: 400, noise: 90, slip: 0.15 },
  { name: 'Bishop', depth: 3, ms: 600, noise: 40, slip: 0.06 },
  { name: 'Rook', depth: 4, ms: 900, noise: 15, slip: 0 },
  { name: 'Queen', depth: 5, ms: 1200, noise: 0, slip: 0 },
  { name: 'King', depth: 10, ms: 2500, noise: 0, slip: 0 },
];

const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

// Piece-square tables from White's side, row 0 = eighth rank.
/* prettier-ignore */
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  // The king in the endgame: come to the middle.
  K: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
};

// Score from the side to move's view, in centipawns.
export function evaluate(pos) {
  const b = pos.board;
  let score = 0;
  let heavy = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p && 'qrQR'.includes(p)) heavy += VAL[p.toLowerCase()];
    if (p && 'nbNB'.includes(p)) heavy += VAL[p.toLowerCase()] / 2;
  }
  const endgame = heavy <= 1300;
  let wk = -1;
  let bk = -1;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const t = p.toLowerCase();
    const white = p !== t;
    const sq = white ? i : (7 - (i >> 3)) * 8 + (i & 7);
    const table = t === 'k' && endgame ? PST.K : PST[t];
    const v = VAL[t] + table[sq];
    score += white ? v : -v;
    if (p === 'K') wk = i;
    if (p === 'k') bk = i;
  }
  // In a won ending, drive the lone king to the edge and bring ours close.
  if (endgame && wk >= 0 && bk >= 0) {
    const lead = score;
    if (Math.abs(lead) > 300) {
      const loser = lead > 0 ? bk : wk;
      const winner = lead > 0 ? wk : bk;
      const lr = loser >> 3;
      const lc = loser & 7;
      const edge = Math.max(3 - lr, lr - 4) + Math.max(3 - lc, lc - 4);
      const near = 14 - (Math.abs(lr - (winner >> 3)) + Math.abs(lc - (winner & 7)));
      const push = edge * 10 + near * 4;
      score += lead > 0 ? push : -push;
    }
  }
  return pos.turn === 'w' ? score : -score;
}

const victimValue = (pos, m) => (m.ep ? 100 : pos.board[m.to] ? VAL[pos.board[m.to].toLowerCase()] : 0);

function order(pos, moves, best, killers) {
  for (const m of moves) {
    let s = 0;
    if (best && m.from === best.from && m.to === best.to && m.promo === best.promo) s = 1e6;
    else {
      const v = victimValue(pos, m);
      if (v) s = 1e5 + v * 10 - VAL[pos.board[m.from].toLowerCase()] / 10;
      if (m.promo) s += 9e4 + VAL[m.promo.toLowerCase()];
      if (killers && killers.some((k) => k && k.from === m.from && k.to === m.to)) s += 5e4;
    }
    m.s = s;
  }
  return moves.sort((a, b) => b.s - a.s);
}

class Timeout extends Error {}

// Pick a move. history: keys of the positions so far (to steer around
// repetitions when ahead). Returns { move, score, depth, nodes }.
export function think(pos, { level = 3, seed = 1, history = [], ms, depth: maxDepth } = {}) {
  const L = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))];
  const limit = ms ?? L.ms;
  const deepest = maxDepth ?? L.depth;
  const random = mulberry32(seed);
  const t0 = Date.now();
  let nodes = 0;
  const killers = [];
  const seen = new Set(history);
  const table = new Map();

  const roots = legalMoves(pos);
  if (!roots.length) return { move: null, score: 0, depth: 0, nodes: 0 };
  if (roots.length === 1) return { move: roots[0], score: 0, depth: 0, nodes: 0 };

  function quiesce(p, alpha, beta, ply) {
    nodes++;
    const stand = evaluate(p);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 8) return alpha;
    const moves = order(p, pseudo(p, true));
    for (const m of moves) {
      // Skip captures that can't lift the score above alpha.
      if (!m.promo && stand + victimValue(p, m) + 200 < alpha) continue;
      const next = play(p, m);
      if (inCheck(next, p.turn)) continue;
      const score = -quiesce(next, -beta, -alpha, ply + 1);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function search(p, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && Date.now() - t0 > limit) throw new Timeout();
    if (ply > 0) {
      if ((p.half || 0) >= 100 || insufficient(p.board)) return 0;
      if (seen.has(keyOf(p))) return 0; // a repeat: call it a draw
    }
    const check = inCheck(p);
    if (check) depth++;
    if (depth <= 0) return quiesce(p, alpha, beta, 0);
    const key = keyOf(p);
    const hit = table.get(key);
    if (hit && hit.depth >= depth && ply > 0) {
      if (hit.flag === 0) return hit.score;
      if (hit.flag === 1 && hit.score >= beta) return hit.score;
      if (hit.flag === -1 && hit.score <= alpha) return hit.score;
    }
    const moves = order(p, pseudo(p), hit?.move, killers[ply]);
    let best = -Infinity;
    let bestMove = null;
    let legal = 0;
    const a0 = alpha;
    seen.add(key);
    try {
      for (const m of moves) {
        const next = play(p, m);
        if (inCheck(next, p.turn)) continue;
        legal++;
        const score = -search(next, depth - 1, -beta, -alpha, ply + 1);
        if (score > best) {
          best = score;
          bestMove = m;
        }
        if (score > alpha) alpha = score;
        if (alpha >= beta) {
          if (!p.board[m.to]) killers[ply] = [m, killers[ply]?.[0]];
          break;
        }
      }
    } finally {
      seen.delete(key);
    }
    if (!legal) return check ? -MATE + ply : 0;
    table.set(key, { depth, score: best, move: bestMove, flag: best <= a0 ? -1 : best >= beta ? 1 : 0 });
    return best;
  }

  // Score every root move at each depth so the weaker levels can pick
  // among the good ones.
  let scored = roots.map((m) => ({ m, score: 0 }));
  let reached = 0;
  for (let d = 1; d <= deepest; d++) {
    try {
      const next = [];
      let alpha = -Infinity;
      for (const { m } of scored) {
        const after = play(pos, m);
        // The strongest level narrows the window; the others need every score.
        const score = -search(after, d - 1, -Infinity, L.noise ? Infinity : -alpha, 1);
        next.push({ m, score });
        if (score > alpha) alpha = score;
      }
      next.sort((a, b) => b.score - a.score);
      scored = next;
      reached = d;
      if (scored[0].score > MATE - 100) break;
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
    if (Date.now() - t0 > limit * 0.5) break;
  }

  // Weaker levels: some noise on every score, and now and then a slip to
  // a clearly worse (but not losing-at-once) move.
  let pick = scored[0];
  if (L.noise) {
    const noisy = scored.map((x) => ({ ...x, n: x.score + (random() - 0.5) * 2 * L.noise }));
    noisy.sort((a, b) => b.n - a.n);
    pick = noisy[0];
    if (random() < L.slip && scored.length > 2) {
      const ok = scored.filter((x) => x.score > scored[0].score - 400 && x.score > -MATE + 100);
      pick = ok[Math.floor(random() * ok.length)] || pick;
    }
    // Never miss a mate in one, even at the bottom.
    if (scored[0].score > MATE - 10) pick = scored[0];
  }
  return { move: pick.m, score: pick.score, depth: reached, nodes, best: scored[0].m };
}

// The colour a piece belongs to, re-exported for the worker's convenience.
export { colorOf };
