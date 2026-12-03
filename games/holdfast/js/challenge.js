// Hold Fast's cartridges for The Long Game. Hold the Line: survive a run
// of waves picked up part way through a map, with the gold you would have
// earned by then. Siege: a short stand ending in an ogre wave. Stars by
// lives kept. Fights run at double speed or more (app.js), and the time
// limit allows for that. Pure (no DOM); app.js plays them.
// The contract is in docs/longgame.md.

import { mulberry32 } from '../core/rng.js';
import { MAPS, goldBefore, timeFor } from './holdfast.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));

export function grade(spec, outcome) {
  if (!outcome.won) return { won: false, stars: 0, p: Math.max(0, Math.min(0.9, outcome.p || 0)) };
  const f = (outcome.lives ?? 0) / (spec.lives || 1);
  return { won: true, stars: f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1, p: 1 };
}

const describe = (s) => `${MAPS[s.map].name} · waves ${s.from}–${s.from + s.waves - 1} · ${s.lives} lives`;
const assist = {
  name: 'Reinforcements',
  desc: 'Tower defence: start with 40% more gold.',
  apply: (s) => ({ ...s, gold: Math.round(s.gold * 1.4) }),
};

export const cartridge = {
  slug: 'holdfast',
  name: 'Hold Fast',
  kinds: {
    hold: {
      name: 'Hold the Line',
      attrs: ['strategy'],
      blurb: 'Build towers beside the road and hold out for every wave. Each raider that gets through costs a life.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const random = mulberry32(seed);
        const map = Math.floor(random() * MAPS.length);
        const from = [1, 2, 3, 4, 7, 7, 8, 11, 14, 18][r - 1];
        const waves = [4, 4, 4, 4, 4, 4, 3, 3, 3, 3][r - 1];
        const gold = Math.round(goldBefore(map, from, seed) * [1.1, 1.05, 1, 1, 1.12, 1.06, 1.04, 0.9, 0.8, 0.84][r - 1]);
        return { game: 'holdfast', kind: 'hold', map, from, waves, gold, lives: r <= 4 ? 15 : 10, seed, limit: timeFor(map, from, waves, seed) };
      },
      describe,
      assist,
      grade,
    },
    siege: {
      name: 'Siege',
      attrs: ['strategy', 'reflex'],
      blurb: 'Two waves, the second led by an ogre. Spend your war chest fast and keep the ogre off the gate.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const random = mulberry32(seed + 1);
        const map = Math.floor(random() * MAPS.length);
        const from = r <= 6 ? 9 : 19;
        const gold = Math.round(goldBefore(map, from, seed) * [1.2, 1.15, 1.1, 1.05, 1.02, 1.02, 0.95, 0.9, 0.86, 0.82][r - 1]);
        return { game: 'holdfast', kind: 'siege', map, from, waves: 2, gold, lives: 10, seed, limit: timeFor(map, from, 2, seed) };
      },
      describe,
      assist,
      grade,
    },
  },
};
