import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../games/kitchen/js/kitchen.js';

test('every recipe makes its steps at every difficulty, the same for the same seed', () => {
  for (const r of K.RECIPES) {
    for (let d = 1; d <= 10; d++) {
      const steps = K.makeRecipe(r.id, d, 5);
      assert.equal(steps.length, r.steps.length);
      for (const st of steps) {
        assert.ok(K.VERBS[st.type], st.type);
        assert.ok(st.limit > 0);
      }
    }
    assert.deepEqual(K.makeRecipe(r.id, 4, 9), K.makeRecipe(r.id, 4, 9));
  }
  assert.equal(new Set(K.RECIPES.map((r) => r.id)).size, K.RECIPES.length);
});

test('chop: cuts on the lines score full marks, misses and extra cuts cost', () => {
  const st = K.makeStep('chop', { food: 'carrot' }, 3, 1);
  assert.equal(K.chopScore(st, st.marks), 1);
  assert.ok(K.chopScore(st, st.marks.map((m) => m + st.tol)) < 0.8);
  assert.ok(K.chopScore(st, [...st.marks, 60, 300]) < 1);
  assert.ok(K.chopScore(st, st.marks.slice(1)) < 1);
  assert.equal(K.chopScore(st, []), 0);
});

test('stir: steady circles count as turns and score well', () => {
  const st = K.makeStep('stir', {}, 1, 1);
  const pts = [];
  for (let a = 0; a <= Math.PI * 2 * st.turns + 0.01; a += 0.1) pts.push({ x: 180 + Math.cos(a) * 80, y: 220 + Math.sin(a) * 80 });
  assert.ok(Math.abs(K.turnsFrom(pts, 180, 220) - st.turns) < 0.05);
  assert.ok(K.stirScore(st, pts, 180, 220) > 0.97);
  const wobbly = pts.map((p, i) => ({ x: 180 + (p.x - 180) * (i % 2 ? 0.4 : 1), y: 220 + (p.y - 220) * (i % 2 ? 0.4 : 1) }));
  assert.ok(K.stirScore(st, wobbly, 180, 220) < 0.9);
});

test('pour, crack, flip, oven: closer is better, overflow and burning fail', () => {
  const pour = K.makeStep('pour', {}, 5, 2);
  assert.equal(K.pourScore(pour, pour.target), 1);
  assert.equal(K.pourScore(pour, 1.1), 0);
  assert.ok(K.pourLevel(pour, 2) > K.pourLevel(pour, 1) * 2, 'it speeds up');
  assert.equal(K.crackScore(180), 1);
  assert.equal(K.crackScore(180 + K.EGG_SWING), 0);
  const flip = K.makeStep('flip', {}, 5, 3);
  assert.equal(K.flipScore(K.doneness(flip, flip.cook)), 1);
  assert.equal(K.flipScore(K.doneness(flip, flip.cook * 2)), 0);
  const oven = K.makeStep('oven', {}, 5, 4);
  assert.equal(K.ovenScore(oven, oven.centre), 1);
  assert.ok(K.ovenScore(oven, oven.centre + 0.4) < 0.1);
  for (let t = 0; t < 5; t += 0.13) assert.ok(K.needleAt(oven, t) >= 0 && K.needleAt(oven, t) <= 1);
});

test('sprinkle and spread: even cover scores well; spills and heaps cost', () => {
  const st = K.makeStep('sprinkle', { spice: 'salt', base: 'soup' }, 3, 5);
  const cells = K.dishCells();
  for (const c of cells) c.n = 2;
  assert.ok(K.coverageScore(st, cells, 0, cells.length) >= 1);
  assert.ok(K.coverageScore(st, cells, cells.length, cells.length) < 0.7, 'half spilled');
  for (const c of cells) c.n = 20;
  assert.ok(K.coverageScore(st, cells, 0, 100) < 0.5, 'far too salty');
  const empty = K.dishCells();
  assert.ok(K.dab(empty, K.DISH.x, K.DISH.y));
  assert.ok(!K.dab(empty, 0, 0));
});

test('place and slice: on the spots, equal pieces through the middle', () => {
  const place = K.makeStep('place', { items: 'pizza' }, 5, 6);
  assert.ok(place.spots.length >= 5);
  assert.equal(K.placeScore(place, place.spots), 1);
  assert.ok(K.placeScore(place, place.spots.map((p) => ({ x: p.x + 60, y: p.y }))) < 0.3);
  const slice = K.makeStep('slice', { pieces: 6, base: 'pizza' }, 5, 7);
  const { x, y } = K.DISH;
  const even = [0, 1, 2].map((k) => {
    const a = (k * Math.PI) / 3;
    return { x1: x - Math.cos(a) * 120, y1: y - Math.sin(a) * 120, x2: x + Math.cos(a) * 120, y2: y + Math.sin(a) * 120 };
  });
  assert.ok(K.sliceScore(slice, even) > 0.99);
  const lopsided = [0, 0.3, 0.6].map((a) => ({ x1: x - Math.cos(a) * 120, y1: y - Math.sin(a) * 120 + 40, x2: x + Math.cos(a) * 120, y2: y + Math.sin(a) * 120 + 40 }));
  assert.ok(K.sliceScore(slice, lopsided) < 0.3);
});

test('dish totals and medals', () => {
  assert.equal(K.total([1, 1, 0.5, 0.5]), 75);
  assert.equal(K.medalFor(95).id, 'gold');
  assert.equal(K.medalFor(80).id, 'silver');
  assert.equal(K.medalFor(60).id, 'bronze');
  assert.equal(K.medalFor(40), null);
  assert.equal(K.ratingFor(1), 'Perfect!');
});
