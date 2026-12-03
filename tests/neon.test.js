import { test } from 'node:test';
import assert from 'node:assert/strict';
import { W, H, newGame, step, bomb, multOf, streamsOf, KINDS } from '../games/neon/js/neon.js';

// Fly in a slow circle; aim is automatic.
const circle = (s) => ({ move: { x: Math.cos(s.t), y: Math.sin(s.t) }, aim: null });

test('the arena fills up over time and new kinds of enemy arrive', () => {
  const s = newGame({ seed: 3, lives: 99 });
  const seen = new Set();
  for (let i = 0; i < 120 * 70 && !s.over; i++) {
    step(s, 1 / 120, circle(s));
    for (const e of s.enemies) seen.add(e.kind);
    assert.ok(s.ship === null || (s.ship.x >= 0 && s.ship.x <= W && s.ship.y >= 0 && s.ship.y <= H));
  }
  for (const k of ['drift', 'seek', 'split', 'dodge']) assert.ok(seen.has(k), k);
  assert.ok(s.kills > 20, 'auto-aim kills things');
  assert.ok(s.score > 0);
});

test('same seed and inputs, same game', () => {
  const run = () => {
    const s = newGame({ seed: 11 });
    for (let i = 0; i < 2400; i++) step(s, 1 / 60, circle(s));
    return [s.score, s.kills, s.lives, s.sparks];
  };
  assert.deepEqual(run(), run());
});

test('sparks raise the multiplier and add guns; a bomb clears the arena', () => {
  const s = newGame({ seed: 5 });
  assert.equal(multOf(s), 1);
  assert.equal(streamsOf(s), 2);
  s.sparks = 60;
  assert.ok(multOf(s) > 5);
  assert.equal(streamsOf(s), 3);
  s.sparks = 1000;
  assert.equal(multOf(s), 20);
  assert.equal(streamsOf(s), 4);
  for (let i = 0; i < 600; i++) step(s, 1 / 60, { move: { x: 0, y: 0 } });
  const before = s.enemies.length;
  assert.ok(before > 0);
  assert.ok(bomb(s));
  assert.equal(s.enemies.length, 0);
  assert.equal(s.bombs, 2);
  assert.ok(Object.keys(KINDS).length >= 6);
});

test('standing still in a crowd costs lives, and the game ends', () => {
  const s = newGame({ seed: 2, lives: 2, pace: 3 });
  for (let i = 0; i < 60 * 300 && !s.over; i++) step(s, 1 / 60, { move: { x: 0, y: 0 }, aim: 0 });
  assert.ok(s.over);
  assert.equal(s.lives, 0);
});
