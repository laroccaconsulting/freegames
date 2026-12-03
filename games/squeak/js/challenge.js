// Squeak's cartridges for The Long Game. Crumb Run: clear one maze.
// Turn the Tables: send a number of cats home with big cheese. Stars by
// time against the limit. Pure (no DOM); app.js plays them.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));

export const cartridge = {
  slug: 'squeak',
  name: 'Squeak',
  kinds: {
    maze: {
      name: 'Crumb Run',
      attrs: ['reflex'],
      blurb: 'Swipe to steer the mouse. Eat every crumb in the hedge maze; dodge the cats.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        return { game: 'squeak', kind: 'maze', level: r, cats: r <= 2 ? 3 : 4, lives: r <= 5 ? 3 : 2, seed, limit: 120 + r * 6 };
      },
      describe: (s) => `Maze ${s.level} · ${s.cats} cats · ${s.lives} lives`,
      assist: {
        name: 'Spare Whisker',
        desc: 'Crumb Runs and Turn the Tables: one more life.',
        apply: (s) => ({ ...s, lives: s.lives + 1 }),
      },
      grade: gradeByTime,
    },
    tables: {
      name: 'Turn the Tables',
      attrs: ['reflex', 'strategy'],
      blurb: 'Eat big cheese, then chase. Send enough scared cats home to their basket.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const need = 2 + Math.ceil(r * 0.7);
        return { game: 'squeak', kind: 'tables', level: Math.ceil(r / 2), cats: 4, lives: 2, need, seed, limit: 70 + need * 12 };
      },
      describe: (s) => `Send ${s.need} cats home · ${s.lives} lives`,
      assist: {
        name: 'Spare Whisker',
        desc: 'Crumb Runs and Turn the Tables: one more life.',
        apply: (s) => ({ ...s, lives: s.lives + 1 }),
      },
      grade: gradeByTime,
    },
  },
};
