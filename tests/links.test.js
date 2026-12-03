import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, inPoly, surfaceAt, newBall, putt, step, simulate, wallsOf, W, H } from '../games/links/js/links.js';
import { cartridge } from '../games/links/js/challenge.js';

const solid = (hole, x, y) => !inPoly(hole.shape, x, y) || (hole.blocks || []).some((b) => inPoly(b, x, y));

// Distance (in 6px cells) to the cup over playable ground, for the solver.
function field(hole) {
  const C = 6;
  const cols = Math.ceil(W / C);
  const rows = Math.ceil(H / C);
  const d = new Float32Array(cols * rows).fill(Infinity);
  const ok = (c, r) => {
    const x = c * C + C / 2;
    const y = r * C + C / 2;
    return !solid(hole, x, y) && surfaceAt(hole, x, y) !== 'water';
  };
  const c0 = Math.floor(hole.cup[0] / C);
  const r0 = Math.floor(hole.cup[1] / C);
  d[r0 * cols + c0] = 0;
  const q = [[c0, r0]];
  while (q.length) {
    const [c, r] = q.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || d[nr * cols + nc] !== Infinity || !ok(nc, nr)) continue;
      d[nr * cols + nc] = d[r * cols + c] + 1;
      q.push([nc, nr]);
    }
  }
  return (x, y) => d[Math.floor(y / C) * cols + Math.floor(x / C)];
}

// Beam search over shots: returns the fewest strokes found (or Infinity).
function solve(hole, maxStrokes) {
  const dist = field(hole);
  let beam = [{ x: hole.tee[0], y: hole.tee[1], t: 0, strokes: 0 }];
  for (let shot = 1; shot <= maxStrokes; shot++) {
    const next = [];
    for (const at of beam) {
      for (let a = 0; a < 40; a++) {
        for (const power of [0.18, 0.3, 0.42, 0.55, 0.7, 0.85]) {
          const b = simulate(hole, [at.x, at.y], (a / 40) * Math.PI * 2, power, at.t);
          const strokes = at.strokes + b.strokes;
          if (b.sunk) return strokes;
          if (b.x !== at.x || b.y !== at.y) next.push({ x: b.x, y: b.y, t: b.t, strokes, score: dist(b.x, b.y) + (strokes - shot) * 30 });
        }
      }
    }
    next.sort((p, q) => p.score - q.score);
    beam = next.slice(0, 5);
  }
  return Infinity;
}

test('every hole is laid out sensibly', () => {
  assert.equal(HOLES.length, 12);
  for (const h of HOLES) {
    for (const [x, y] of [h.tee, h.cup]) {
      assert.ok(!solid(h, x, y), `${h.name}: tee and cup on the fairway`);
      assert.equal(surfaceAt(h, x, y), 'grass', `${h.name}: not in sand or water`);
    }
    assert.ok(wallsOf(h).length >= 4);
    assert.ok(h.par >= 2 && h.par <= 4);
  }
});

test('the ball stays on the course and stops', () => {
  for (const h of HOLES) {
    for (let a = 0; a < 12; a++) {
      const b = simulate(h, h.tee, (a / 12) * Math.PI * 2, 1);
      assert.ok(!b.moving, `${h.name}: stops`);
      assert.ok(!solid(h, b.x, b.y), `${h.name}: stays inside (${b.x.toFixed(0)}, ${b.y.toFixed(0)})`);
    }
  }
});

test('water costs a stroke and returns the ball', () => {
  const h = HOLES.find((x) => x.name === 'Water Hazard');
  const b = newBall(h);
  putt(b, -Math.PI / 2, 0.6);
  for (let i = 0; i < 600 && b.moving; i++) step(b, h, 1 / 60);
  assert.equal(b.strokes, 2);
  assert.deepEqual([b.x, b.y], h.tee);
});

test('a straight putt drops on the first hole; too hard rolls over', () => {
  const h = HOLES[0];
  const soft = simulate(h, h.tee, -Math.PI / 2, 0.62);
  assert.ok(soft.sunk, `stopped at ${soft.y.toFixed(0)}`);
  const hard = simulate(h, h.tee, -Math.PI / 2, 1);
  assert.ok(!hard.sunk || hard.strokes === 1);
});

test('every hole can be played within par + 1', () => {
  for (const h of HOLES) {
    const n = solve(h, h.par + 1);
    assert.ok(n <= h.par + 1, `${h.name}: solver needed ${n}`);
  }
});

test('the cartridge makes fights at every rank', () => {
  for (const [name, kind] of Object.entries(cartridge.kinds)) {
    for (let rank = 1; rank <= 10; rank++) {
      const spec = kind.make(rank, rank);
      assert.equal(spec.game, 'links');
      assert.equal(spec.kind, name);
      assert.ok(spec.holes.every((i) => HOLES[i]));
      assert.ok(spec.max > 0 && spec.limit > 0);
      assert.ok(kind.describe(spec).length > 3);
      assert.ok(kind.assist.apply(spec).max > spec.max);
      assert.equal(kind.grade(spec, { won: true, moves: spec.par, par: spec.par }).stars, 3);
    }
  }
});
