// Words' cartridge for The Long Game: two kinds of fight.
//   ladder: climb from one word to another, one letter at a time
//   wheel:  find enough words in a nine-letter wheel before time runs out
//   code:   crack a codeword (every letter a number) before time runs out
//   grid:   trace words through a 4×4 grid to reach a points target
//   search: find every hidden word in a word search
//   anagram: unscramble a run of words
//   crypto: decode a famous line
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
    code: {
      name: 'Cipher Grid',
      attrs: ['lore', 'logic'],
      blurb: 'Every letter is a number. Crack the code before time runs out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const size = [9, 9, 9, 10, 10, 10, 11, 11, 12, 12][Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'words', kind: 'code', size, seed, limit: Math.round(90 + size * size * (1.9 - 0.3 * tOf(rank))), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.size}×${s.size} codeword`,
      assist: {
        name: 'Frequency Table',
        desc: 'Cipher Grids get 40% more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.4) }),
      },
      grade: gradeByTime,
    },
    grid: {
      name: 'Letter Grid',
      attrs: ['lore', 'reflex'],
      blurb: 'Trace words through neighbouring letters to reach the points target.',
      mods: [],
      make(rank, seed) {
        const share = Math.round(100 * (0.12 + 0.28 * tOf(rank))) / 100;
        return { game: 'words', kind: 'grid', share, seed, limit: Math.round(150 + 50 * tOf(rank)) };
      },
      describe: (s) => `Score ${Math.round(s.share * 100)}% of the grid's common points`,
      assist: {
        name: 'Magnifying Glass',
        desc: 'Letter Grids ask for a quarter fewer points.',
        apply: (s) => ({ ...s, share: Math.round(s.share * 75) / 100 }),
      },
      grade: gradeByTime,
    },
    search: {
      name: 'Hidden Words',
      attrs: ['lore'],
      blurb: 'Find every word hidden in the letters: across, down and diagonal.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const size = [8, 8, 9, 9, 10, 10, 11, 11, 12, 12][Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'words', kind: 'search', size, seed, limit: Math.round(40 + size * 20 + (size - 8) * 12 - 20 * tOf(rank)), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.size}×${s.size} word search · find them all`,
      assist: {
        name: 'Highlighter',
        desc: 'Hidden Words get 40% more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.4) }),
      },
      grade: gradeByTime,
    },
    anagram: {
      name: 'Anagrams',
      attrs: ['lore', 'reflex'],
      blurb: 'Unscramble every word before time runs out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const lengths = [[5, 5, 5, 6], [5, 5, 6, 6], [5, 6, 6, 6], [5, 6, 6, 7], [6, 6, 7, 7], [6, 6, 7, 7, 7], [6, 7, 7, 7, 8], [6, 7, 7, 8, 8], [7, 7, 8, 8, 8], [7, 8, 8, 8, 9]][Math.max(0, Math.min(9, Math.round(rank) - 1))];
        const limit = Math.round(lengths.reduce((t, n) => t + 6 + n * 4.5, 20) * (1.1 - 0.2 * tOf(rank)));
        return { game: 'words', kind: 'anagram', lengths, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.lengths.length} words · ${s.lengths[0]}–${s.lengths[s.lengths.length - 1]} letters`,
      assist: {
        name: 'Letter Tiles',
        desc: 'Anagrams get 40% more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.4) }),
      },
      grade: gradeByTime,
    },
    crypto: {
      name: 'Cryptogram',
      attrs: ['lore', 'logic'],
      blurb: 'Every letter of a famous line is swapped for another. Decode it.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [given, maxLength] = [[6, 45], [5, 50], [5, 60], [4, 60], [4, 70], [3, 75], [3, 85], [2, 90], [2, 110], [1, 140]][Math.max(0, Math.min(9, Math.round(rank) - 1))];
        const limit = Math.round((90 + maxLength * 2.4) * (1.1 - 0.15 * tOf(rank)));
        return { game: 'words', kind: 'crypto', given, maxLength, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `A coded line · ${s.given} letter${s.given > 1 ? 's' : ''} given`,
      assist: {
        name: 'Cipher Wheel',
        desc: 'Cryptograms give 2 more letters.',
        apply: (s) => ({ ...s, given: s.given + 2 }),
      },
      grade: gradeByTime,
    },
  },
};

// Points a grid fight needs, from the puzzle's common words.
export const gridTarget = (spec, commonPoints) => Math.max(4, Math.ceil(commonPoints * spec.share));

// How many words a wheel fight needs, from the puzzle's common words.
export const wheelTarget = (spec, common) => Math.max(3, Math.ceil(common * spec.share));
