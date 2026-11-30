// Code Breaker's cartridge for The Long Game: crack a lock in a set number
// of guesses. Stars come from guesses against the solver's par.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [pegs, colours, guesses allowed] by rank 1..10.
const LOCKS = [
  [3, 5, 7],
  [4, 5, 8],
  [4, 6, 9],
  [4, 6, 8],
  [4, 6, 7],
  [5, 6, 9],
  [5, 7, 9],
  [5, 7, 8],
  [5, 8, 9],
  [5, 8, 8],
];

export const cartridge = {
  slug: 'codebreaker',
  name: 'Code Breaker',
  kinds: {
    lock: {
      name: 'Code Lock',
      attrs: ['logic'],
      icon: 'lock',
      blurb: 'Crack the colour code before you run out of guesses.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [pegs, colors, rows] = LOCKS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'codebreaker', kind: 'lock', pegs, colors, rows, seed, limit: 60 + rows * 20, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.pegs} pegs · ${s.colors} colours · ${s.rows} guesses`,
      assist: {
        name: 'Stethoscope',
        desc: 'Code Locks allow one more guess.',
        apply: (s) => ({ ...s, rows: s.rows + 1 }),
      },
      // Stars: at or under par 3, one over 2, else 1; a hint costs a star.
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const over = (outcome.guesses ?? spec.rows) - (outcome.par ?? spec.rows);
        const base = over <= 0 ? 3 : over === 1 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};
