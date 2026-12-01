// Hearts's cartridge for The Long Game: play one hand (passing three cards
// first) and take no more points than the target. Shooting the moon counts
// as taking none. Stars: a clean hand 3, half the target or less 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// Most points you may take, by rank 1..10 (26 in a hand).
const TARGETS = [12, 10, 9, 8, 7, 6, 5, 4, 3, 3];

export const cartridge = {
  slug: 'hearts',
  name: 'Hearts',
  kinds: {
    hand: {
      name: 'Bleeding Hearts',
      attrs: ['strategy', 'fortune'],
      blurb: 'Play one hand of Hearts and take few points. Or take them all.',
      mods: [],
      make(rank, seed) {
        const target = TARGETS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'hearts', kind: 'hand', target, seed, limit: 300 };
      },
      describe: (s) => `One hand · take ${s.target} points or fewer`,
      assist: {
        name: 'Card Counter',
        desc: 'Bleeding Hearts let you take 4 more points.',
        apply: (s) => ({ ...s, target: s.target + 4 }),
      },
      // outcome.points: what you took this hand (0 if you shot the moon)
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const pts = outcome.points ?? spec.target;
        return { won: true, stars: pts === 0 ? 3 : pts <= spec.target / 2 ? 2 : 1, p: 1 };
      },
    },
  },
};
