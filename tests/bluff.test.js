import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, bid, call, choose, validBid, countFace, beats, plausibility } from '../games/bluff/js/bluff.js';
import { mulberry32 } from '../games/bluff/core/rng.js';

test('bids must go up: more dice, or a higher face; ones count double', () => {
  assert.ok(beats({ q: 3, f: 4 }, { q: 3, f: 2 }));
  assert.ok(beats({ q: 4, f: 2 }, { q: 3, f: 6 }));
  assert.ok(!beats({ q: 3, f: 2 }, { q: 3, f: 2 }));
  assert.ok(beats({ q: 3, f: 1 }, { q: 5, f: 6 }), 'three 1s beat five 6s');
  const s = newGame({ seed: 4 });
  assert.ok(validBid(s, { q: 2, f: 3 }));
  assert.ok(!validBid(s, { q: 16, f: 3 }), 'not more dice than the table holds');
});

test('a call lifts the cups: wrong caller or bluffing bidder loses a die', () => {
  const s = newGame({ seed: 7 });
  const there = countFace(s, 4);
  bid(s, { q: there + 1, f: 4 }); // a bluff by player 0
  const r = call(s);
  assert.equal(r.held, false);
  assert.equal(r.loser, 0);
  assert.equal(s.players[0].count, 4);
  assert.equal(s.turn, 0, 'the loser starts the next round');
  assert.ok(plausibility(s, 0, { q: 1, f: 2 }) > 0.9);
});

test('computers finish a whole game with legal moves and one winner', () => {
  const s = newGame({ seed: 3, names: ['A', 'B', 'C'] });
  const r = mulberry32(9);
  for (let guard = 0; guard < 3000 && s.winner < 0; guard++) {
    const m = choose(s, ['easy', 'medium', 'hard'][s.turn], r);
    if (m.call) {
      if (!s.bid) assert.fail('called with no bid');
      call(s);
    } else assert.ok(bid(s, m.bid), 'a legal bid');
  }
  assert.ok(s.winner >= 0);
  assert.equal(s.players.filter((p) => p.count > 0).length, 1);
});
