// Wand's cartridge for The Long Game: the Practice Chamber's trials (light
// the candle, douse the brazier, and so on), drawn as glyphs against the
// clock. Stars by time. Pure (no DOM); app.js plays it. The contract is in
// docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// Trials to finish by rank 1..10 (the chamber has ten).
const TARGETS = [3, 4, 4, 5, 6, 6, 7, 8, 9, 10];

export const cartridge = {
  slug: 'wand',
  name: 'Wand',
  kinds: {
    trials: {
      name: 'Spell Trials',
      attrs: ['craft', 'lore'],
      blurb: 'Trace spells in the Practice Chamber and finish its trials.',
      mods: [],
      make(rank, seed) {
        const target = TARGETS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'wand', kind: 'trials', target, seed, limit: Math.round(45 + target * 22) };
      },
      describe: (s) => `The Practice Chamber · ${s.target} trials`,
      assist: {
        name: 'Steady Hand',
        desc: 'Spell Trials ask for 2 fewer trials.',
        apply: (s) => ({ ...s, target: Math.max(2, s.target - 2) }),
      },
      grade: gradeByTime,
    },
  },
};
