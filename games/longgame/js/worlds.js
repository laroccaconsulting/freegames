// The acts of a run, in order. A short run is the first act only; a
// journey is all three. Events from the first act (world.js) can turn up in
// any act; each act also has its own.

import { VALE, EVENTS as SHARED, TRAITS } from './world.js';
import { LIBRARY } from './library.js';
import { FOUNDRY } from './foundry.js';

export { TRAITS };
export const WORLDS = [VALE, LIBRARY, FOUNDRY];

// Every event, keyed by id (ids are unique across acts).
export const EVENTS = { ...SHARED, ...LIBRARY.events, ...FOUNDRY.events };
export const SHARED_EVENTS = Object.keys(SHARED);

// Every enemy and boss, for the Codex.
export const ALL_ENEMIES = Object.fromEntries(WORLDS.flatMap((w) => [...Object.entries(w.enemies), ...Object.entries(w.elites)].map(([id, e]) => [id, { ...e, world: w.id }])));
export const ALL_BOSSES = Object.fromEntries(WORLDS.map((w) => [w.boss.id, { ...w.boss, world: w.id }]));
