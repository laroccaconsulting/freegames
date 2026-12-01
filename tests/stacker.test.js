import { test } from 'node:test';
import assert from 'node:assert/strict';
import { W, START_W, PERFECT, newTower, step, drop, speedAt } from '../games/stacker/js/stacker.js';

// Slide until the block sits right over the top layer (within `off`), then drop.
function dropAt(s, off = 0) {
  const top = s.layers[s.layers.length - 1];
  for (let i = 0; i < 20000; i++) {
    if (Math.abs(s.cur.x - (top.x + off)) < s.cur.speed / 1000) break;
    step(s, 1 / 1000);
  }
  return drop(s);
}

test('a perfect drop keeps the width; a sloppy one cuts the overhang', () => {
  const s = newTower();
  const r = dropAt(s, 0);
  assert.ok(r.perfect);
  assert.equal(s.layers[1].w, START_W);
  const r2 = dropAt(s, 20);
  assert.ok(!r2.perfect);
  assert.ok(Math.abs(s.layers[2].w - (START_W - 20)) < 1);
  assert.ok(r2.cut && Math.abs(r2.cut.w - 20) < 1);
  assert.equal(s.score, 2);
});

test('three perfect drops in a row grow the block back', () => {
  const s = newTower();
  dropAt(s, 30);
  const narrow = s.layers[1].w;
  dropAt(s, 0);
  dropAt(s, 0);
  const r = dropAt(s, 0);
  assert.ok(r.grew);
  assert.ok(s.layers[4].w > narrow);
  assert.ok(s.layers[4].w <= START_W);
});

test('missing the tower ends the game; speed rises with height', () => {
  const s = newTower();
  const r = dropAt(s, -(START_W + 5));
  assert.ok(r.miss);
  assert.ok(s.over);
  assert.equal(drop(s), null);
  assert.ok(speedAt(30) > speedAt(0));
  assert.ok(PERFECT > 0 && W > START_W);
});

test('the block bounces and stays near the screen', () => {
  const s = newTower();
  for (let i = 0; i < 5000; i++) {
    step(s, 1 / 120);
    assert.ok(s.cur.x > -s.cur.w && s.cur.x < W);
  }
});
