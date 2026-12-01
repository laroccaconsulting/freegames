// Solitaire's cartridge for The Long Game: a FreeCell deal (nearly every
// one can be won, and it is all skill) with a number of cards to send to
// the foundations before time runs out. Stars by time; a hint costs a star.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// Cards to send home, by rank 1..10 (52 is the whole deal).
const TARGETS = [8, 10, 13, 16, 19, 22, 26, 30, 36, 44];

export const cartridge = {
  slug: 'solitaire',
  name: 'Solitaire',
  kinds: {
    cells: {
      name: 'Free Cells',
      attrs: ['logic', 'craft'],
      blurb: 'A FreeCell deal: send cards home to the foundations before time runs out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const target = TARGETS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        // Microsoft-numbered deals 1..32000, skipping the one that can't be won.
        let deal = 1 + (seed % 32000);
        if (deal === 11982) deal++;
        return { game: 'solitaire', kind: 'cells', target, deal, seed, limit: Math.round(70 + target * 7), silence: Boolean(mods.silence) };
      },
      describe: (s) => `FreeCell #${s.deal} · send ${s.target} cards home`,
      assist: {
        name: 'Spare Cell',
        desc: 'Free Cells ask for 6 fewer cards home.',
        apply: (s) => ({ ...s, target: Math.max(4, s.target - 6) }),
      },
      grade: gradeByTime,
    },
  },
};
