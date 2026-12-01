// Skyguard's cartridge for The Long Game: hold out for a number of waves.
// Stars come from the cities left standing: 5 or 6 earn 3, 3 or 4 earn 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [waves to hold, speed ×] by rank 1..10.
const NIGHTS = [
  [1, 0.8],
  [2, 0.8],
  [2, 0.9],
  [3, 0.9],
  [3, 1],
  [4, 1],
  [4, 1.1],
  [5, 1.1],
  [5, 1.2],
  [6, 1.25],
];

export const cartridge = {
  slug: 'skyguard',
  name: 'Skyguard',
  kinds: {
    defend: {
      name: 'Night Defence',
      attrs: ['reflex', 'strategy'],
      blurb: 'Burst interceptors in the sky and keep the missiles off your cities.',
      mods: [],
      make(rank, seed) {
        const [waves, speed] = NIGHTS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'skyguard', kind: 'defend', waves, speed, seed, limit: Math.round(40 + waves * 55 / speed) };
      },
      describe: (s) => `Hold ${s.waves} wave${s.waves > 1 ? 's' : ''}${s.speed > 1 ? ' · fast' : ''}`,
      assist: {
        name: 'Searchlights',
        desc: 'Night Defences: the missiles fall a fifth slower.',
        apply: (s) => ({ ...s, speed: Math.round(s.speed * 80) / 100 }),
      },
      // outcome.cities: cities left standing
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const c = outcome.cities ?? 1;
        return { won: true, stars: c >= 5 ? 3 : c >= 3 ? 2 : 1, p: 1 };
      },
    },
  },
};
