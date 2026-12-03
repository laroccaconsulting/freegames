import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../games/flipside/js/flipside.js';
import { cartridge } from '../games/flipside/js/challenge.js';
import { mulberry32 } from '../games/flipside/core/rng.js';

const run = (s, seconds, each = () => {}) => {
  for (let t = 0; t < seconds && !s.over; t += 1 / 60) {
    each(s);
    P.step(s, 1 / 60);
    s.events.length = 0;
  }
  return s;
};

test('flipside: an unplayed ball waits on the plunger', () => {
  const s = run(P.newTable(), 3);
  assert.equal(s.balls.length, 1);
  assert.ok(s.balls[0].inLane);
  assert.ok(Math.abs(s.balls[0].y - P.PLUNGER.y) < 3);
});

test('flipside: a launch reaches the playfield, and with no flipping every ball drains', () => {
  const s = P.newTable({ balls: 3 });
  let launches = 0;
  let left = false;
  run(s, 400, (q) => {
    if (q.balls.some((b) => b.inLane && Math.abs(b.vy) < 60 && b.y >= P.PLUNGER.y - 1) && P.launch(q, 0.8)) launches++;
    if (q.balls.some((b) => !b.inLane)) left = true;
  });
  assert.ok(left, 'the ball left the lane');
  assert.ok(s.over, 'the game ended');
  assert.ok(launches >= 3);
  assert.ok(s.score > 0);
});

test('flipside: a raised flipper sends a ball back up the table', () => {
  const s = P.newTable();
  const b = s.balls[0];
  Object.assign(b, { inLane: false, x: 130, y: 540, vx: 0, vy: 50 });
  P.setFlipper(s, 'L', true);
  let top = b.y;
  run(s, 0.6, () => (top = Math.min(top, b.y)));
  assert.ok(top < 400, `reached ${top}`);
});

test('flipside: bumpers kick, targets drop, the saucer holds and lets go', () => {
  const s = P.newTable();
  const b = s.balls[0];
  Object.assign(b, { inLane: false, x: 115, y: 160, vx: 0, vy: 200 });
  run(s, 0.3);
  assert.ok(s.counts.bumper >= 1, 'bumper');
  const t = P.newTable();
  Object.assign(t.balls[0], { inLane: false, x: 80, y: 310, vx: -600, vy: 0 });
  run(t, 0.3);
  assert.ok(t.targets.some(Boolean) || t.counts.targetsAll, 'a target dropped');
  const u = P.newTable();
  Object.assign(u.balls[0], { inLane: false, x: P.SAUCER.x, y: P.SAUCER.y - 20, vx: 0, vy: 0 });
  run(u, 0.3);
  assert.equal(u.counts.saucer, 1);
  assert.ok(u.balls[0].held > 0);
  run(u, 1.5);
  assert.equal(u.balls[0].held, 0);
});

test('flipside: no ball gets stuck for long', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = P.newTable({ balls: 3 });
    const random = mulberry32(seed);
    let still = 0;
    run(s, 240, (q) => {
      P.autoplay(q, random);
      const b = q.balls[0];
      if (b && !b.inLane && !b.held && Math.hypot(b.vx, b.vy) < 5) still++;
      else still = 0;
      assert.ok(still < 300, `seed ${seed}: stuck at ${b?.x}, ${b?.y}`);
    });
  }
});

test('flipside: missions run in order and the last starts multiball', () => {
  const s = P.newTable({ mission: 4 });
  Object.assign(s.balls[0], { inLane: false });
  let multi = false;
  for (let i = 0; i < 2; i++) {
    Object.assign(s.balls[0], { x: P.SAUCER.x, y: P.SAUCER.y - 14, vx: 0, vy: 0, held: 0, free: 0 });
    for (let k = 0; k < 30 && !multi; k++) {
      P.step(s, 1 / 60);
      if (s.events.some((e) => e.type === 'multiball')) multi = true;
      s.events.length = 0;
    }
    run(s, 1.5);
  }
  assert.ok(multi, 'multiball started');
  assert.equal(s.missionsDone, 1);
  assert.equal(P.missionOf(s).id, 'bumpers');
});

test('flipside: cartridge fights can be won by a plain player', () => {
  for (const [id, kind] of Object.entries(cartridge.kinds)) {
    let wins = 0;
    let n = 0;
    for (const r of [1, 5, 10]) {
      for (let seed = 1; seed <= 4; seed++) {
        const spec = kind.make(r, seed);
        assert.ok(kind.describe(spec).length > 5);
        const s = P.newTable({ balls: spec.balls, mission: spec.mission ?? 0 });
        const random = mulberry32(seed * 31 + r);
        run(s, spec.limit, (q) => P.autoplay(q, random));
        n++;
        if (id === 'score' ? s.score >= spec.target : s.missionsDone > 0) wins++;
      }
    }
    assert.ok(wins >= 2 && wins < n, `${id}: the bot won ${wins}/${n}`);
  }
});
