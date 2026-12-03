import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, shoot, trace, swap, neighbours, pos, key, present, pushRow, W, R, SHOOTER } from '../games/popper/js/popper.js';

test('the hex grid: neighbours touch, rows alternate, a pushed row keeps every bubble in place', () => {
  const s = newGame({ seed: 3, rows: 4 });
  for (const [k] of s.cells) {
    const [r, c] = k.split(',').map(Number);
    const p = pos(s, r, c);
    assert.ok(p.x >= R && p.x <= W - R);
    for (const [nr, nc] of neighbours(s, r, c)) {
      const q = pos(s, nr, nc);
      assert.ok(Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - 2 * R) < 0.5, 'neighbours touch');
    }
  }
  const before = pos(s, 1, 2);
  const colour = s.cells.get(key(1, 2));
  pushRow(s);
  assert.equal(s.cells.get(key(2, 2)), colour);
  const after = pos(s, 2, 2);
  assert.ok(Math.abs(after.x - before.x) < 1e-9);
});

test('a shot straight up sticks under the board; three of a colour pop; hangers drop', () => {
  const s = newGame({ seed: 1, rows: 0, colours: 3 });
  // A hand-made board: a column of reds hanging from a single blue.
  s.cells.clear();
  s.cells.set(key(0, 5), 1);
  s.cells.set(key(1, 4), 0);
  s.cells.set(key(2, 5), 0);
  s.cells.set(key(3, 4), 2);
  const t = trace(s, -Math.PI / 2);
  assert.ok(t.cell);
  s.current = 0;
  // Aim at the red pair from below-left to land next to them.
  let out = null;
  for (let a = -1.75; a < -1.35 && !out?.popped.length; a += 0.005) {
    const copy = newGame({ seed: 1, rows: 0, colours: 3 });
    copy.cells = new Map(s.cells);
    copy.current = 0;
    const o = shoot(copy, a);
    if (o.popped.length) out = o;
  }
  assert.ok(out, 'found a shot that pops');
  assert.ok(out.popped.length >= 3);
  assert.ok(out.dropped.some((d) => d.colour === 2), 'the bubble below the reds falls');
});

test('misses lower the ceiling in a level, push a row in endless, and the game ends at the line', () => {
  const s = newGame({ seed: 5, rows: 3, allow: 2 });
  const top = s.top;
  // Fire at the side walls and up: a colour that can't pop (a new one).
  s.current = 9;
  shoot(s, -0.4);
  s.current = 9;
  shoot(s, -Math.PI + 0.4);
  assert.ok(s.top > top, 'the ceiling came down');
  const e = newGame({ seed: 5, rows: 3, allow: 1, mode: 'endless' });
  const n = e.cells.size;
  e.current = 9;
  shoot(e, -Math.PI / 2);
  assert.ok(e.cells.size > n + 1, 'a row pushed in');
  const end = newGame({ seed: 6, rows: 4, allow: 1 });
  for (let k = 0; k < 60 && !end.over; k++) {
    end.current = 9;
    shoot(end, -Math.PI / 2 + (k % 5) * 0.2 - 0.4);
  }
  assert.ok(end.over && !end.won);
});

test('playing it out: aim for matches and a board clears', () => {
  let cleared = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = newGame({ seed, rows: 4, colours: 3, allow: 8 });
    for (let k = 0; k < 200 && !s.over; k++) {
      // Try angles; take one that pops the most, else one that lands by its colour.
      let best = null;
      for (let a = -Math.PI + 0.15; a < -0.15; a += 0.03) {
        const t = trace(s, a);
        if (!t.cell) continue;
        const [r, c] = t.cell;
        const near = neighbours(s, r, c).filter(([nr, nc]) => s.cells.get(key(nr, nc)) === s.current).length;
        if (!best || near > best.near) best = { a, near };
      }
      if (best && best.near === 0 && present(s).includes(s.next) && s.next !== s.current) swap(s);
      shoot(s, best ? best.a : -Math.PI / 2);
    }
    if (s.won) cleared++;
  }
  assert.ok(cleared >= 6, `${cleared} of 12`);
  assert.equal(SHOOTER.x, W / 2);
});
