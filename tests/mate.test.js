import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../games/mate/js/chess.js';
import { generate, LEVELS } from '../games/mate/js/puzzles.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w';

function perft(pos, depth) {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of C.legalMoves(pos)) n += perft(C.play(pos, m), depth - 1);
  return n;
}

test('move counts from the start match the known numbers', () => {
  const pos = C.fromFen(START);
  assert.equal(perft(pos, 1), 20);
  assert.equal(perft(pos, 2), 400);
  assert.equal(perft(pos, 3), 8902);
});

test('fen round-trips; squares are named from White’s side', () => {
  assert.equal(C.toFen(C.fromFen(START)), START);
  assert.equal(C.squareName(0), 'a8');
  assert.equal(C.squareName(63), 'h1');
});

test('pins, checks and promotions', () => {
  // The knight on e2 is pinned to the white king by the rook on e8.
  const pinned = C.fromFen('4r3/8/8/8/8/8/4N3/4K3 w');
  assert.ok(C.legalMoves(pinned).every((m) => C.squareName(m.from) !== 'e2'));
  // A pawn on the seventh promotes four ways.
  const promo = C.fromFen('8/P7/8/8/8/8/8/k1K5 w');
  assert.equal(C.legalMoves(promo).filter((m) => C.squareName(m.from) === 'a7').length, 4);
});

test('mate in one and mate in two are found, and notation reads right', () => {
  // Back-rank mate: Ra8#.
  const back = C.fromFen('6k1/5ppp/8/8/8/8/8/R5K1 w');
  const keys = C.mateMoves(back, 1);
  assert.equal(keys.length, 1);
  assert.equal(C.san(back, keys[0]), 'Ra8#');
  // King and rook: a quiet king move first, then mate.
  const kr = C.fromFen('6k1/8/2B5/6K1/8/4R3/8/8 w');
  assert.ok(!C.forcedMate(kr, 1));
  assert.ok(C.forcedMate(kr, 2));
  // The defence after the quiet move: replies are found, and none escapes.
  const key = C.mateMoves(kr, 2)[0];
  const replies = C.stubbornReplies(C.play(kr, key), 1);
  assert.ok(replies.length > 0);
  for (const r of replies) assert.ok(C.forcedMate(C.play(C.play(kr, key), r), 1));
  assert.ok(!C.forcedMate(kr, 0), 'mate in 0 is never forced');
  // Stalemate is not mate.
  const stale = C.fromFen('k7/2Q5/1K6/8/8/8/8/8 b');
  assert.ok(C.isStalemate(stale));
  assert.ok(!C.isMate(stale));
});

test('generated puzzles: deterministic, a single winning first move, not shorter than promised', () => {
  for (const level of Object.keys(LEVELS)) {
    for (let seed = 1; seed <= (level === 'one' ? 8 : 3); seed++) {
      const p = generate(seed * 31, level);
      assert.deepEqual(generate(seed * 31, level), p);
      const pos = C.fromFen(p.fen);
      assert.equal(pos.turn, 'w');
      assert.ok(!C.inCheck(pos, 'b') && !C.inCheck(pos, 'w'));
      const keys = C.mateMoves(pos, p.depth);
      assert.equal(keys.length, 1, `${level} ${seed}: one key`);
      assert.ok(C.sameMove(keys[0], p.solution));
      if (p.depth > 1) assert.ok(!C.forcedMate(pos, p.depth - 1));
    }
  }
});
