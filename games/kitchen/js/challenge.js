// Kitchen's cartridge for The Long Game: cook one dish to a score. Stars
// from the medal: gold 3, silver 2, any other pass 1. Pure (no DOM); app.js
// plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';
import { RECIPES, RECIPE } from './kitchen.js';

// The dishes by how hard they are; ranks pick from the matching tier.
const BY_TIER = (tier) => RECIPES.filter((r) => r.tier === tier).map((r) => r.id);

export const cartridge = {
  slug: 'kitchen',
  name: 'Kitchen',
  kinds: {
    dish: {
      name: 'Order Up',
      attrs: ['craft', 'reflex'],
      blurb: 'Chop, stir, pour, flip and slice your way through one dish.',
      mods: [],
      make(rank, seed) {
        const r = Math.max(1, Math.min(10, Math.round(rank)));
        const tier = Math.min(5, Math.ceil(r / 2));
        const options = BY_TIER(tier);
        const recipe = options[seed % options.length];
        const need = 50 + r * 3;
        return { game: 'kitchen', kind: 'dish', recipe, difficulty: r, need, seed, limit: 30 + RECIPE[recipe].steps.length * 14 };
      },
      describe: (s) => `${RECIPE[s.recipe].name} · score ${s.need}`,
      assist: {
        name: 'Sous-chef',
        desc: 'Order Up: you need 8 points fewer.',
        apply: (s) => ({ ...s, need: s.need - 8 }),
      },
      // outcome.medal: 'gold' | 'silver' | 'bronze' | null
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        return { won: true, stars: outcome.medal === 'gold' ? 3 : outcome.medal === 'silver' ? 2 : 1, p: 1 };
      },
    },
  },
};
