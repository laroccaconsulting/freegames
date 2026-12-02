// The worlds a run can visit. A short run is one world (chosen on the title
// screen, or picked by the seed); a journey is three. Events from the Vale
// (world.js) can turn up anywhere; each world also has its own.
// The first three stay first: saves from before run.worlds go in this order.

import { VALE, EVENTS as SHARED, TRAITS } from './world.js';
import { LIBRARY } from './library.js';
import { FOUNDRY } from './foundry.js';
import { FROST } from './frost.js';
import { ARCADE } from './arcade.js';

export { TRAITS };
export const WORLDS = [VALE, LIBRARY, FOUNDRY, FROST, ARCADE];
export const WORLD = Object.fromEntries(WORLDS.map((w) => [w.id, w]));

// Every event, keyed by id (ids are unique across worlds).
export const EVENTS = { ...SHARED, ...Object.assign({}, ...WORLDS.map((w) => w.events)) };
export const SHARED_EVENTS = Object.keys(SHARED);

// Every enemy and boss, for the Codex.
export const ALL_ENEMIES = Object.fromEntries(WORLDS.flatMap((w) => [...Object.entries(w.enemies), ...Object.entries(w.elites)].map(([id, e]) => [id, { ...e, world: w.id }])));
export const ALL_BOSSES = Object.fromEntries(WORLDS.map((w) => [w.boss.id, { ...w.boss, world: w.id }]));
