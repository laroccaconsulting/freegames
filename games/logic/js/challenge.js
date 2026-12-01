// Logic's cartridge for The Long Game: one of the eight puzzles, chosen by
// the seed, solved against the clock. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// Mode ids and names (the same as js/modes.js, kept here so the cartridge
// stays free of the views).
const MODES = { stars: 'Star Battle', calc: 'Calcudoku', bridges: 'Bridges', futoshiki: 'Futoshiki', skyscrapers: 'Skyscrapers', lightup: 'Light Up', tents: 'Tents', kakuro: 'Kakuro' };
const IDS = Object.keys(MODES);
// [size, seconds] by rank 1..10.
const RANKS = [
  ['small', 150],
  ['small', 140],
  ['small', 130],
  ['medium', 270],
  ['medium', 255],
  ['medium', 240],
  ['medium', 225],
  ['large', 420],
  ['large', 390],
  ['large', 360],
];

export const cartridge = {
  slug: 'logic',
  name: 'Logic',
  kinds: {
    puzzle: {
      name: 'Logic Puzzle',
      attrs: ['logic'],
      blurb: 'Solve the puzzle: Star Battle, Calcudoku, Bridges and more.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [size, limit] = RANKS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'logic', kind: 'puzzle', mode: IDS[seed % IDS.length], size, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${MODES[s.mode]} · ${s.size}`,
      assist: {
        name: 'Graph Paper',
        desc: 'Logic Puzzles are always the small size.',
        apply: (s) => ({ ...s, size: 'small', limit: Math.max(90, Math.round(s.limit * 0.7)) }),
      },
      grade: gradeByTime,
    },
  },
};
