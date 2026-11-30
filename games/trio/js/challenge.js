// Trio's cartridge for The Long Game: clear a stack of tiles, three of a
// kind at a time, without filling the tray. Stars from the tray's peak
// against par; a full tray loses. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';

// The Trio level whose layout a rank uses (see js/levels.js).
const LEVELS = [1, 3, 6, 10, 15, 21, 29, 35, 42, 51];

export const cartridge = {
  slug: 'trio',
  name: 'Trio',
  kinds: {
    stack: {
      name: 'Tile Stack',
      attrs: ['logic'],
      blurb: 'Take tiles three of a kind at a time. Seven in the tray and you lose.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const i = Math.max(0, Math.min(9, Math.round(rank) - 1));
        return { game: 'trio', kind: 'stack', level: LEVELS[i], seed, limit: 70 + i * 22, silence: Boolean(mods.silence) };
      },
      describe: (s) => `Stack ${s.level < 10 ? 'small' : s.level < 30 ? 'tall' : 'towering'} · tray of 7`,
      assist: {
        name: 'Deep Pockets',
        desc: 'Tile Stacks are a size smaller.',
        apply: (s) => ({ ...s, level: LEVELS[Math.max(0, LEVELS.indexOf(s.level) - 2)] ?? 1 }),
      },
      // outcome.moves is the tray's peak.
      grade: gradeByMoves(1),
    },
  },
};
