// Neon's cartridge for The Long Game: hold the arena for a while. Stars from
// lives kept: none lost 3, one lost 2. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [seconds to survive, pace, lives] by rank 1..10.
const ARENAS = [
  [30, 0.8, 3],
  [40, 0.85, 3],
  [45, 0.95, 3],
  [55, 1, 3],
  [60, 1.05, 2],
  [70, 1.1, 3],
  [75, 1.2, 2],
  [85, 1.25, 2],
  [90, 1.35, 2],
  [100, 1.45, 2],
];

export const cartridge = {
  slug: 'neon',
  name: 'Neon',
  kinds: {
    arena: {
      name: 'Neon Arena',
      attrs: ['reflex'],
      blurb: 'Left thumb flies, right thumb aims. Outlast the swarm.',
      mods: [],
      make(rank, seed) {
        const [survive, pace, lives] = ARENAS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'neon', kind: 'arena', survive, pace, lives, bombs: 2, seed, limit: survive + 30 };
      },
      describe: (s) => `Hold ${s.survive} s · ${s.lives} lives · ${s.bombs} bombs`,
      assist: {
        name: 'Spare Battery',
        desc: 'Neon Arenas: one more bomb.',
        apply: (s) => ({ ...s, bombs: s.bombs + 1 }),
      },
      // outcome.lost: lives lost on the way
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const lost = outcome.lost ?? 0;
        return { won: true, stars: lost === 0 ? 3 : lost === 1 ? 2 : 1, p: 1 };
      },
    },
  },
};
