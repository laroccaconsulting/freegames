import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, choose, winningPath, distance, neighbours } from '../games/hex/js/hex.js';
import { mulberry32 } from '../games/hex/core/rng.js';

test('neighbours: six inside, fewer on the edges', () => {
  assert.equal(neighbours(9, 40).length, 6);
  assert.equal(neighbours(9, 0).length, 2);
  assert.equal(neighbours(9, 8).length, 3);
});

test('red wins with a column from top to bottom; blue with a row', () => {
  let s = newGame(5, 1);
  for (let r = 0; r < 5; r++) {
    s = play(s, r * 5 + 2);
    if (r < 4) s = play(s, r * 5 + 4 - (r === 0 ? 0 : 0) - (r % 2));
  }
  assert.equal(s.winner, 1);
  assert.ok(winningPath(s, 1).length >= 5);
  assert.equal(play(s, 0), null, 'no moves after a win');
  let b = newGame(5, 2);
  for (let c = 0; c < 5; c++) {
    b = play(b, 10 + c);
    if (c < 4) b = play(b, c);
  }
  assert.equal(b.winner, 2);
});

test('distance counts the stones still needed', () => {
  const s = newGame(5, 1);
  assert.equal(distance(s.cells, 5, 1), 5);
  const t = play(s, 2);
  assert.equal(distance(t.cells, 5, 1), 4);
});

test('a game always ends with a winner, and the computer plays legal moves', () => {
  const r = mulberry32(3);
  let s = newGame(7, 1);
  while (!s.winner) {
    const i = choose(s, s.turn === 1 ? 'easy' : 'hard', r);
    assert.equal(s.cells[i], 0);
    s = play(s, i);
  }
  assert.ok(s.winner === 1 || s.winner === 2);
});
