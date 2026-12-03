// Bluff (liar's dice): everyone shakes five dice under a cup and looks only
// at their own. In turn, each player raises the bid ("four 5s": at least
// four dice on the whole table show a five) or calls the last bid a bluff.
// With wilds on (the default), ones are skulls: they count as any face, so
// bids are on twos to sixes. With wilds off, every face is plain and biddable.
// On a call, every cup is lifted: if
// the bid was there, the caller loses a die; if not, the bidder does. The
// loser starts the next round. Lose your last die and you're out; the last
// player with dice wins. Pure (no DOM), seeded.
//
// state: { players: [{ name, dice: [faces], count }], turn, bid: { q, f, by } | null,
//          round, seed, wild, history: [bids this round], last: reveal | null, winner }

import { mulberry32 } from '../core/rng.js';
import { hashSeed } from '../core/golf.js';

export const FACES = 6;

export function newGame({ names = ['You', 'Wren', 'Otto'], dice = 5, seed = 1, first = 0, wild = true } = {}) {
  const s = { players: names.map((name) => ({ name, count: dice, dice: [] })), turn: first, bid: null, round: 0, seed, wild: !!wild, history: [], last: null, winner: -1 };
  roll(s);
  return s;
}

// Shake every cup for a new round.
export function roll(s) {
  const random = mulberry32(hashSeed(`bluff:${s.seed}:${s.round}`));
  for (const p of s.players) p.dice = Array.from({ length: p.count }, () => 1 + Math.floor(random() * FACES));
  s.bid = null;
  s.history = [];
}

export const alive = (s) => s.players.map((p, i) => i).filter((i) => s.players[i].count > 0);
export const totalDice = (s) => s.players.reduce((n, p) => n + p.count, 0);
const nextAlive = (s, i) => {
  for (let k = 1; k <= s.players.length; k++) {
    const j = (i + k) % s.players.length;
    if (s.players[j].count > 0) return j;
  }
  return i;
};

// Is bid b higher than bid a? More dice (of any face), or the same number
// of dice on a higher face. With wilds on, ones are skulls and nobody bids on them.
export const isWild = (s) => s.wild !== false;
export const lowFace = (s) => (isWild(s) ? 2 : 1);
export const beats = (b, a) => !a || b.q > a.q || (b.q === a.q && b.f > a.f);
export const validBid = (s, b) => Number.isInteger(b.q) && b.q >= 1 && b.q <= totalDice(s) && b.f >= lowFace(s) && b.f <= FACES && beats(b, s.bid);

export function bid(s, b) {
  if (s.winner >= 0 || !validBid(s, b)) return false;
  s.bid = { q: b.q, f: b.f, by: s.turn };
  s.history.push(s.bid);
  s.turn = nextAlive(s, s.turn);
  return true;
}

// Does a die showing d count for face f? Skulls (wild ones) count for any face.
const counts = (s, d, f) => d === f || (isWild(s) && f !== 1 && d === 1);
// How many dice on the table count for face f.
export const countFace = (s, f) => s.players.reduce((n, p) => n + p.dice.filter((d) => counts(s, d, f)).length, 0);

// The player to move calls the last bid a bluff. Lifts the cups and settles it.
export function call(s) {
  if (s.winner >= 0 || !s.bid) return null;
  const caller = s.turn;
  const there = countFace(s, s.bid.f);
  const held = there >= s.bid.q;
  const loser = held ? caller : s.bid.by;
  const reveal = { bid: s.bid, caller, there, held, loser, dice: s.players.map((p) => p.dice.slice()) };
  s.players[loser].count--;
  s.last = reveal;
  const left = alive(s);
  if (left.length === 1) s.winner = left[0];
  s.round++;
  // The loser starts the next round (or the next player, if they're out).
  s.turn = s.players[loser].count > 0 ? loser : nextAlive(s, loser);
  roll(s);
  return reveal;
}

// ---------- The computer ----------

// Chance that at least q of n unknown dice show face f (p per die).
function atLeast(q, n, p) {
  if (q <= 0) return 1;
  if (q > n) return 0;
  let total = 0;
  let term = (1 - p) ** n; // P(k = 0)
  for (let k = 0; k <= n; k++) {
    if (k >= q) total += term;
    term = (term * (n - k) * p) / ((k + 1) * (1 - p));
  }
  return Math.min(1, total);
}

// How likely the bid b is to be on the table, from player i's view.
export function plausibility(s, i, b) {
  const mine = s.players[i].dice.filter((d) => counts(s, d, b.f)).length;
  const unknown = totalDice(s) - s.players[i].count;
  const p = isWild(s) && b.f !== 1 ? 1 / 3 : 1 / 6;
  return atLeast(b.q - mine, unknown, p);
}

const LEVELS = {
  easy: { call: 0.12, noise: 0.5, bluff: 0.3, weigh: 0 },
  medium: { call: 0.3, noise: 0.15, bluff: 0.1, weigh: 0 },
  hard: { call: 0.2, noise: 0.03, bluff: 0.06, weigh: 0 },
};

// The computer's move: { call: true } or { bid: { q, f } }.
export function choose(s, level = 'medium', random = Math.random) {
  const L = LEVELS[level] || LEVELS.medium;
  const i = s.turn;
  const pNow = s.bid ? plausibility(s, i, s.bid) + (random() - 0.5) * L.noise * 2 : 1;
  if (s.bid && pNow < L.call) return { call: true };
  // Every bid one step above, scored by how likely it is (and how much it
  // helps us: a face we hold). A little bluffing keeps it honest.
  const options = [];
  const base = s.bid ? s.bid.q : 1;
  for (let q = Math.max(1, base); q <= Math.min(totalDice(s), base + 2); q++) {
    for (let f = lowFace(s); f <= FACES; f++) {
      const b = { q, f };
      if (!beats(b, s.bid)) continue;
      const mine = s.players[i].dice.filter((d) => counts(s, d, f)).length;
      const v = plausibility(s, i, b) + mine * 0.03 + (random() - 0.5) * L.noise - (q - base) * 0.05;
      options.push({ b, v });
    }
  }
  if (!options.length) return { call: true };
  options.sort((a, c) => c.v - a.v);
  // A bluff now and then: a bid on a face we don't hold.
  if (random() < L.bluff && options.length > 3) return { bid: options[1 + Math.floor(random() * 2)].b };
  // If even the best raise is unlikely, call instead. Hard weighs the two:
  // calling wins when the bid is false; raising risks our own bid being called.
  if (s.bid && options[0].v < L.call * 0.8) return { call: true };
  if (s.bid && L.weigh && 1 - pNow > (1 - options[0].v) + L.weigh * 0.5 - 0.1) return { call: true };
  return { bid: options[0].b };
}
