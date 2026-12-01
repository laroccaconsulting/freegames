import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sequence, newGame, press, expected, beat } from '../games/echo/js/echo.js';

test('sequences are seeded, use every pad, never three alike in a row', () => {
  const a = sequence(5, 4, 300);
  assert.deepEqual(a, sequence(5, 4, 300));
  assert.notDeepEqual(a, sequence(6, 4, 300));
  assert.equal(new Set(a).size, 4);
  for (let k = 2; k < a.length; k++) assert.ok(!(a[k] === a[k - 1] && a[k] === a[k - 2]));
});

test('playing back each round grows the sequence; a wrong pad ends it', () => {
  const s = newGame({ seed: 9, pads: 6 });
  for (let round = 1; round <= 5; round++) {
    for (let k = 0; k < round - 1; k++) assert.equal(press(s, expected(s)), 'good');
    assert.equal(press(s, expected(s)), 'round');
  }
  assert.equal(s.score, 5);
  assert.equal(press(s, (expected(s) + 1) % 6), 'wrong');
  assert.ok(s.over);
  assert.equal(press(s, 0), null);
});

test('backwards mode wants the last pad first; the beat quickens', () => {
  const s = newGame({ seed: 2, pads: 4, reverse: true, start: 3 });
  assert.equal(expected(s), s.seq[2]);
  press(s, s.seq[2]);
  assert.equal(expected(s), s.seq[1]);
  assert.ok(beat(20) < beat(1));
});
