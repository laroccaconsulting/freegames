// Backgammon's cartridge for The Long Game: a bear-off race. Both sides
// start past each other (no more hitting), within nine points of home, and
// race to bear off all fifteen checkers. The rank decides who starts with
// the shorter race. Stars come from the checkers the computer still had
// left when you finished: 5 or more 3, 2 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';
import { mulberry32 } from '../core/rng.js';

// [computer level, the computer's race minus yours in pips] by rank 1..10.
const RACES = [
  ['easy', 14],
  ['easy', 10],
  ['medium', 8],
  ['medium', 5],
  ['medium', 3],
  ['medium', 0],
  ['hard', 0],
  ['hard', -3],
  ['hard', -5],
  ['hard', -8],
];
const BASE_PIPS = 72;

// Fifteen checkers on points 1..9 adding up to `pips`, as counts per point.
export function spread(pips, random) {
  const pts = Array(10).fill(0);
  for (let k = 0; k < 15; k++) pts[1 + Math.floor(random() * 9)]++;
  const total = () => pts.reduce((s, n, p) => s + n * p, 0);
  for (let guard = 0; guard < 2000 && total() !== pips; guard++) {
    const up = total() < pips;
    const from = 1 + Math.floor(random() * 9);
    const to = from + (up ? 1 : -1);
    if (pts[from] && to >= 1 && to <= 9) {
      pts[from]--;
      pts[to]++;
    }
  }
  return pts;
}

// The board (engine layout) for a race: player 0 is you.
export function raceBoard(spec) {
  const board = Array(24).fill(0);
  spec.mine.forEach((n, pt) => pt && (board[pt - 1] += n));
  spec.theirs.forEach((n, pt) => pt && (board[24 - pt] -= n));
  return board;
}

export const cartridge = {
  slug: 'backgammon',
  name: 'Backgammon',
  kinds: {
    race: {
      name: 'Bear-off Race',
      attrs: ['fortune', 'strategy'],
      blurb: 'Bear off all fifteen checkers before the computer does.',
      mods: [],
      make(rank, seed) {
        const [level, lead] = RACES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        const random = mulberry32(seed);
        return { game: 'backgammon', kind: 'race', level, seed, mine: spread(BASE_PIPS, random), theirs: spread(BASE_PIPS + lead, random), lead, limit: 240 };
      },
      describe: (s) => `vs ${s.level} computer · ${s.lead > 0 ? `you lead by ${s.lead} pips` : s.lead < 0 ? `it leads by ${-s.lead} pips` : 'an even race'}`,
      assist: {
        name: 'Loaded Cup',
        desc: 'Bear-off Races start you 8 pips further ahead.',
        apply: (s) => ({ ...s, lead: s.lead + 8, theirs: spread(BASE_PIPS + s.lead + 8, mulberry32(s.seed + 1)) }),
      },
      // outcome.left: checkers the computer still had when you finished
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const left = outcome.left ?? 0;
        return { won: true, stars: left >= 5 ? 3 : left >= 2 ? 2 : 1, p: 1 };
      },
    },
  },
};
