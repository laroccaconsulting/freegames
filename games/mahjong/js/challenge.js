// Mahjong's cartridge for The Long Game: match every tile off a layout
// before time runs out. Every deal can be won; a hint or a shuffle costs a
// star. Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [layout, seconds] by rank 1..10 (Quick 34 tiles, Pyramid 82, Turtle 144).
const LAYOUTS = [
  ['quick', 150],
  ['quick', 135],
  ['quick', 120],
  ['quick', 110],
  ['pyramid', 320],
  ['pyramid', 300],
  ['pyramid', 280],
  ['pyramid', 260],
  ['turtle', 560],
  ['turtle', 520],
];

export const cartridge = {
  slug: 'mahjong',
  name: 'Mahjong',
  kinds: {
    clear: {
      name: 'Tile Garden',
      attrs: ['fortune'],
      blurb: 'Match free tiles in pairs until the layout is empty.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [layout, limit] = LAYOUTS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'mahjong', kind: 'clear', layout, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${{ quick: 'Quick', pyramid: 'Pyramid', turtle: 'Turtle' }[s.layout]} · ${{ quick: 34, pyramid: 82, turtle: 144 }[s.layout]} tiles`,
      assist: {
        name: 'Jade Abacus',
        desc: 'Tile Gardens are one layout smaller.',
        apply: (s) => (s.layout === 'quick' ? { ...s, limit: Math.round(s.limit * 1.25) } : { ...s, layout: s.layout === 'turtle' ? 'pyramid' : 'quick', limit: Math.round(s.limit * 0.6) }),
      },
      grade: gradeByTime,
    },
  },
};
