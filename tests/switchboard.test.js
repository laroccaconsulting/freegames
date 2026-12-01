import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, press, allOff, solve, SIZES } from '../games/switchboard/js/switchboard.js';

test('the solver turns every board off in par presses, and par is minimal', () => {
  for (const n of SIZES) {
    for (let seed = 1; seed <= 4; seed++) {
      const p = generate(seed * 31, n);
      const moves = solve(n, p.lights);
      assert.equal(moves.length, p.par);
      let l = p.lights;
      for (const i of moves) l = press(n, l, i);
      assert.ok(allOff(l), `${n}×${n} seed ${seed}`);
    }
  }
  // A single press has par 1.
  assert.equal(solve(5, press(5, new Array(25).fill(0), 12)).length, 1);
});

test('pressing twice undoes; some 5×5 patterns cannot be solved', () => {
  const l = press(4, press(4, new Array(16).fill(0), 5), 5);
  assert.ok(allOff(l));
  const lone = new Array(25).fill(0);
  lone[0] = 1;
  assert.equal(solve(5, lone), null, 'one corner light alone is impossible on 5×5');
});
