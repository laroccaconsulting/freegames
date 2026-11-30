// Words' cartridge for The Long Game: two kinds of fight.
//   ladder: climb from one word to another, one letter at a time
//   wheel:  find enough words in a nine-letter wheel before time runs out
// Pure (no DOM); app.js plays them. The contract is in docs/longgame.md.

import { clamp, tOf, gradeByTime } from '../core/challenge.js';

// [length, shortest way at least, at most] by rank 1..10.
const LADDERS = [
  [4, 3, 4],
  [4, 4, 5],
  [4, 4, 6],
  [4, 5, 7],
  [5, 3, 5],
  [5, 4, 6],
  [5, 5, 7],
  [5, 5, 8],
  [5, 6, 8],
  [5, 7, 9],
];

export const cartridge = {
  slug: 'words',
  name: 'Words',
  kinds: {
    ladder: {
      name: 'Word Ladder',
      attrs: ['lore'],
      blurb: 'Change one letter at a time to climb from the first word to the last.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [length, min, max] = LADDERS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'words', kind: 'ladder', length, min, max, seed, limit: Math.round(50 + max * (30 - 1.5 * rank)), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.length}-letter words · ${s.min}–${s.max} steps`,
      assist: {
        name: 'Rhyming Dictionary',
        desc: 'Word Ladders get 40% more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.4) }),
      },
      // Stars from steps against the shortest way; a hint costs a star.
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const over = (outcome.steps ?? 99) - (outcome.par ?? 0);
        const base = over <= 0 ? 3 : over <= 2 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
    wheel: {
      name: 'Word Wheel',
      attrs: ['lore'],
      blurb: 'Find enough words using the middle letter before time runs out.',
      mods: [],
      make(rank, seed) {
        const share = Math.round(100 * (0.14 + 0.3 * tOf(rank))) / 100;
        return { game: 'words', kind: 'wheel', share, seed, limit: Math.round(150 + 60 * tOf(rank)) };
      },
      describe: (s) => `Find ${Math.round(s.share * 100)}% of the words`,
      grade: gradeByTime,
    },
  },
};

// How many words a wheel fight needs, from the puzzle's common words.
export const wheelTarget = (spec, common) => Math.max(3, Math.ceil(common * spec.share));
