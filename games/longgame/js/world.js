// Act 1: the Fogbound Vale. Story, enemies, events and the boss, as data.
// The traits and the events here are shared by every act (see worlds.js).
// Enemy, event and boss ids are save keys: append only, never rename.

import { KINDS } from './catalog.js';
import { pitWalls } from '../../snake/js/challenge.js';
import { pictureFrom } from '../../nonograms/js/challenge.js';

export const WORLD = {
  id: 'vale',
  name: 'The Fogbound Vale',
  short: 'Vale',
  tier: 1,
  blurb: 'Fog, mines and a map-maker in a tower. Logic and reflex.',
  intro: [
    'Every road in the Vale used to be on a map. Then the fog came, and with it the Cartographer, who rolled up every chart and carried them off to the tower on the hill.',
    'Travellers still cross the Vale. They meet its creatures the only way that works here: with a game, played well.',
    'Climb to the tower. Win the maps back.',
  ],
  victory: 'The Cartographer’s charts spill across the floor. Roads, rivers, the old bridge: the Vale comes back, line by line. The fog thins, and the road goes on.',
};

// Traits change the rules of a challenge (the cartridge may support them as
// mods) or how it's scored.
export const TRAITS = {
  haste: { name: 'Haste', desc: 'Time limits are 30% shorter. Damage ×1.25.' },
  iron: { name: 'Iron Will', desc: 'Anything under two stars counts as a loss.' },
  silence: { name: 'Silence', desc: 'No hints. Damage ×1.1.' },
  fog: { name: 'Fog', desc: 'Minefield numbers fade a few seconds after they open.' },
};

// hp and atk are at floor 0; they grow as you climb.
export const ENEMIES = {
  'mire-imp': { name: 'Mire Imp', hp: 70, atk: 7, weak: [], resist: [], line: 'It giggles and shuffles a deck of muddy cards.' },
  'lantern-moth': { name: 'Lantern Moth', hp: 64, atk: 6, weak: ['reflex'], resist: [], line: 'Drawn to light. Slow to dodge.' },
  'riddling-crow': { name: 'Riddling Crow', hp: 78, atk: 8, weak: [], resist: ['logic'], line: 'It has heard every riddle and solved most of them.' },
  'bog-lurker': { name: 'Bog Lurker', hp: 90, atk: 9, weak: ['logic'], resist: ['reflex'], line: 'Huge, patient, and not very clever.' },
  'fog-wisp': { name: 'Fog Wisp', hp: 72, atk: 7, weak: [], resist: [], traits: ['fog'], line: 'Where it drifts, numbers fade.' },
  'stone-sentry': { name: 'Stone Sentry', hp: 96, atk: 6, weak: ['reflex'], resist: [], line: 'It guards a road that no longer goes anywhere.' },
  'ink-hound': { name: 'Ink Hound', hp: 82, atk: 9, weak: [], resist: [], traits: ['haste'], line: 'It runs on smudged paws. Keep up.' },
};
export const NORMALS = Object.keys(ENEMIES);

export const ELITES = {
  'gate-warden': { name: 'Gate Warden', hp: 150, atk: 13, weak: [], resist: [], traits: ['iron'], line: 'It lets nothing sloppy through.' },
  'hexing-owl': { name: 'Hexing Owl', hp: 140, atk: 12, weak: ['reflex'], resist: [], traits: ['silence'], line: 'Its stare takes every hint away.' },
  thornback: { name: 'Thornback', hp: 165, atk: 11, weak: [], resist: ['logic'], traits: ['haste'], line: 'Quick, and covered in hooks.' },
};
export const ELITE_IDS = Object.keys(ELITES);

// The boss: phases in order, then round again one rank harder. Each phase
// is one game; what happened in one phase builds the next.
export const BOSS = {
  id: 'cartographer',
  name: 'The Cartographer',
  hp: 560,
  atk: 14,
  line: 'Ink-stained, tall as a doorway, holding a quill like a knife. “You want the maps? Then draw them.”',
  phases: [
    {
      id: 'chart',
      name: 'Chart the Field',
      kind: 'mines.field',
      // The boss key for this phase (a relic found in this act).
      key: { name: 'Lantern of Clear Sight', desc: 'Chart the Field: the numbers never fade, and 5 squares start open.', apply: (s) => ({ ...s, fog: false, reveal: (s.reveal || 0) + 5 }) },
      story: 'The tower floor is a minefield in the fog. Clear it, and remember what you see.',
      make({ rank, seed }) {
        // Square fields only, so the next phase can reuse it as a pit. Fog
        // plays two ranks smaller: 9×9, then 10×10, then 12×12.
        const r = rank >= 8 ? 8 : rank >= 6 ? 6 : 5;
        return KINDS['mines.field'].def.make(r, seed, { fog: true });
      },
    },
    {
      id: 'pit',
      name: 'The Pit Below',
      kind: 'snake.pit',
      // The boss key for this phase (a relic found in this act).
      key: { name: 'Coil of Rope', desc: 'The Pit Below: eat 4 fewer, with 30 seconds more.', apply: (s) => ({ ...s, target: Math.max(4, s.target - 4), limit: s.limit + 30 }) },
      story: 'The floor gives way. Every mine you charted is now a rock in the snake pit below.',
      make({ rank, seed, carry }) {
        const base = KINDS['snake.pit'].def.make(rank, seed);
        if (!carry?.chart?.w) return base;
        const { w, h } = carry.chart;
        // Not every mine becomes a rock: a pit this small needs room to turn.
        const mines = carry.chart.mines.slice(0, Math.max(3, Math.floor((w * h) / 16)));
        return { ...base, w, h, mode: 'classic', walls: pitWalls(w, h, mines), target: Math.max(8, base.target - 4) };
      },
    },
    {
      id: 'map',
      name: 'Draw the Map',
      kind: 'nonograms.picture',
      // The boss key for this phase (a relic found in this act).
      key: { name: 'Tracing Paper', desc: 'Draw the Map: 6 squares drawn in, and a minute more.', apply: (s) => ({ ...s, reveal: (s.reveal || 0) + 6, limit: s.limit + 60 }) },
      story: 'The Cartographer tears out a page: the shape of the ground you cleared. Draw it back.',
      make({ rank, seed, carry }) {
        const base = KINDS['nonograms.picture'].def.make(Math.min(rank, 7), seed);
        const c = carry?.chart;
        const rows = c?.open ? pictureFrom([...c.open].map(Number), c.w, c.h, 8, seed) : null;
        return rows ? { ...base, w: 8, h: 8, rows, limit: Math.max(base.limit, 200) } : base;
      },
    },
  ],
};

// Events: a scene and choices. A choice can cost or give things now, or
// call for a check (a challenge with no enemy) with a reward and a penalty.
// Effects: { hp, coins, relic: 'random' | 'rare' | id, upgrade: 'random', remove: true, maxHp }.
export const EVENTS = {
  'locked-chest': {
    title: 'The Locked Chest',
    text: 'Half-sunk in the mud: an iron chest with a lock of coloured pegs. Something rattles inside.',
    choices: [
      { label: 'Pick the lock', check: { kind: 'codebreaker.lock', rank: 1 }, win: { relic: 'random' }, lose: { hp: -6 }, note: 'Code Lock. Win: a relic. Lose: 6 HP.' },
      { label: 'Leave it', effect: {} },
    ],
  },
  'fog-shrine': {
    title: 'A Shrine in the Fog',
    text: 'A stone shrine, candles still lit. A bowl for offerings sits at its foot.',
    choices: [
      { label: 'Rest a while', effect: { hp: 12 }, note: 'Heal 12 HP.' },
      { label: 'Leave an offering', cost: { coins: 25 }, effect: { upgrade: 'random' }, note: '25 coins: upgrade a random card.' },
    ],
  },
  'wandering-scribe': {
    title: 'The Wandering Scribe',
    text: '“Your deck is untidy,” says a woman with ink to her elbows. “I could take a page out. Or copy one.”',
    choices: [
      { label: 'Take a card out', effect: { remove: true }, note: 'Remove a card of your choice.' },
      { label: 'Copy a card', effect: { copy: true }, note: 'Copy a card of your choice.' },
      { label: 'No thanks', effect: {} },
    ],
  },
  'snake-charmer': {
    title: 'The Snake Charmer',
    text: '“Feed my snake faster than I can,” says the charmer, “and the purse is yours.”',
    choices: [
      { label: 'Take the bet', check: { kind: 'snake.pit', rank: 1 }, win: { coins: 45 }, lose: { hp: -5 }, note: 'Snake Pit. Win: 45 coins. Lose: 5 HP.' },
      { label: 'Walk on', effect: {} },
    ],
  },
  'old-sapper': {
    title: 'The Old Sapper',
    text: 'An old soldier sits by a fenced-off field. “Clear that,” he says, “and you can have my lens. I’m done with it.”',
    choices: [
      { label: 'Clear the field', check: { kind: 'mines.field', rank: 1 }, win: { relic: 'assist:mines.field' }, lose: { hp: -8 }, note: "Minefield. Win: Sapper's Lens. Lose: 8 HP." },
      { label: 'Not today', effect: {} },
    ],
  },
  'blood-bargain': {
    title: 'The Toll Bridge',
    text: 'A troll in a waistcoat guards a bridge. “No coins? Then something warmer will do.”',
    choices: [
      { label: 'Pay in blood', cost: { hp: 9 }, effect: { relic: 'rare' }, note: 'Lose 9 HP: a rare relic.' },
      { label: 'Pay in coins', cost: { coins: 40 }, effect: { relic: 'random' }, note: '40 coins: a relic.' },
      { label: 'Wade the river', effect: { hp: -3 }, note: 'Lose 3 HP.' },
    ],
  },
  'puzzle-box': {
    title: 'The Puzzle Box',
    text: 'A carved box with a sudoku on its lid. The last owner gave up halfway.',
    choices: [
      { label: 'Finish it', check: { kind: 'sudoku.fill', rank: 0 }, win: { coins: 30, maxHp: 4 }, lose: { hp: -4 }, note: 'Fill the Grid. Win: 30 coins and +4 max HP. Lose: 4 HP.' },
      { label: 'Leave it', effect: {} },
    ],
  },
};
export const EVENT_IDS = Object.keys(EVENTS);

export const VALE = { ...WORLD, focus: ['logic', 'reflex'], enemies: ENEMIES, elites: ELITES, boss: BOSS, events: {} };
