// Blocks' cartridge for The Long Game: place pieces and clear lines until
// you reach the score, before the board jams or time runs out. Targets come
// from the bot's pace (about 11 points a piece). Pure (no DOM).
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

const TARGETS = [80, 120, 170, 220, 280, 340, 410, 480, 560, 650];

export const cartridge = {
  slug: 'blocks',
  name: 'Blocks',
  kinds: {
    build: {
      name: 'Stonemason',
      attrs: ['craft'],
      blurb: 'Fit the pieces on the board and clear lines to reach the score.',
      mods: [],
      make(rank, seed) {
        const target = TARGETS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'blocks', kind: 'build', target, seed, limit: Math.round(35 + target * 0.42) };
      },
      describe: (s) => `Score ${s.target} on an 8×8 board`,
      assist: {
        name: 'Mason’s Square',
        desc: 'Stonemason targets are a fifth lower.',
        apply: (s) => ({ ...s, target: Math.round(s.target * 0.8) }),
      },
      grade: gradeByTime,
    },
  },
};
