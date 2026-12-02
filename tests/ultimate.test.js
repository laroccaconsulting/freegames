import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, legal, choose } from '../games/ultimate/js/ultimate.js';
import { mulberry32 } from '../games/ultimate/core/rng.js';

test('a move sends the rival to the matching board', () => {
  const s = play(newGame(), 4 * 9 + 2); // centre board, top-right square
  assert.equal(s.next, 2);
  assert.ok(legal(s).every((i) => Math.floor(i / 9) === 2));
});

test('three in a row wins a small board; sent to a won board, play anywhere', () => {
  let s = newGame();
  // X takes board 0 with 0,1,2 while O plays in board 0's targets' boards.
  for (const i of [0, 0 * 9 + 3, 3 * 9 + 0 + 1 - 1 + 0]) void i;
  s = { ...s, cells: s.cells.slice() };
  s.cells[0] = 1;
  s.cells[1] = 1;
  s.next = 0;
  const after = play(s, 2);
  assert.equal(after.boards[0], 1);
  const sentHome = play({ ...after, turn: 2, next: -1 }, 9 * 1 + 0); // O plays square 0 of board 1: sends X to board 0 (won)
  assert.equal(sentHome.next, -1);
  assert.ok(legal(sentHome).length > 9);
});

test('computers finish legal games with a result', () => {
  const r = mulberry32(5);
  let s = newGame();
  while (!s.winner) {
    const m = choose(s, s.turn === 1 ? 'medium' : 'easy', r);
    assert.ok(legal(s).includes(m));
    s = play(s, m);
  }
  assert.ok([1, 2, 3].includes(s.winner));
  assert.ok(legal(newGame()).length === 81);
  assert.ok(choose(newGame(), 'hard', r, 300) >= 0);
});
