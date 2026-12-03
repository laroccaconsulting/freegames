import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, bid, call, choose, validBid, countFace, beats, plausibility } from '../games/bluff/js/bluff.js';
import { mulberry32 } from '../games/bluff/core/rng.js';

test('bids must go up: more dice of any face, or the same number on a higher face', () => {
  assert.ok(beats({ q: 3, f: 4 }, { q: 3, f: 2 }), 'same number, higher face');
  assert.ok(beats({ q: 4, f: 2 }, { q: 3, f: 6 }), 'more dice, any face');
  assert.ok(beats({ q: 4, f: 6 }, { q: 3, f: 6 }), 'more dice, same face');
  assert.ok(!beats({ q: 3, f: 2 }, { q: 3, f: 2 }));
  assert.ok(!beats({ q: 2, f: 6 }, { q: 3, f: 4 }), 'a higher face needs at least as many dice');
  const s = newGame({ seed: 4 });
  assert.ok(validBid(s, { q: 2, f: 3 }));
  assert.ok(!validBid(s, { q: 2, f: 1 }), 'ones are wild: nobody bids on them');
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

test('computer bids always follow the plain rule', () => {
  for (let seed = 1; seed < 60; seed++) {
    const s = newGame({ seed, names: ['A', 'B', 'C'] });
    const r = mulberry32(seed);
    for (let t = 0; t < 300 && s.winner < 0; t++) {
      const m = choose(s, ['easy', 'medium', 'hard'][seed % 3], r);
      if (m.call && s.bid) {
        call(s);
        continue;
      }
      const prev = s.bid;
      assert.ok(m.bid.f >= 2, 'no bids on ones');
      if (prev) assert.ok(m.bid.q > prev.q || (m.bid.q === prev.q && m.bid.f > prev.f), `${prev.q}x${prev.f} -> ${m.bid.q}x${m.bid.f}`);
      assert.ok(bid(s, m.bid));
    }
  }
});

test('wild skulls can be turned off: ones are then plain and biddable', () => {
  const on = newGame({ seed: 11 });
  const off = newGame({ seed: 11, wild: false });
  assert.deepEqual(on.players.map((p) => p.dice), off.players.map((p) => p.dice), 'same roll');
  const ones = off.players.flatMap((p) => p.dice).filter((d) => d === 1).length;
  const fours = off.players.flatMap((p) => p.dice).filter((d) => d === 4).length;
  assert.equal(countFace(off, 4), fours);
  assert.equal(countFace(on, 4), fours + ones);
  assert.ok(validBid(off, { q: 2, f: 1 }));
  assert.ok(!validBid(on, { q: 2, f: 1 }));
  bid(off, { q: 3, f: 6 });
  assert.ok(validBid(off, { q: 4, f: 1 }), 'more dice on ones');
  assert.ok(!validBid(off, { q: 3, f: 1 }), 'ones are the lowest face');
  // Computers play a whole game without wilds.
  const s = newGame({ seed: 5, names: ['A', 'B', 'C'], wild: false });
  const r = mulberry32(5);
  for (let t = 0; t < 3000 && s.winner < 0; t++) {
    const m = choose(s, 'hard', r);
    if (m.call && s.bid) call(s);
    else assert.ok(bid(s, m.bid));
  }
  assert.ok(s.winner >= 0);
});
