// Stacker's cartridge for The Long Game: build a tower of a set height
// without missing. Stars come from perfect drops: 40% or more of them 3,
// 20% or more 2. Pure (no DOM); app.js plays it. The contract is in
// docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [blocks to stack, starting width, speed ×] by rank 1..10.
const TOWERS = [
  [8, 170, 0.85],
  [10, 165, 0.9],
  [12, 160, 0.95],
  [14, 160, 1],
  [16, 150, 1],
  [18, 150, 1.05],
  [20, 140, 1.1],
  [22, 140, 1.15],
  [25, 130, 1.2],
  [28, 120, 1.25],
];

export const cartridge = {
  slug: 'stacker',
  name: 'Stacker',
  kinds: {
    tower: {
      name: 'Tower Drop',
      attrs: ['reflex'],
      blurb: 'Drop sliding blocks into a tower. Miss once and it falls.',
      mods: [],
      make(rank, seed) {
        const [target, width, speed] = TOWERS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'stacker', kind: 'tower', target, width, speed, seed, limit: Math.round(30 + target * 6) };
      },
      describe: (s) => `${s.target} blocks high${s.speed > 1 ? ' · fast' : ''}`,
      assist: {
        name: 'Plumb Bob',
        desc: 'Tower Drops start 30 units wider and a little slower.',
        apply: (s) => ({ ...s, width: s.width + 30, speed: Math.round(s.speed * 90) / 100 }),
      },
      // outcome: { perfects, drops }
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const share = (outcome.perfects || 0) / Math.max(1, outcome.drops || spec.target);
        return { won: true, stars: share >= 0.4 ? 3 : share >= 0.2 ? 2 : 1, p: 1 };
      },
    },
  },
};
