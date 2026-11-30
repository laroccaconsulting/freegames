// Puzzle making: random positions, kept only when the solver proves a
// forced mate with exactly one winning first move. Pure (no DOM).
//
// A puzzle is { fen, depth, solution: { from, to, promo }, seed }. White is
// always to move (the board is shown from White's side).

import { mulberry32 } from '../core/rng.js';
import { attacked, inCheck, mateMoves, forcedMate, legalMoves, toFen, isMate, play } from './chess.js';

// Difficulty settings: how deep the mate, and what each side has.
export const LEVELS = {
  one: { name: 'Mate in 1', depth: 1, white: [1, 3], black: [1, 3] },
  two: { name: 'Mate in 2', depth: 2, white: [1, 2], black: [0, 2] },
  hard: { name: 'Mate in 2, crowded', depth: 2, white: [2, 3], black: [2, 4] },
};

const WHITE_POOL = 'QRRBBNNPPP';
const BLACK_POOL = 'pppnbrq';

function randomPosition(random, level) {
  const board = new Array(64).fill('');
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = ([lo, hi]) => lo + Math.floor(random() * (hi - lo + 1));
  // The black king usually near an edge, where mates live.
  const edge = random() < 0.75;
  const bk = edge ? pick([...Array(64).keys()].filter((i) => i < 16 || i % 8 === 0 || i % 8 === 7)) : Math.floor(random() * 64);
  board[bk] = 'k';
  const near = (i, d) => Math.max(Math.abs((i % 8) - (bk % 8)), Math.abs(Math.floor(i / 8) - Math.floor(bk / 8))) <= d;
  const empty = (filter) => {
    const free = [...Array(64).keys()].filter((i) => !board[i] && filter(i));
    return free.length ? pick(free) : -1;
  };
  const wk = empty((i) => !near(i, 1));
  board[wk] = 'K';
  const place = (p, closeTo) => {
    const pawn = p.toLowerCase() === 'p';
    const i = empty((j) => (!pawn || (j >= 8 && j < 56)) && (!closeTo || near(j, 4)));
    if (i >= 0) board[i] = p;
  };
  for (let k = between(level.white); k > 0; k--) place(pick(WHITE_POOL), random() < 0.7);
  for (let k = between(level.black); k > 0; k--) place(pick(BLACK_POOL), random() < 0.6);
  return { board, turn: 'w' };
}

function acceptable(pos) {
  if (inCheck(pos, 'b')) return false; // the side not to move can't be in check
  if (inCheck(pos, 'w')) return false; // and puzzles start calmly
  if (!legalMoves({ ...pos, turn: 'b' }).length) return false; // no stalemated defender
  return true;
}

// The puzzle for a seed at a level: deterministic, so a seed is a puzzle.
export function generate(seed, levelId = 'one') {
  const level = LEVELS[levelId] || LEVELS.one;
  const random = mulberry32(seed);
  for (let t = 0; t < 20000; t++) {
    const pos = randomPosition(random, level);
    if (!acceptable(pos)) continue;
    if (level.depth > 1 && forcedMate(pos, level.depth - 1)) continue; // not shorter than promised
    const keys = mateMoves(pos, level.depth, 2);
    if (keys.length !== 1) continue;
    // A first move that is check on a bare king is too easy for mate in 2.
    if (level.depth > 1 && inCheck(play(pos, keys[0]), 'b') && legalMoves(play(pos, keys[0])).length <= 1) continue;
    return { fen: toFen(pos), depth: level.depth, level: levelId, solution: keys[0], seed, tries: t + 1 };
  }
  throw new Error('no puzzle');
}

export { isMate, attacked };
