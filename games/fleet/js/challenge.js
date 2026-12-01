// Fleet's cartridge for The Long Game: sink a hidden fleet before your
// shells run out. Stars come from shots against the Hard computer's count.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// Shells beyond par by rank 1..10.
const SPARE = [26, 24, 21, 18, 16, 14, 12, 10, 8, 6];

export const cartridge = {
  slug: 'fleet',
  name: 'Fleet',
  kinds: {
    hunt: {
      name: 'Hidden Fleet',
      attrs: ['fortune'],
      blurb: 'Sink all five ships before your shells run out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const spare = SPARE[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'fleet', kind: 'hunt', spare, seed, limit: 200, silence: Boolean(mods.silence) };
      },
      describe: (s) => `10×10 sea · par +${s.spare} shells`,
      assist: {
        name: 'Spyglass',
        desc: 'Hidden Fleets give you 8 more shells.',
        apply: (s) => ({ ...s, spare: s.spare + 8 }),
      },
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const over = (outcome.shots ?? 99) - (outcome.par ?? 0);
        const base = over <= 0 ? 3 : over <= 6 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};
