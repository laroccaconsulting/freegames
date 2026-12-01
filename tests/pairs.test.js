import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, flip, close, done, SIZES, par } from '../games/pairs/js/pairs.js';
import { FACES } from '../games/pairs/js/faces.js';

test('every face appears exactly twice; boards are seeded', () => {
  for (const size of Object.keys(SIZES)) {
    const s = newGame(5, size);
    const counts = {};
    for (const f of s.faces) counts[f] = (counts[f] || 0) + 1;
    assert.ok(Object.values(counts).every((n) => n === 2), size);
    assert.ok(s.faces.every((f) => FACES[f]), 'a drawn face for every symbol');
  }
  assert.deepEqual(newGame(5).faces, newGame(5).faces);
});

test('a perfect memory clears the board; a seen miss counts', () => {
  const s = newGame(3, 'small');
  const where = {};
  s.faces.forEach((f, i) => (where[f] ||= []).push(i));
  // Miss twice on known cards first.
  const [a, b] = Object.values(where);
  flip(s, a[0]);
  assert.equal(flip(s, b[0]), 'miss');
  close(s);
  flip(s, a[0]);
  assert.equal(flip(s, b[0]), 'miss');
  assert.equal(s.misses, 1);
  close(s);
  for (const [x, y] of Object.values(where)) {
    flip(s, x);
    assert.equal(flip(s, y), 'match');
  }
  assert.ok(done(s));
  assert.ok(par(s) >= 6);
});
