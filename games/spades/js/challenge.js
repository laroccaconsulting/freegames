// Spades's cartridge for The Long Game: play one hand with your partner and
// outscore the other team, who start with a head start that grows with the
// rank. Stars come from the margin: 60 or more 3, 20 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// The other team's head start for this hand, by rank 1..10.
const HEAD_START = [-40, -30, -20, -10, 0, 10, 20, 30, 40, 50];

export const cartridge = {
  slug: 'spades',
  name: 'Spades',
  kinds: {
    hand: {
      name: 'Trump Hand',
      attrs: ['strategy', 'fortune'],
      blurb: 'Bid, play one hand of Spades with your partner, and outscore the other team.',
      mods: [],
      make(rank, seed) {
        const headStart = HEAD_START[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'spades', kind: 'hand', headStart, seed, limit: 300 };
      },
      describe: (s) => `One hand · ${s.headStart > 0 ? `they start ${s.headStart} ahead` : s.headStart < 0 ? `you start ${-s.headStart} ahead` : 'level start'}`,
      assist: {
        name: 'Trump Sense',
        desc: 'Trump Hands start you 30 points further ahead.',
        apply: (s) => ({ ...s, headStart: s.headStart - 30 }),
      },
      // outcome.margin: your team's points minus theirs (with their head start)
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const m = outcome.margin ?? 0;
        return { won: true, stars: m >= 60 ? 3 : m >= 20 ? 2 : 1, p: 1 };
      },
    },
  },
};
