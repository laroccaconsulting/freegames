// Twenty-One: the casino card game, one player against the dealer. Pure
// (no DOM), seeded.
//
// House rules (printed on the table): six decks, reshuffled when three
// quarters are dealt; dealer stands on all 17s and peeks for a natural;
// a natural pays 3 to 2; double on any first two cards, also after a
// split; split up to four hands; split aces get one card each; give up
// half the bet (surrender) on the first two cards.
//
// Cards are numbers 0..51: suit = floor(c / 13), rank = c % 13 + 1.

import { mulberry32, shuffle } from '../core/rng.js';

export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
export const valueOf = (c) => Math.min(10, rankOf(c)); // ace counts 1 here

// A hand's best total, and whether an ace is counting 11 (soft).
export function total(cards) {
  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    sum += valueOf(c);
    if (rankOf(c) === 1) aces++;
  }
  const soft = aces > 0 && sum + 10 <= 21;
  return { total: soft ? sum + 10 : sum, soft };
}
export const isNatural = (cards) => cards.length === 2 && total(cards).total === 21;

export const MAX_HANDS = 4;

export function newTable({ seed = 1, decks = 6, bank = 1000 } = {}) {
  const s = { random: mulberry32(seed), decks, shoe: [], at: 0, bank, phase: 'bet', hands: [], dealer: [], active: 0, count: 0, events: [], handsPlayed: 0 };
  reshuffle(s);
  return s;
}

function reshuffle(s) {
  const shoe = [];
  for (let d = 0; d < s.decks; d++) for (let c = 0; c < 52; c++) shoe.push(c);
  s.shoe = shuffle(shoe, s.random);
  s.at = 0;
  s.count = 0;
  s.events.push({ type: 'shuffle' });
}

// Hi-lo: low cards (2-6) +1, tens and aces -1. For the counting trainer.
export const hiLo = (c) => (valueOf(c) >= 2 && valueOf(c) <= 6 ? 1 : valueOf(c) === 10 || rankOf(c) === 1 ? -1 : 0);
export const decksLeft = (s) => (s.shoe.length - s.at) / 52;
export const trueCount = (s) => s.count / Math.max(0.5, decksLeft(s));

function draw(s, seen = true) {
  const c = s.shoe[s.at++];
  if (seen) s.count += hiLo(c);
  return c;
}

// Start a round with a bet. Optional `cards` forces the deal (for tests):
// [player1, dealerUp, player2, dealerHole, ...rest on top of the shoe].
export function deal(s, bet, cards = null) {
  if (s.phase !== 'bet' && s.phase !== 'done') return false;
  if (bet <= 0 || bet > s.bank) return false;
  if (s.at > s.shoe.length * 0.75) reshuffle(s);
  if (cards) s.shoe.splice(s.at, cards.length, ...cards);
  s.bank -= bet;
  s.hands = [{ cards: [draw(s)], bet, done: false, doubled: false, split: false, result: null }];
  s.dealer = [draw(s)];
  s.hands[0].cards.push(draw(s));
  s.dealer.push(draw(s, false)); // face down until the dealer plays
  s.holeSeen = false;
  s.active = 0;
  s.phase = 'play';
  s.handsPlayed++;
  s.events.push({ type: 'deal' });
  // Naturals: the dealer peeks with an ace or ten showing.
  const up = valueOf(s.dealer[0]);
  const dealerNatural = isNatural(s.dealer) && (up === 10 || up === 1);
  if (dealerNatural || isNatural(s.hands[0].cards)) {
    s.hands[0].done = true;
    finish(s);
  }
  return true;
}

export const hand = (s) => s.hands[s.active];

export function canHit(s) {
  const h = hand(s);
  return s.phase === 'play' && h && !h.done;
}
export function canDouble(s) {
  const h = hand(s);
  return canHit(s) && h.cards.length === 2 && s.bank >= h.bet && !(h.split && rankOf(h.cards[0]) === 1);
}
export function canSplit(s) {
  const h = hand(s);
  return canHit(s) && h.cards.length === 2 && valueOf(h.cards[0]) === valueOf(h.cards[1]) && s.hands.length < MAX_HANDS && s.bank >= h.bet && !(h.split && rankOf(h.cards[0]) === 1);
}
export function canSurrender(s) {
  const h = hand(s);
  return canHit(s) && h.cards.length === 2 && s.hands.length === 1;
}

function advance(s) {
  while (s.active < s.hands.length && s.hands[s.active].done) s.active++;
  if (s.active >= s.hands.length) finish(s);
  else {
    // A hand made by a split gets its second card when it comes up.
    const h = s.hands[s.active];
    if (h.cards.length === 1) {
      h.cards.push(draw(s));
      if (rankOf(h.cards[0]) === 1 || total(h.cards).total === 21) {
        h.done = true;
        advance(s);
      }
    }
  }
}

export function hit(s) {
  if (!canHit(s)) return false;
  const h = hand(s);
  h.cards.push(draw(s));
  const t = total(h.cards).total;
  s.events.push({ type: 'hit', bust: t > 21 });
  if (t >= 21) {
    h.done = true;
    advance(s);
  }
  return true;
}

export function stand(s) {
  if (!canHit(s)) return false;
  hand(s).done = true;
  advance(s);
  return true;
}

export function double(s) {
  if (!canDouble(s)) return false;
  const h = hand(s);
  s.bank -= h.bet;
  h.bet *= 2;
  h.doubled = true;
  h.cards.push(draw(s));
  h.done = true;
  s.events.push({ type: 'double' });
  advance(s);
  return true;
}

export function split(s) {
  if (!canSplit(s)) return false;
  const h = hand(s);
  s.bank -= h.bet;
  const second = { cards: [h.cards.pop()], bet: h.bet, done: false, doubled: false, split: true, result: null };
  h.split = true;
  s.hands.splice(s.active + 1, 0, second);
  h.cards.push(draw(s));
  s.events.push({ type: 'split' });
  if (rankOf(h.cards[0]) === 1 || total(h.cards).total === 21) {
    h.done = true;
    advance(s);
  }
  return true;
}

export function surrender(s) {
  if (!canSurrender(s)) return false;
  const h = hand(s);
  h.done = true;
  h.result = 'surrender';
  s.events.push({ type: 'surrender' });
  advance(s);
  return true;
}

// The dealer plays (if any hand is still live) and every hand is paid.
function finish(s) {
  s.count += hiLo(s.dealer[1]);
  s.holeSeen = true;
  const live = s.hands.some((h) => h.result !== 'surrender' && total(h.cards).total <= 21);
  const natural = s.hands.length === 1 && !s.hands[0].split && isNatural(s.hands[0].cards);
  const dealerNatural = isNatural(s.dealer);
  if (live && !natural && !dealerNatural) while (total(s.dealer).total < 17) s.dealer.push(draw(s));
  const d = total(s.dealer).total;
  let net = 0;
  for (const h of s.hands) {
    const t = total(h.cards).total;
    let pay = 0;
    if (h.result === 'surrender') pay = h.bet / 2;
    else if (t > 21) h.result = 'bust';
    else if (natural && !dealerNatural) {
      h.result = 'natural';
      pay = h.bet + Math.floor(h.bet * 1.5);
    } else if (dealerNatural) h.result = natural ? 'push' : 'lose';
    else if (d > 21 || t > d) {
      h.result = 'win';
      pay = h.bet * 2;
    } else if (t === d) {
      h.result = 'push';
      pay = h.bet;
    } else h.result = 'lose';
    s.bank += pay;
    net += pay - h.bet;
  }
  s.phase = 'done';
  s.active = -1;
  s.events.push({ type: 'done', net, dealer: d, dealerNatural });
}

// ---------- Basic strategy ----------

// The book play for the current hand: 'H' hit, 'S' stand, 'D' double,
// 'P' split, 'R' surrender — already limited to what's allowed now.
export function book(s) {
  const h = hand(s);
  if (!h) return null;
  const up = rankOf(s.dealer[0]) === 1 ? 11 : valueOf(s.dealer[0]);
  const want = bookPlay(h.cards, up, { split: canSplit(s), double: canDouble(s), surrender: canSurrender(s) });
  return want;
}

export function bookPlay(cards, up, can = { split: true, double: true, surrender: true }) {
  const { total: t, soft } = total(cards);
  const pair = cards.length === 2 && valueOf(cards[0]) === valueOf(cards[1]);
  if (pair && can.split) {
    const v = rankOf(cards[0]) === 1 ? 11 : valueOf(cards[0]);
    const splitIt =
      v === 11 || v === 8 ||
      (v === 9 && ![7, 10, 11].includes(up)) ||
      ((v === 7 || v === 3 || v === 2) && up <= 7) ||
      (v === 6 && up <= 6) ||
      (v === 4 && (up === 5 || up === 6));
    if (splitIt) return 'P';
  }
  const dbl = (yes, otherwise = 'H') => (yes && can.double ? 'D' : otherwise);
  if (can.surrender && !soft) {
    if (t === 16 && !(pair && valueOf(cards[0]) === 8) && up >= 9) return 'R';
    if (t === 15 && up === 10) return 'R';
  }
  if (soft) {
    if (t >= 19) return 'S';
    if (t === 18) return up >= 3 && up <= 6 ? dbl(true, 'S') : up <= 8 ? 'S' : 'H';
    if (t === 17) return dbl(up >= 3 && up <= 6);
    if (t === 15 || t === 16) return dbl(up >= 4 && up <= 6);
    if (t === 13 || t === 14) return dbl(up >= 5 && up <= 6);
    return 'H';
  }
  if (t >= 17) return 'S';
  if (t >= 13) return up <= 6 ? 'S' : 'H';
  if (t === 12) return up >= 4 && up <= 6 ? 'S' : 'H';
  if (t === 11) return dbl(up <= 10);
  if (t === 10) return dbl(up <= 9);
  if (t === 9) return dbl(up >= 3 && up <= 6);
  return 'H';
}

export const PLAY_NAMES = { H: 'Hit', S: 'Stand', D: 'Double', P: 'Split', R: 'Surrender' };
