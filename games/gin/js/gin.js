// Gin Rummy against one rival. Ten cards each; one turned up to start the
// discard pile. On your turn draw (from the stock or the discard pile), then
// discard. Melds are sets (three or four of a rank) or runs (three or more
// in a row, same suit; aces low). Cards in no meld are deadwood: aces 1,
// courts 10, others their number. With 10 or less deadwood you may knock to
// end the round; with none it's gin. The rival then lays off deadwood on
// your melds (not after gin). Lower deadwood scores the difference; gin
// adds 25; if the rival matches or beats a knock, it's an undercut (25 + the
// difference to them). First to the target wins. Pure (no DOM), seeded.
//
// Cards are ids 0..51: suit = floor(id / 13), rank = id % 13 + 1.

import { mulberry32, shuffle } from '../core/rng.js';

export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
export const value = (c) => Math.min(10, rankOf(c));
export const GIN_BONUS = 25;
export const UNDERCUT = 25;
export const KNOCK_MAX = 10;

export function deal(seed, round = 0, scores = [0, 0], dealer = 1) {
  const random = mulberry32(seed * 131 + round * 7919);
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i), random);
  const hands = [deck.slice(0, 10), deck.slice(10, 20)];
  return { hands, stock: deck.slice(21), discard: [deck[20]], turn: 1 - dealer, phase: 'draw', drawnFromDiscard: null, scores: scores.slice(), round, seed, dealer, result: null };
}

// ---------- Melds ----------

// Every possible meld in a hand (sets of 3 and 4, runs of 3 or more).
function candidateMelds(hand) {
  const out = [];
  const byRank = new Map();
  for (const c of hand) byRank.set(rankOf(c), [...(byRank.get(rankOf(c)) || []), c]);
  for (const cards of byRank.values()) {
    if (cards.length >= 3) {
      if (cards.length === 4) out.push(cards.slice());
      for (let skip = 0; skip < cards.length; skip++) {
        const three = cards.filter((_, k) => k !== skip);
        if (three.length === 3) out.push(three);
      }
      if (cards.length === 3) out.push(cards.slice());
    }
  }
  for (let suit = 0; suit < 4; suit++) {
    const ranks = hand.filter((c) => suitOf(c) === suit).map(rankOf).sort((a, b) => a - b);
    for (let a = 0; a < ranks.length; a++) {
      let len = 1;
      for (let b = a + 1; b < ranks.length && ranks[b] === ranks[b - 1] + 1; b++) {
        len++;
        if (len >= 3) out.push(ranks.slice(a, b + 1).map((r) => suit * 13 + r - 1));
      }
    }
  }
  return out;
}

// The melds that leave the least deadwood. { melds, deadwood, points }.
export function bestMelds(hand) {
  const cands = candidateMelds(hand);
  let best = { melds: [], used: new Set(), points: hand.reduce((n, c) => n + value(c), 0) };
  const total = best.points;
  const search = (k, used, melds, saved) => {
    if (total - saved < best.points) best = { melds: melds.slice(), used: new Set(used), points: total - saved };
    for (let j = k; j < cands.length; j++) {
      const m = cands[j];
      if (m.some((c) => used.has(c))) continue;
      for (const c of m) used.add(c);
      melds.push(m);
      search(j + 1, used, melds, saved + m.reduce((n, c) => n + value(c), 0));
      melds.pop();
      for (const c of m) used.delete(c);
    }
  };
  search(0, new Set(), [], 0);
  const deadwood = hand.filter((c) => !best.used.has(c)).sort((a, b) => value(b) - value(a) || a - b);
  return { melds: best.melds, deadwood, points: best.points };
}
export const deadwoodOf = (hand) => bestMelds(hand).points;

// ---------- Turns ----------

export function draw(s, from) {
  if (s.result || s.phase !== 'draw') return null;
  const pile = from === 'discard' ? s.discard : s.stock;
  if (!pile.length) return null;
  const c = pile.pop();
  s.hands[s.turn].push(c);
  s.drawnFromDiscard = from === 'discard' ? c : null;
  s.phase = 'discard';
  return c;
}

// Discard a card (optionally knocking with it). You may not throw back the
// card you just took from the discard pile.
export function discard(s, c, knock = false) {
  if (s.result || s.phase !== 'discard') return false;
  const hand = s.hands[s.turn];
  if (!hand.includes(c) || c === s.drawnFromDiscard) return false;
  const rest = hand.filter((x) => x !== c);
  if (knock && deadwoodOf(rest) > KNOCK_MAX) return false;
  s.hands[s.turn] = rest;
  s.discard.push(c);
  s.drawnFromDiscard = null;
  if (knock) return settle(s, s.turn), true;
  // The stock running down to two cards ends the round with no score.
  if (s.stock.length <= 2) {
    s.result = { draw: true };
    return true;
  }
  s.turn = 1 - s.turn;
  s.phase = 'draw';
  return true;
}

// Lay off the defender's deadwood onto the knocker's melds where it fits.
function layOff(melds, deadwood) {
  const left = deadwood.slice();
  const laid = [];
  let changed = true;
  const ms = melds.map((m) => m.slice());
  while (changed) {
    changed = false;
    for (const c of left.slice()) {
      for (const m of ms) {
        const set = m.every((x) => rankOf(x) === rankOf(m[0]));
        let fits = false;
        if (set) fits = rankOf(c) === rankOf(m[0]) && m.length < 4;
        else if (suitOf(c) === suitOf(m[0])) {
          const ranks = m.map(rankOf).sort((a, b) => a - b);
          fits = rankOf(c) === ranks[0] - 1 || rankOf(c) === ranks[ranks.length - 1] + 1;
        }
        if (fits) {
          m.push(c);
          left.splice(left.indexOf(c), 1);
          laid.push(c);
          changed = true;
          break;
        }
      }
    }
  }
  return { left, laid };
}

function settle(s, knocker) {
  const defender = 1 - knocker;
  const k = bestMelds(s.hands[knocker]);
  const d = bestMelds(s.hands[defender]);
  const gin = k.points === 0;
  let defenderPoints = d.points;
  let laid = [];
  if (!gin) {
    const lo = layOff(k.melds, d.deadwood);
    laid = lo.laid;
    defenderPoints = lo.left.reduce((n, c) => n + value(c), 0);
  }
  let winner;
  let points;
  if (gin) {
    winner = knocker;
    points = GIN_BONUS + defenderPoints;
  } else if (k.points < defenderPoints) {
    winner = knocker;
    points = defenderPoints - k.points;
  } else {
    winner = defender;
    points = UNDERCUT + (k.points - defenderPoints);
  }
  s.scores[winner] += points;
  s.result = { knocker, winner, points, gin, undercut: winner === defender, laid, knockerMelds: k, defenderMelds: d, defenderPoints };
}

// ---------- The computer ----------

// After drawing, the best discard: the card whose loss leaves the least
// deadwood (ties: throw the higher card).
function bestDiscard(s, hand) {
  let best = null;
  for (const c of hand) {
    if (c === s.drawnFromDiscard) continue;
    const pts = deadwoodOf(hand.filter((x) => x !== c));
    if (!best || pts < best.pts || (pts === best.pts && value(c) > value(best.c))) best = { c, pts };
  }
  return best;
}

const LEVELS = {
  easy: { knockAt: 3, noise: 0.35, takeGain: 6 },
  medium: { knockAt: 7, noise: 0.1, takeGain: 3 },
  hard: { knockAt: 10, noise: 0, takeGain: 1 },
};

// Decide the draw: 'discard' if the top card helps enough, else 'stock'.
export function chooseDraw(s, level = 'medium', random = Math.random) {
  const L = LEVELS[level] || LEVELS.medium;
  const hand = s.hands[s.turn];
  const top = s.discard[s.discard.length - 1];
  if (top == null || !s.stock.length) return s.stock.length ? 'stock' : 'discard';
  const now = deadwoodOf(hand);
  const withTop = bestDiscard({ ...s, drawnFromDiscard: top }, [...hand, top]);
  if (withTop && now - withTop.pts >= L.takeGain && random() > L.noise / 2) return 'discard';
  return 'stock';
}

// Decide the discard after drawing: { card, knock }.
export function chooseDiscard(s, level = 'medium', random = Math.random) {
  const L = LEVELS[level] || LEVELS.medium;
  const hand = s.hands[s.turn];
  let pick = bestDiscard(s, hand);
  if (random() < L.noise) {
    const others = hand.filter((c) => c !== s.drawnFromDiscard);
    const c = others[Math.floor(random() * others.length)];
    pick = { c, pts: deadwoodOf(hand.filter((x) => x !== c)) };
  }
  const knock = pick.pts <= Math.min(KNOCK_MAX, L.knockAt);
  return { card: pick.c, knock };
}
