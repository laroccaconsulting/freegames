import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, move, solve, solved, SIZES } from '../games/warehouse/js/warehouse.js';

test('levels are seeded, solvable, and par is the fewest pushes', () => {
  for (const size of ['small', 'medium']) {
    const lv = generate(17, size);
    assert.deepEqual(generate(17, size), lv);
    assert.equal(lv.boxes.length, SIZES[size].boxes);
    assert.equal(lv.goals.length, SIZES[size].boxes);
    assert.ok(lv.par > 0);
    assert.equal(solve(lv, { player: lv.start, boxes: lv.boxes }), lv.par);
  }
});

test('push, never pull; walls and other crates block', () => {
  const lv = { w: 5, h: 3, walls: [1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1], goals: [8] };
  const pos = { player: 6, boxes: [7] };
  const r = move(lv, pos, 1); // push right
  assert.ok(r.pushed);
  assert.deepEqual(r.pos.boxes, [8]);
  assert.ok(solved(lv, r.pos));
  assert.equal(move(lv, r.pos, 1), null, 'crate against the wall');
  const back = move(lv, r.pos, 3);
  assert.ok(back && !back.pushed, 'walking away leaves the crate');
});
