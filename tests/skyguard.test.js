import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, fire, radius, waveSize, GROUND } from '../games/skyguard/js/skyguard.js';

const run = (s, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds && !s.over; t += dt) step(s, dt);
};

test('with no defence the cities fall', () => {
  const s = newGame({ seed: 3 });
  run(s, 400);
  assert.ok(s.over);
  assert.ok(s.cities.every((c) => !c.alive));
});

test('a burst catches a missile that flies into it', () => {
  const s = newGame({ seed: 5 });
  run(s, 3);
  const m = s.missiles[0];
  assert.ok(m, 'a missile is falling');
  // Aim where it will be shortly.
  const lead = 0.6;
  assert.ok(fire(s, m.x + m.vx * lead, m.y + m.vy * lead));
  const before = s.score;
  run(s, 1.5);
  assert.ok(s.score > before, 'it scored');
});

test('waves grow; shots below the cities are refused; bursts swell and fade', () => {
  assert.ok(waveSize(5) > waveSize(1));
  const s = newGame({ seed: 1 });
  assert.equal(fire(s, 100, GROUND), false);
  const b = { age: 0.4, small: false };
  assert.ok(radius(b) > 0);
  assert.equal(radius({ age: 1.1 }), 0);
});
