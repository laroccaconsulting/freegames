// Tumble's cartridges for The Long Game. Line Clear: clear a number of
// lines. Dig Out: clear rows of junk from the bottom of the well. Stars by
// time against the limit. Pure (no DOM); app.js plays them.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));

export const cartridge = {
  slug: 'tumble',
  name: 'Tumble',
  kinds: {
    lines: {
      name: 'Line Clear',
      attrs: ['reflex', 'craft'],
      blurb: 'Turn and drop the falling shapes to fill rows. Clear enough lines.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const goal = 6 + r * 2;
        const level = 1 + Math.floor(r * 0.7);
        return { game: 'tumble', kind: 'lines', mode: 'sprint', goal, level, seed, limit: 30 + goal * 7 };
      },
      describe: (s) => `${s.goal} lines · speed ${s.level}`,
      assist: {
        name: 'Slow Fall',
        desc: 'Line Clears: the shapes fall two speeds slower.',
        apply: (s) => ({ ...s, level: Math.max(1, s.level - 2) }),
      },
      grade: gradeByTime,
    },
    dig: {
      name: 'Dig Out',
      attrs: ['craft', 'logic'],
      blurb: 'Junk fills the bottom of the well, one gap per row. Clear every junk row.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const garbage = 3 + Math.ceil(r * 0.8);
        const level = 1 + Math.floor(r / 2);
        return { game: 'tumble', kind: 'dig', mode: 'dig', garbage, level, seed, limit: 30 + garbage * 14 };
      },
      describe: (s) => `${s.garbage} junk rows · speed ${s.level}`,
      assist: {
        name: 'Shovel',
        desc: 'Dig Outs: two fewer junk rows.',
        apply: (s) => ({ ...s, garbage: Math.max(2, s.garbage - 2) }),
      },
      grade: gradeByTime,
    },
  },
};
