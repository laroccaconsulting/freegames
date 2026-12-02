import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../games/longgame/js/highscore.js';
import { CHARMS, CHARM, TONICS, TAGS, TWISTS } from '../games/longgame/js/charms.js';
import { KINDS } from '../games/longgame/js/catalog.js';

const fast = (spec) => ({ won: true, p: 1, hints: 0, timeMs: spec.limit * 100, moves: 5, par: 5, guesses: 3, steps: 3 });
const lose = (spec) => ({ won: false, p: 0.2, hints: 0, timeMs: spec.limit * 1000 });
const started = (seed = 4) => {
  const hs = H.newGame({ seed });
  H.chooseStart(hs, 0);
  return hs;
};
// Timed games grade a fast, hintless win as three stars.
const timed = (hs) => hs.deck.forEach((c) => (c.kind = 'mines.field'));
const playOne = (hs, outcome = fast) => {
  timed(hs);
  const pend = H.prepare(hs, hs.hand[0]);
  return H.resolve(hs, outcome(pend.spec));
};

test('high score: ids are unique and every charm, tonic and twist is described', () => {
  for (const list of [CHARMS, TONICS, TWISTS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  for (const c of CHARMS) assert.ok(c.name && typeof c.desc() === 'string' && c.price > 0 && c.glyph, c.id);
  for (const t of TONICS) assert.ok(t.name && t.desc && t.price > 0, t.id);
  for (const k of H.QUICK_KINDS) assert.ok(KINDS[k]);
  assert.ok(H.QUICK_KINDS.length >= 40);
});

test('high score: three starting tables, then a stage of three plays', () => {
  const hs = H.newGame({ seed: 7 });
  assert.equal(hs.screen, 'start');
  assert.equal(hs.starts.length, 3);
  for (const s of hs.starts) {
    assert.equal(s.kinds.length, 4);
    assert.equal(new Set(s.kinds).size, 4);
    assert.deepEqual([...new Set(s.kinds.map((k) => KINDS[k].attrs[0]))].sort(), [...s.attrs].sort());
  }
  H.chooseStart(hs, 1);
  assert.equal(hs.deck.length, 8);
  assert.equal(hs.screen, 'stage');
  assert.equal(hs.stage, 1);
  assert.equal(hs.plays, H.PLAYS);
  assert.equal(hs.hand.length, H.HAND);
  assert.equal(hs.target, H.targetFor(1));
  // Same seed, same game.
  assert.deepEqual(H.newGame({ seed: 7 }).starts, H.newGame({ seed: 7 }).starts);
});

test('high score: a play scores its tags, charms add in order, the Mirror copies', () => {
  const hs = started();
  hs.target = 1e9;
  const r = playOne(hs);
  assert.deepEqual(r.tags.sort(), ['clean', 'fast', 'star3', 'win']);
  assert.equal(r.total, Math.round(r.chips * r.mult * r.x));
  const plain = r.total;
  // Tally Stick: +4 mult. Mirror to its left: +4 more.
  const a = started();
  a.target = 1e9;
  a.charms = [{ id: 'tally-stick', n: 0 }];
  const ra = playOne(a);
  assert.ok(ra.lines.some((l) => l.label === 'Tally Stick' && l.n === 4));
  const b = started();
  b.target = 1e9;
  b.charms = [{ id: 'mirror', n: 0 }, { id: 'tally-stick', n: 0 }];
  const rb = playOne(b);
  assert.equal(rb.mult, ra.mult + 4);
  assert.ok(ra.total > plain && rb.total > ra.total);
  // A second win in a row is a streak.
  assert.ok(playOne(hs).tags.includes('streak'));
});

test('high score: things grow: the card is polished, the Snowball rolls, almanacs level tags', () => {
  const hs = started();
  hs.target = 1e9;
  hs.plays = 99;
  hs.charms = [{ id: 'snowball', n: 0 }];
  const uid = hs.hand[0];
  timed(hs);
  const pend = H.prepare(hs, uid);
  H.resolve(hs, fast(pend.spec));
  assert.equal(H.cardOf(hs, uid).mult, 1, 'three stars polish the card');
  assert.equal(hs.charms[0].n, 2);
  playOne(hs);
  assert.equal(hs.charms[0].n, 4);
  playOne(hs, lose);
  assert.equal(hs.charms[0].n, 0, 'a loss melts it');
  const before = playOne(hs).lines.find((l) => l.label === 'Win' && l.kind === 'chips').n;
  hs.tonics = ['almanac-win'];
  assert.ok(H.useTonic(hs, 0));
  assert.equal(hs.tags.win, 2);
  const after = playOne(hs).lines.find((l) => l.label === 'Win' && l.kind === 'chips').n;
  assert.equal(after - before, TAGS.win.up[0]);
});

test('high score: clear a stage, get paid, shop, and the next target is higher', () => {
  const hs = started(9);
  hs.target = 1; // the first play clears it
  hs.coins = 20;
  const r = playOne(hs);
  assert.ok(r.cleared);
  assert.equal(hs.screen, 'cleared');
  assert.ok(hs.clear.lines.some(([label]) => label === 'Interest'));
  assert.ok(hs.clear.lines.some(([label]) => label.includes('to spare')));
  assert.ok(H.toShop(hs));
  assert.equal(hs.shop.charms.length, 2);
  hs.coins = 100;
  assert.ok(H.buyCharm(hs, 0));
  assert.ok(!H.buyCharm(hs, 0), 'sold out');
  assert.ok(H.buyTonic(hs, 0));
  assert.ok(H.buyCard(hs, 0));
  assert.equal(hs.deck.length, 9);
  assert.ok(H.cutCard(hs, hs.deck[0].uid));
  assert.ok(!H.cutCard(hs, hs.deck[0].uid), 'one cut per shop');
  const coins = hs.coins;
  assert.ok(H.reroll(hs));
  assert.equal(hs.coins, coins - 3);
  assert.ok(H.sellCharm(hs, 0));
  assert.ok(H.leaveShop(hs));
  assert.equal(hs.stage, 2);
  assert.ok(hs.target > H.targetFor(1));
});

test('high score: three plays short of the target ends the run; every third stage has a twist', () => {
  const hs = started();
  hs.target = 1e9;
  for (let i = 0; i < 3; i++) playOne(hs, lose);
  assert.equal(hs.screen, 'over');
  assert.equal(H.summary(hs).cleared, 0);
  assert.ok(H.isTwist(3) && H.isTwist(6) && !H.isTwist(4));
  for (let s = 1; s < 10; s++) assert.ok(H.targetFor(s + 1) > H.targetFor(s));
});

test('high score: tonics on cards: copy, oil, scissors, extra ball', () => {
  const hs = started();
  hs.tonics = ['carbon-copy', 'whet-oil'];
  const uid = hs.hand[0];
  assert.ok(H.useTonic(hs, 0, uid));
  assert.equal(hs.deck.length, 9);
  assert.ok(H.useTonic(hs, 0, uid));
  assert.equal(H.cardOf(hs, uid).mult, 4);
  hs.tonics = ['scissors', 'extra-ball'];
  assert.ok(H.useTonic(hs, 0, uid));
  assert.ok(!H.cardOf(hs, uid));
  assert.equal(hs.hand.length, H.HAND);
  assert.ok(H.useTonic(hs, 0));
  assert.equal(hs.plays, H.PLAYS + 1);
  assert.equal(hs.tonicsUsed, 4);
});

test('high score: stage 8 is a win, and you can keep going', () => {
  const hs = started();
  for (let s = 1; s <= H.STAGES; s++) {
    hs.target = 1;
    playOne(hs);
    if (s < H.STAGES) {
      H.toShop(hs);
      H.leaveShop(hs);
    }
  }
  assert.equal(hs.screen, 'won');
  assert.ok(H.summary(hs).won);
  assert.ok(H.keepGoing(hs));
  H.toShop(hs);
  H.leaveShop(hs);
  assert.equal(hs.stage, 9);
  assert.ok(CHARM.mirror);
});
