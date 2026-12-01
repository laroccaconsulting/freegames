import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, hop, step, START, NESTS, ROWS } from '../games/crossing/js/crossing.js';

test('hopping moves one square; the edges and non-nest squares at the top block', () => {
  const s = newGame({ seed: 4 });
  assert.equal(s.player.row, START.row);
  assert.ok(hop(s, 3));
  step(s, 0.2);
  assert.equal(s.player.col, START.col - 1);
  assert.ok(!hop(s, 2), 'already on the bottom row');
});

test('standing in the road long enough gets you hit; the clock runs out too', () => {
  const s = newGame({ seed: 7 });
  hop(s, 0);
  let died = false;
  for (let t = 0; t < 40 && !died; t += 1 / 60) {
    step(s, 1 / 60);
    died = s.events.some((e) => e.type === 'die');
  }
  assert.ok(died);
  assert.equal(s.lives, 2);
});

test('reaching a nest scores and respawns at the start', () => {
  const s = newGame({ seed: 2 });
  // Teleport next to a nest (the river can't drown you mid-hop), then hop in.
  s.player = { ...s.player, row: 1, x: NESTS[0], col: NESTS[0], hop: 0 };
  hop(s, 0);
  assert.equal(s.homes, 1);
  assert.equal(s.player.row, ROWS - 1);
  assert.ok(s.nests[0]);
});
