// Twenty-One's cartridges for The Long Game. Hot Streak: grow a small
// stack of chips to a target within a number of hands. By the Book: play
// a run of hands making the textbook play nearly every time. Pure (no
// DOM); app.js plays them. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));

export const cartridge = {
  slug: 'twentyone',
  name: 'Twenty-One',
  kinds: {
    streak: {
      name: 'Hot Streak',
      attrs: ['fortune'],
      blurb: 'Start with 100 chips. Reach the target before the hands run out or the chips do.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const target = 130 + r * 10;
        const hands = 12 + Math.round(r * 0.8);
        return { game: 'twentyone', kind: 'streak', bank: 100, target, hands, seed, limit: 60 + hands * 12 };
      },
      describe: (s) => `100 → ${s.target} chips in ${s.hands} hands`,
      assist: {
        name: 'Lucky Chip',
        desc: 'Hot Streaks: start with 120 chips.',
        apply: (s) => ({ ...s, bank: 120 }),
      },
      grade: gradeByTime,
    },
    book: {
      name: 'By the Book',
      attrs: ['logic', 'lore'],
      blurb: 'Play every hand the textbook way: when to hit, stand, double, split or give up.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const hands = 6 + r;
        const allow = r <= 3 ? 2 : r <= 7 ? 1 : 0;
        return { game: 'twentyone', kind: 'book', hands, allow, seed, limit: 40 + hands * 10 };
      },
      describe: (s) => `${s.hands} hands · ${s.allow ? `${s.allow} slip${s.allow > 1 ? 's' : ''} allowed` : 'no slips'}`,
      assist: {
        name: 'Crib Sheet',
        desc: 'By the Book: one more slip allowed.',
        apply: (s) => ({ ...s, allow: s.allow + 1 }),
      },
      grade: gradeByTime,
    },
  },
};
