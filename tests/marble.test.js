import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCourse, newRun, step, solve, finalTime, starsFor, difficultyOf, T, WALKABLE } from '../games/marble/js/marble.js';

// A simple driver: aim a couple of tiles ahead along the solver's path, hold
// a steady speed, and jump at the edge of a hole.
export function drive(course, { speed = 170, maxTime = 200 } = {}) {
  const s = newRun(course);
  const path = course.path.map(([r, c]) => ({ x: (c + 0.5) * T, y: (r + 0.5) * T }));
  let i = 0;
  for (let k = 0; k < maxTime * 60 && !s.done; k++) {
    if (s.falling > 0) {
      step(s, 1 / 60, {});
      // Back at a checkpoint: find our place again.
      if (s.falling <= 0) i = path.reduce((b, p, j) => (Math.hypot(p.x - s.x, p.y - s.y) < Math.hypot(path[b].x - s.x, path[b].y - s.y) ? j : b), 0);
      continue;
    }
    while (i < path.length - 1 && Math.hypot(path[i].x - s.x, path[i].y - s.y) < T * 0.6) i++;
    const tgt = path[Math.min(path.length - 1, i)];
    const dx = tgt.x - s.x;
    const dy = tgt.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const jumpNext = i > 0 && Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) > T * 1.5;
    const want = jumpNext ? 230 : speed;
    const ix = ((dx / d) * want - s.vx) / 120;
    const iy = ((dy / d) * want - s.vy) / 120;
    const prev = path[i - 1];
    const jump = jumpNext && prev && Math.hypot(prev.x - s.x, prev.y - s.y) < T * 0.45 && s.z === 0;
    step(s, 1 / 60, { x: Math.max(-1, Math.min(1, ix)), y: Math.max(-1, Math.min(1, iy)), jump });
  }
  return s;
}

test('every course can be finished: the solver finds a way at every difficulty', () => {
  for (let d = 1; d <= 10; d++) {
    for (let seed = 1; seed <= 40; seed++) {
      const c = makeCourse(seed, d);
      assert.ok(c.path, `seed ${seed} difficulty ${d}`);
      assert.ok(c.par > 5);
      for (const [r, col] of c.path) assert.ok(WALKABLE.has(c.tiles[r][col]));
    }
  }
  assert.deepEqual(makeCourse(9, 4), makeCourse(9, 4), 'same seed, same course');
  assert.equal(difficultyOf(1), 1);
  assert.equal(difficultyOf(100), 10);
});

test('a careful driver rolls home on most courses', () => {
  let home = 0;
  let n = 0;
  for (const d of [1, 3, 5, 8]) {
    for (let seed = 1; seed <= 6; seed++) {
      const c = makeCourse(seed * 17, d);
      const s = drive(c);
      n++;
      if (s.done) home++;
    }
  }
  assert.ok(home / n >= 0.75, `${home} of ${n}`);
});

test('falling sends you back to a checkpoint; gems take time off; stars from par', () => {
  const c = makeCourse(3, 1);
  const s = newRun(c);
  // Roll straight off the side of the start pad.
  for (let k = 0; k < 120 && !s.falls; k++) step(s, 1 / 60, { x: 1, y: 0 });
  assert.equal(s.falls, 1);
  for (let k = 0; k < 90; k++) step(s, 1 / 60, {});
  assert.equal(s.x, c.start.x);
  assert.equal(s.falling <= 0, true);
  s.gems = s.gems.map(() => true);
  s.time = 20;
  assert.equal(finalTime(s), 20 - c.gems.length);
  assert.equal(starsFor(c, c.par), 3);
  assert.equal(starsFor(c, c.par * 2), 1);
  assert.ok(solve(c));
});
