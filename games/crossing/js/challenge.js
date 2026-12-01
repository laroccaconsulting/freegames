// Crossing's cartridge for The Long Game: get a number of ducklings home.
// Stars come from lives lost: none 3, one 2. Pure (no DOM); app.js plays
// it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [ducklings home, speed ×, lives] by rank 1..10.
const RUNS = [
  [1, 0.8, 3],
  [2, 0.8, 3],
  [2, 0.9, 3],
  [3, 0.9, 3],
  [3, 1, 3],
  [4, 1, 3],
  [4, 1.1, 3],
  [5, 1.1, 3],
  [6, 1.15, 3],
  [6, 1.25, 2],
];

export const cartridge = {
  slug: 'crossing',
  name: 'Crossing',
  kinds: {
    cross: {
      name: 'Duckling Run',
      attrs: ['reflex'],
      blurb: 'Hop across the road and the river to the nests at the top.',
      mods: [],
      make(rank, seed) {
        const [homes, speed, lives] = RUNS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'crossing', kind: 'cross', homes, speed, lives, seed, limit: Math.round(30 + homes * 32) };
      },
      describe: (s) => `${s.homes} duckling${s.homes > 1 ? 's' : ''} home · ${s.lives} lives${s.speed > 1 ? ' · fast' : ''}`,
      assist: {
        name: 'Lollipop Sign',
        desc: 'Duckling Runs: traffic and logs move a fifth slower.',
        apply: (s) => ({ ...s, speed: Math.round(s.speed * 80) / 100 }),
      },
      // outcome.lost: lives lost
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const lost = outcome.lost ?? 2;
        return { won: true, stars: lost === 0 ? 3 : lost === 1 ? 2 : 1, p: 1 };
      },
    },
  },
};
