import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, pass, score, choose, legal, KOMI } from '../games/go/js/go.js';
import { mulberry32 } from '../games/go/core/rng.js';

const at = (n, r, c) => r * n + c;

test('a stone with no liberties is captured; suicide is illegal', () => {
  let s = newGame(5);
  // Black surrounds a white stone at (1,1).
  s = play(s, at(5, 0, 1)); // B
  s = play(s, at(5, 1, 1)); // W
  s = play(s, at(5, 1, 0)); // B
  s = pass(s); // W
  s = play(s, at(5, 1, 2)); // B
  s = pass(s);
  s = play(s, at(5, 2, 1)); // B captures
  assert.equal(s.board[at(5, 1, 1)], 0);
  assert.equal(s.captures[1], 1);
  // White can't play into the hole it would have no liberties in.
  assert.equal(play(s, at(5, 1, 1)), null);
});

test('ko: the single stone can’t be retaken at once', () => {
  let s = newGame(5);
  // Set up a ko shape by placing stones directly.
  s = { ...s, board: s.board.slice() };
  const B = [at(5, 0, 1), at(5, 1, 0), at(5, 2, 1)];
  const W = [at(5, 0, 2), at(5, 2, 2), at(5, 1, 3), at(5, 1, 1)];
  for (const i of B) s.board[i] = 1;
  for (const i of W) s.board[i] = 2;
  s.turn = 1;
  const take = play(s, at(5, 1, 2)); // Black takes the white stone at (1,1)
  assert.equal(take.board[at(5, 1, 1)], 0);
  assert.equal(take.ko, at(5, 1, 1));
  assert.equal(play(take, at(5, 1, 1)), null, 'White may not retake straight away');
});

test('area score with komi; two passes end it; computers play legal moves', () => {
  const s0 = newGame(5);
  const sc = score(s0);
  assert.equal(sc.margin, -KOMI);
  assert.ok(pass(pass(s0)).over);
  let s = newGame(7);
  const r = mulberry32(3);
  for (let m = 0; m < 120 && !s.over; m++) {
    const i = choose(s, s.turn === 1 ? 'medium' : 'easy', r);
    if (i >= 0) assert.ok(legal(s).includes(i));
    s = i < 0 ? pass(s) : play(s, i);
  }
  assert.ok(s.moves.length > 10);
});
