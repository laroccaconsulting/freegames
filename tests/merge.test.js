import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, move, canMove, maxTile } from '../games/merge/js/merge.js';

const board = (vals) => ({ n: 4, tiles: vals.flatMap((v, i) => (v ? [{ id: i + 1, v, i }] : [])), next: 100, score: 0, seed: 1, spawns: 0, over: false, best: 2 });
const values = (s) => {
  const out = new Array(16).fill(0);
  for (const t of s.tiles) out[t.i] = t.v;
  return out;
};

test('equal tiles merge once per move, towards the slide', () => {
  const s = board([2, 2, 2, 2, 4, 0, 4, 8, 0, 0, 0, 0, 0, 0, 0, 0]);
  const r = move(s, 3); // left
  assert.ok(r.moved);
  const v = values(s);
  assert.equal(v[0], 4);
  assert.equal(v[1], 4);
  assert.equal(v[4], 8);
  assert.equal(v[5], 8);
  assert.equal(s.score, 16);
  assert.equal(s.tiles.length, 4 + 1, 'two tiles in each row, plus one new');
});

test('a move that changes nothing spawns nothing; a full locked board is over', () => {
  const s = board([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]);
  assert.ok(!canMove(s));
  assert.equal(move(s, 0).moved, false);
  const g = newGame(9);
  assert.equal(g.tiles.length, 2);
  assert.deepEqual(newGame(9).tiles, g.tiles, 'seeded');
  for (let k = 0; k < 400 && !g.over; k++) move(g, k % 4);
  assert.ok(maxTile(g) >= 16);
});
