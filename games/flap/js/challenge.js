// Flap's cartridge for The Long Game: fly through enough gates in one
// flight. A crash ends the fight. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

const GATES = [5, 7, 9, 12, 15, 18, 22, 26, 31, 38];

export const cartridge = {
  slug: 'flap',
  name: 'Flap',
  kinds: {
    gates: {
      name: 'Flight of Gates',
      attrs: ['reflex'],
      blurb: 'Tap to flap. Fly through the gates; touch nothing.',
      mods: [],
      make(rank, seed) {
        const gates = GATES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'flap', kind: 'gates', gates, seed, limit: Math.round(25 + gates * 2.6) };
      },
      describe: (s) => `Fly through ${s.gates} gates`,
      assist: {
        name: 'Tailwind',
        desc: 'Flights of Gates are a quarter shorter.',
        apply: (s) => ({ ...s, gates: Math.max(3, Math.round(s.gates * 0.75)) }),
      },
      grade: gradeByTime,
    },
  },
};
