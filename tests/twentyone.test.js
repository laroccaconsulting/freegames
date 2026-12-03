import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTable, deal, hit, stand, double, split, surrender, total, book, bookPlay, canSplit, canDouble } from '../games/twentyone/js/twentyone.js';
import { cartridge } from '../games/twentyone/js/challenge.js';

// Cards by rank in spades: A=0, 2=1 … 10=9, J=10, Q=11, K=12.
const c = (rank) => (rank === 'A' ? 0 : rank === 'K' ? 12 : rank - 1);

test('totals count aces as 11 when they can', () => {
  assert.deepEqual(total([c('A'), c(6)]), { total: 17, soft: true });
  assert.deepEqual(total([c('A'), c(6), c(9)]), { total: 16, soft: false });
  assert.deepEqual(total([c('A'), c('A'), c(9)]), { total: 21, soft: true });
  assert.equal(total([c('K'), c(10), c(2)]).total, 22);
});

test('a natural pays 3 to 2; the dealer stands on soft 17', () => {
  const s = newTable({ seed: 1, bank: 100 });
  deal(s, 10, [c('A'), c(9), c('K'), c(8)]);
  assert.equal(s.phase, 'done');
  assert.equal(s.hands[0].result, 'natural');
  assert.equal(s.bank, 115);
  deal(s, 10, [c(10), c('A'), c(8), c(6), c(5)]);
  stand(s);
  assert.equal(total(s.dealer).total, 17, 'A+6 stands');
  assert.equal(s.dealer.length, 2);
  assert.equal(s.hands[0].result, 'win');
});

test('double, split and surrender move the right chips', () => {
  const s = newTable({ seed: 2, bank: 100 });
  deal(s, 10, [c(6), c(6), c(5), c(10), c(10), c(9)]);
  assert.ok(canDouble(s));
  double(s);
  assert.equal(s.hands[0].bet, 20);
  assert.equal(total(s.hands[0].cards).total, 21);
  assert.equal(s.hands[0].result, 'win');
  assert.equal(s.bank, 120);

  deal(s, 10, [c(8), c(6), c(8), c(10), c(3), c(10), c(9)]);
  assert.ok(canSplit(s));
  split(s);
  assert.equal(s.hands.length, 2);
  assert.equal(s.bank, 100);
  stand(s);
  stand(s);
  assert.equal(s.phase, 'done');

  const t = newTable({ seed: 3, bank: 100 });
  deal(t, 20, [c(10), c(10), c(6), c(7)]);
  surrender(t);
  assert.equal(t.hands[0].result, 'surrender');
  assert.equal(t.bank, 90);
});

test('split aces get one card each', () => {
  const s = newTable({ seed: 4, bank: 100 });
  deal(s, 10, [c('A'), c(6), c('A'), c(10), c(5), c(9), c(10)]);
  split(s);
  assert.equal(s.phase, 'done');
  assert.ok(s.hands.every((h) => h.cards.length === 2));
});

test('the book play for well-known spots', () => {
  assert.equal(bookPlay([c(10), c(6)], 10), 'R');
  assert.equal(bookPlay([c(10), c(6)], 10, { surrender: false, double: true, split: true }), 'H');
  assert.equal(bookPlay([c(10), c(2)], 4), 'S');
  assert.equal(bookPlay([c(10), c(2)], 3), 'H');
  assert.equal(bookPlay([c(6), c(5)], 6), 'D');
  assert.equal(bookPlay([c('A'), c(7)], 9), 'H');
  assert.equal(bookPlay([c('A'), c(7)], 6), 'D');
  assert.equal(bookPlay([c('A'), c(7)], 2), 'S');
  assert.equal(bookPlay([c(8), c(8)], 10), 'P');
  assert.equal(bookPlay([c('K'), c(10)], 6), 'S', 'never split tens');
  assert.equal(bookPlay([c(9), c(9)], 7), 'S');
  assert.equal(bookPlay([c(5), c(5)], 9), 'D');
});

test('playing by the book loses only a little over many hands', () => {
  const s = newTable({ seed: 99, bank: 1e9 });
  const start = s.bank;
  const N = 30000;
  for (let i = 0; i < N; i++) {
    deal(s, 10);
    let guard = 30;
    while (s.phase === 'play' && guard--) {
      const p = book(s);
      ({ H: hit, S: stand, D: double, P: split, R: surrender })[p](s);
    }
  }
  const edge = (s.bank - start) / (N * 10);
  assert.ok(edge > -0.03 && edge < 0.02, `return per hand ${edge}`);
});

test('the cartridge makes fights at every rank', () => {
  for (const [name, kind] of Object.entries(cartridge.kinds)) {
    for (let rank = 1; rank <= 10; rank++) {
      const spec = kind.make(rank, rank);
      assert.equal(spec.game, 'twentyone');
      assert.equal(spec.kind, name);
      assert.ok(spec.hands > 0 && spec.limit > 0);
      assert.ok(kind.describe(spec).length > 3);
      assert.ok(kind.assist.apply(spec));
    }
  }
});
