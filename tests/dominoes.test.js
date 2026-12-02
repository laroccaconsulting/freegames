import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SET, deal, plays, play, draw, pass, choose, ends, handPips } from '../games/dominoes/js/dominoes.js';
import { mulberry32 } from '../games/dominoes/core/rng.js';

test('a double-six set; seven each and fourteen in the boneyard', () => {
  assert.equal(SET.length, 28);
  const s = deal(4);
  assert.equal(s.hands[0].length, 7);
  assert.equal(s.hands[1].length, 7);
  assert.equal(s.bone.length, 14);
});

test('tiles join matching ends, turned the right way round', () => {
  const s = deal(1);
  s.hands = [[[2, 5], [5, 6]], [[1, 2]]];
  s.turn = 0;
  assert.ok(play(s, s.hands[0][0], 'R'));
  assert.deepEqual(ends(s), [2, 5]);
  s.turn = 0;
  assert.ok(play(s, s.hands[0][0], 'R'));
  assert.deepEqual(ends(s), [2, 6]);
  assert.deepEqual(s.line[1].t, [5, 6]);
});

test('whole rounds finish: someone goes out or the line blocks', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = deal(seed);
    const r = mulberry32(seed);
    for (let g = 0; g < 300 && s.winner < 0; g++) {
      const m = choose(s, 'hard', r);
      if (m) assert.ok(play(s, m.tile, m.side));
      else if (!draw(s)) assert.ok(pass(s));
    }
    assert.ok(s.winner >= 0, `round ${seed} ends`);
    if (s.winner < 2) assert.ok(s.scores[s.winner] >= 0);
  }
  assert.ok(handPips([[6, 6]]) === 12);
  assert.ok(plays(deal(2)).length > 0, 'the first player can always lead');
});
