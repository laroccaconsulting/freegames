import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START, fromFen, toFen, pseudo, play, inCheck, legalMoves, status, keyOf, san, insufficient, squareIndex } from '../games/chess/js/chess.js';
import { think, evaluate, LEVELS } from '../games/chess/js/ai.js';
import { oddsFen, endingFen } from '../games/chess/js/setups.js';
import { cartridge } from '../games/chess/js/challenge.js';

function perft(p, d) {
  if (!d) return 1;
  let n = 0;
  for (const m of pseudo(p)) {
    const q = play(p, m);
    if (!inCheck(q, p.turn)) n += perft(q, d - 1);
  }
  return n;
}
const find = (pos, from, to, promo) => legalMoves(pos).find((m) => m.from === squareIndex(from) && m.to === squareIndex(to) && (!promo || m.promo === promo));

test('move counts match the known totals (castling, en passant, promotion)', () => {
  assert.equal(perft(fromFen(START), 3), 8902);
  assert.equal(perft(fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862);
  assert.equal(perft(fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 4), 43238);
  assert.equal(perft(fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 3), 9467);
});

test('FEN goes both ways', () => {
  for (const f of [START, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3']) {
    assert.equal(toFen(fromFen(f)), f);
  }
});

test('castling moves the rook and loses the rights; en passant removes the pawn', () => {
  let p = fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const oo = find(p, 'e1', 'g1');
  assert.equal(oo.castle, 'K');
  assert.equal(san(p, oo), 'O-O');
  p = play(p, oo);
  assert.equal(p.board[squareIndex('f1')], 'R');
  assert.equal(p.board[squareIndex('h1')], '');
  assert.equal(p.castle, 'kq');
  p = play(p, find(p, 'a8', 'a1'));
  assert.equal(p.castle, 'k', 'the rook leaving a8 loses q');

  let e = fromFen('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const ep = find(e, 'e5', 'f6');
  assert.ok(ep.ep);
  assert.equal(san(e, ep), 'exf6');
  e = play(e, ep);
  assert.equal(e.board[squareIndex('f5')], '');
  assert.equal(e.board[squareIndex('f6')], 'P');
});

test('no castling through check or out of check', () => {
  const p = fromFen('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1');
  assert.ok(!find(p, 'e1', 'g1'), 'f1 is attacked... by the rook on f2');
  assert.ok(find(p, 'e1', 'c1'));
  const q = fromFen('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1');
  assert.ok(!find(q, 'e1', 'c1') && !find(q, 'e1', 'g1'));
});

test('game ends: mate, stalemate, too little, fifty moves, repetition', () => {
  assert.deepEqual(status(fromFen('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')), { result: '1-0', reason: 'checkmate' });
  assert.equal(status(fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).reason, 'stalemate');
  assert.equal(status(fromFen('7k/8/6K1/8/8/8/8/2B5 b - - 0 1')).reason, 'material');
  assert.ok(insufficient(fromFen('7k/8/3b2K1/8/8/8/8/2B5 b - - 0 1').board), 'bishops on one colour');
  assert.ok(!insufficient(fromFen('7k/8/2b3K1/8/8/8/8/2B5 b - - 0 1').board));
  assert.equal(status(fromFen('7k/8/6K1/8/8/8/8/R7 b - - 100 80')).reason, 'fifty');
  let p = fromFen('7k/8/6K1/8/8/8/8/R7 b - - 0 1');
  const keys = [keyOf(p)];
  for (const [a, b] of [['h8', 'g8'], ['a1', 'a2'], ['g8', 'h8'], ['a2', 'a1'], ['h8', 'g8'], ['a1', 'a2'], ['g8', 'h8'], ['a2', 'a1']]) {
    p = play(p, find(p, a, b));
    keys.push(keyOf(p));
  }
  assert.equal(status(p, keys).reason, 'repetition');
});

test('the computer takes a free queen, finds mate in one and saves its queen', () => {
  const free = fromFen('rnb1kbnr/pppp1ppp/8/4p1q1/3P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 0 1');
  const r = think(free, { level: 4 });
  assert.equal(r.move.to, squareIndex('g5'));
  const m1 = fromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  for (const level of [1, 3, 6]) assert.equal(think(m1, { level }).move.to, squareIndex('d8'), `level ${level}`);
  // Black's queen on d5 is attacked by a pawn; it should leave.
  const hit = fromFen('rnb1kbnr/pppp1ppp/8/3q4/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3');
  const r3 = think(hit, { level: 4 });
  assert.equal(r3.move.from, squareIndex('d5'));
  assert.ok(r3.score > -300);
});

test('the evaluation sees material from the side to move', () => {
  const up = fromFen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1');
  assert.ok(evaluate(up) > 800);
  assert.ok(evaluate({ ...up, turn: 'b' }) < -800);
  assert.equal(LEVELS.length, 6);
});

test('levels play legal moves through a whole game', () => {
  let p = fromFen(START);
  const keys = [keyOf(p)];
  for (let ply = 0; ply < 60 && !status(p, keys); ply++) {
    const r = think(p, { level: ply % 2 ? 1 : 2, seed: ply + 1, history: keys, ms: 80 });
    assert.ok(legalMoves(p).some((m) => m.from === r.move.from && m.to === r.move.to));
    p = play(p, r.move);
    keys.push(keyOf(p));
  }
});

test('odds and endgame setups are fair', () => {
  const odds = fromFen(oddsFen(['q', 'r']));
  assert.equal(odds.board[3], '');
  assert.equal(odds.board[0], '');
  assert.ok(!odds.castle.includes('q'));
  for (let seed = 1; seed <= 40; seed++) {
    for (const pieces of [['Q'], ['R'], ['B', 'B'], ['R', 'R']]) {
      const p = fromFen(endingFen(pieces, seed));
      assert.ok(!inCheck(p, 'b') && !inCheck(p, 'w'));
      assert.ok(legalMoves(p).length > 0);
      assert.equal(status(p), null);
      assert.equal(p.board.filter(Boolean).length, 2 + pieces.length);
    }
  }
});

test('King and queen beat a lone king with the computer on both sides', () => {
  let p = fromFen(endingFen(['Q'], 7));
  const keys = [keyOf(p)];
  let s = null;
  for (let ply = 0; ply < 120 && !(s = status(p, keys)); ply++) {
    p = play(p, think(p, { level: 6, ms: 150, history: keys }).move);
    keys.push(keyOf(p));
  }
  assert.equal(s?.reason, 'checkmate');
});

test('the cartridge makes fights at every rank', () => {
  for (const [name, kind] of Object.entries(cartridge.kinds)) {
    for (let rank = 1; rank <= 10; rank++) {
      const spec = kind.make(rank, 500 + rank);
      assert.equal(spec.game, 'chess');
      assert.equal(spec.kind, name);
      assert.ok(spec.limit > 0 && spec.level >= 1 && spec.level <= 6);
      assert.equal(fromFen(spec.fen).turn, 'w');
      assert.ok(kind.describe(spec).length > 3);
      assert.ok(kind.assist.apply(spec).fen);
    }
  }
});
