import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deal, draw, discard, bestMelds, deadwoodOf, chooseDraw, chooseDiscard, value } from '../games/gin/js/gin.js';
import { mulberry32 } from '../games/gin/core/rng.js';

// Card ids: suit * 13 + rank - 1 (suits 0..3).
const c = (suit, rank) => suit * 13 + rank - 1;

test('melds: the best split of sets and runs, aces low, courts count 10', () => {
  assert.equal(value(c(0, 1)), 1);
  assert.equal(value(c(0, 12)), 10);
  // A run 3-4-5 of spades, a set of sevens, and a lone king.
  const hand = [c(0, 3), c(0, 4), c(0, 5), c(1, 7), c(2, 7), c(3, 7), c(1, 13)];
  const m = bestMelds(hand);
  assert.equal(m.points, 10);
  assert.equal(m.melds.length, 2);
  // A card that could go in a set or a run is placed to leave the least deadwood.
  const tricky = [c(0, 6), c(0, 7), c(0, 8), c(1, 8), c(2, 8)];
  // As a run (6-7-8) the eights left over cost 16; as a set of eights, 13.
  assert.equal(deadwoodOf(tricky), 13);
});

test('you cannot throw back the card you took; knocking needs 10 or less', () => {
  const s = deal(5);
  s.turn = 0;
  const top = s.discard[s.discard.length - 1];
  draw(s, 'discard');
  assert.equal(discard(s, top), false);
  const other = s.hands[0].find((x) => x !== top);
  const left = deadwoodOf(s.hands[0].filter((x) => x !== other));
  assert.equal(discard(s, other, true), left <= 10);
});

test('computer hands finish with a knock, a gin or a dead stock', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = deal(seed);
    const r = mulberry32(seed);
    for (let g = 0; g < 400 && !s.result; g++) {
      draw(s, chooseDraw(s, 'hard', r));
      const d = chooseDiscard(s, 'hard', r);
      if (!discard(s, d.card, d.knock)) assert.ok(discard(s, d.card, false));
    }
    assert.ok(s.result, `hand ${seed} ends`);
    if (!s.result.draw) assert.ok(s.result.points > 0);
  }
});
