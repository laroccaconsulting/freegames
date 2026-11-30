// Pour's cartridge for The Long Game: sort the colours before time runs
// out. Stars come from pours against the solver's par; an extra tube or a
// hint costs a star. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// Colours by rank 1..10 (four units each, two spare tubes).
const COLORS = [3, 4, 4, 5, 6, 7, 7, 8, 9, 10];

export const cartridge = {
  slug: 'sort',
  name: 'Pour',
  kinds: {
    potions: {
      name: 'Potion Rack',
      attrs: ['craft'],
      blurb: 'Pour until every tube holds one colour.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const colors = COLORS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'sort', kind: 'potions', colors, seed, limit: 30 + colors * 20, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.colors} colours · 2 spare tubes`,
      assist: {
        name: 'Alchemist’s Funnel',
        desc: 'Potion Racks have one colour fewer.',
        apply: (s) => ({ ...s, colors: Math.max(3, s.colors - 1) }),
      },
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const over = (outcome.moves ?? 99) - (outcome.par ?? 0);
        const base = over <= 0 ? 3 : over <= 3 ? 2 : 1;
        const help = (outcome.hints || 0) + (outcome.extra ? 1 : 0) - (outcome.freeHints || 0);
        return { won: true, stars: clamp(base - Math.max(0, help), 1, 3), p: 1 };
      },
    },
  },
};
