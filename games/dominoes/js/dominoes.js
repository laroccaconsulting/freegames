// Dominoes, the draw game: a double-six set, seven tiles each, the rest
// face down in the boneyard. Play a tile that matches either open end of
// the line; if you can't, draw from the boneyard until you can (or pass
// once it's empty). First to empty their hand wins the round and scores the
// pips left in the other hand. If nobody can move, the lighter hand wins
// the difference. Pure (no DOM), seeded.
//
// Tiles are [a, b] with a <= b. state: { hands: [[tile]×2], bone: [tile],
//   line: [{ t: [l, r] (as laid, left to right), double }], turn: 0 | 1,
//   scores: [n, n], round, winner (of the round: -1 playing, 0, 1, 2 = tie),
//   passes, drew: [count this turn] }

import { mulberry32, shuffle } from '../core/rng.js';

export const SET = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) SET.push([a, b]);
export const pips = (t) => t[0] + t[1];
export const handPips = (h) => h.reduce((n, t) => n + pips(t), 0);
const same = (x, y) => x[0] === y[0] && x[1] === y[1];

export function deal(seed, round = 0, scores = [0, 0], first = null) {
  const random = mulberry32(seed * 31 + round * 7919);
  const tiles = shuffle(SET.map((t) => t.slice()), random);
  const hands = [tiles.slice(0, 7), tiles.slice(7, 14)];
  const s = { hands, bone: tiles.slice(14), line: [], turn: 0, scores: scores.slice(), round, winner: -1, passes: 0, seed, lastBlock: false };
  // The highest double starts (else the heaviest tile); that player leads.
  if (first == null) {
    let best = null;
    hands.forEach((h, p) =>
      h.forEach((t) => {
        const v = (t[0] === t[1] ? 100 : 0) + pips(t);
        if (!best || v > best.v) best = { p, v };
      }),
    );
    s.turn = best.p;
  } else s.turn = first;
  return s;
}

export const ends = (s) => (s.line.length ? [s.line[0].t[0], s.line[s.line.length - 1].t[1]] : null);

// Every legal play for the player to move: { tile, side: 'L' | 'R' }.
export function plays(s, p = s.turn) {
  const e = ends(s);
  const out = [];
  for (const tile of s.hands[p]) {
    if (!e) {
      out.push({ tile, side: 'R' });
      continue;
    }
    if (tile[0] === e[0] || tile[1] === e[0]) out.push({ tile, side: 'L' });
    if ((tile[0] === e[1] || tile[1] === e[1]) && !(e[0] === e[1] && out.some((o) => same(o.tile, tile)))) out.push({ tile, side: 'R' });
  }
  return out;
}

export function play(s, tile, side) {
  if (s.winner >= 0) return false;
  const p = s.turn;
  if (!plays(s, p).some((o) => same(o.tile, tile) && o.side === side)) return false;
  s.hands[p] = s.hands[p].filter((t) => !same(t, tile));
  const e = ends(s);
  const double = tile[0] === tile[1];
  if (!e) s.line.push({ t: [tile[0], tile[1]], double });
  else if (side === 'L') s.line.unshift({ t: tile[1] === e[0] ? [tile[0], tile[1]] : [tile[1], tile[0]], double });
  else s.line.push({ t: tile[0] === e[1] ? [tile[0], tile[1]] : [tile[1], tile[0]], double });
  s.passes = 0;
  if (!s.hands[p].length) return settle(s, p), true;
  s.turn = 1 - p;
  return true;
}

// Draw one tile from the boneyard (only when you have no play).
export function draw(s) {
  if (s.winner >= 0 || plays(s).length || !s.bone.length) return null;
  const t = s.bone.pop();
  s.hands[s.turn].push(t);
  return t;
}

// Pass (only when you can't play and the boneyard is empty).
export function pass(s) {
  if (s.winner >= 0 || plays(s).length || s.bone.length) return false;
  s.passes++;
  if (s.passes >= 2) {
    // Blocked: the lighter hand wins the difference.
    const [a, b] = s.hands.map(handPips);
    s.lastBlock = true;
    if (a === b) s.winner = 2;
    else settle(s, a < b ? 0 : 1, true);
    return true;
  }
  s.turn = 1 - s.turn;
  return true;
}

function settle(s, w, blocked = false) {
  const other = handPips(s.hands[1 - w]);
  const pts = blocked ? other - handPips(s.hands[w]) : other;
  s.scores[w] += pts;
  s.winner = w;
  s.won = pts;
}

// ---------- The computer ----------

// easy: any play; medium: the heaviest play, doubles first; hard: also keeps
// a spread of numbers and steers the ends towards numbers the rival lacks
// (seen from what made them draw or pass).
export function choose(s, level = 'medium', random = Math.random, lacks = []) {
  const options = plays(s);
  if (!options.length) return null;
  if (level === 'easy') return options[Math.floor(random() * options.length)];
  const hand = s.hands[s.turn];
  const count = (n) => hand.filter((t) => t[0] === n || t[1] === n).length;
  const e = ends(s);
  let best = null;
  let bestV = -Infinity;
  for (const o of options) {
    let v = pips(o.tile) + (o.tile[0] === o.tile[1] ? 4 : 0) + random() * 0.5;
    if (level === 'hard' && e) {
      const open = o.side === 'L' ? (o.tile[0] === e[0] ? o.tile[1] : o.tile[0]) : o.tile[0] === e[1] ? o.tile[1] : o.tile[0];
      v += count(open) * 2.5; // an end we can follow
      if (lacks.includes(open)) v += 6; // an end they can't
    }
    if (v > bestV) [best, bestV] = [o, v];
  }
  return best;
}
