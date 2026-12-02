// Act 3: the Clockwork Foundry. Craft and Strategy. Its boss punishes
// waste: moves over par in one phase make the next one harder.
// Ids are save keys: append only, never rename.

import { KINDS } from './catalog.js';

export const FOUNDRY = {
  id: 'foundry',
  name: 'The Clockwork Foundry',
  short: 'Foundry',
  tier: 3,
  blurb: 'Brass workers and a gear that punishes waste. Craft and strategy; the hardest.',
  focus: ['craft', 'strategy'],
  intro: [
    'Under the hill, stairs go down into heat and noise: a foundry that has been building the same machine for longer than anyone has been alive.',
    'Its workers are made of brass. They are polite, precise, and very hard to beat at anything.',
    'At the bottom turns the Great Gear. Stop it, and the works fall silent.',
  ],
  victory: 'The Great Gear slows, shudders, and stops. In the silence you can hear the whole world taking a breath.',
  enemies: {
    'cog-mite': { name: 'Cog Mite', hp: 70, atk: 8, weak: ['craft'], resist: [], line: 'Small, sharp, and everywhere.' },
    'steam-hound': { name: 'Steam Hound', hp: 82, atk: 9, weak: [], resist: [], traits: ['haste'], line: 'It runs on pressure and spite.' },
    'brass-duelist': { name: 'Brass Duelist', hp: 92, atk: 9, weak: ['craft'], resist: ['strategy'], line: 'It bows before every move.' },
    'furnace-imp': { name: 'Furnace Imp', hp: 76, atk: 10, weak: ['lore'], resist: [], line: 'It burns paper for fun.' },
    'valve-golem': { name: 'Valve Golem', hp: 104, atk: 8, weak: ['reflex'], resist: ['craft'], line: 'All its pressure has to go somewhere.' },
    'dice-automaton': { name: 'Dice Automaton', hp: 86, atk: 9, weak: ['logic'], resist: ['fortune'], line: 'It never rolls badly. It has checked.' },
    'rivet-swarm': { name: 'Rivet Swarm', hp: 66, atk: 8, weak: ['reflex'], resist: [], traits: ['fog'], line: 'A cloud of hot metal.' },
  },
  elites: {
    foreman: { name: 'The Foreman', hp: 175, atk: 14, weak: ['lore'], resist: [], traits: ['iron', 'haste'], line: 'Quotas. Deadlines. Standards.' },
    'tin-chessmaster': { name: 'Tin Chessmaster', hp: 165, atk: 13, weak: ['reflex'], resist: ['strategy'], traits: ['silence'], line: 'It has seen this position before.' },
    'boiler-titan': { name: 'Boiler Titan', hp: 220, atk: 13, weak: ['fortune'], resist: [], line: 'Enormous. Slow. Very, very hot.' },
  },
  boss: {
    id: 'great-gear',
    name: 'The Great Gear',
    hp: 950,
    atk: 22,
    line: 'A wheel of brass taller than the library, turning with a sound like a heartbeat. Its teeth are full of colours.',
    rule: 'Waste is punished: moves over par in one phase make the next one harder.',
    phases: [
      {
        id: 'flood',
        name: 'Flood the Works',
        kind: 'flood.tide',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Coolant Valve', desc: 'Flood the Works: 3 more moves.', apply: (s) => ({ ...s, slack: s.slack + 3 }) },
        story: 'Coloured coolant floods the floor. Turn it all one colour, and don’t waste a move.',
        make: ({ rank, seed }) => KINDS['flood.tide'].def.make(rank, seed),
      },
      {
        id: 'pour',
        name: 'Sort the Coolant',
        kind: 'sort.potions',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Spare Flask', desc: 'Sort the Coolant: two colours fewer, and 40 seconds more.', apply: (s) => ({ ...s, colors: Math.max(3, s.colors - 2), limit: s.limit + 40 }) },
        story: 'The coolant drains into tubes. Every move you wasted on the floor added a colour here.',
        make({ rank, seed, carry }) {
          const base = KINDS['sort.potions'].def.make(rank, seed);
          const prev = carry?.prev;
          const extra = prev && prev.par != null ? Math.max(0, Math.min(2, (prev.moves ?? prev.par) - prev.par)) : 0;
          return extra ? { ...base, colors: Math.min(12, base.colors + extra), limit: base.limit + 20 * extra, extraColors: extra } : base;
        },
      },
      {
        id: 'duel',
        name: 'Stop the Gear',
        kind: 'four.duel',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Gear Diagram', desc: 'Stop the Gear: its mind plays a level easier, and you move first.', apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }) },
        story: 'One duel against the Gear’s own mind. If you needed help with the coolant, it moves first.',
        make({ rank, seed, carry }) {
          const base = KINDS['four.duel'].def.make(rank, seed);
          const prev = carry?.prev;
          const helped = prev && (prev.hints > 0 || prev.extra || !prev.won);
          return { ...base, first: helped ? 'computer' : 'you' };
        },
      },
    ],
  },
  events: {
    'pressure-valve': {
      title: 'The Pressure Valve',
      text: 'A valve is about to blow, and coloured steam is everywhere. A worker waves you over: “Even the pressure out!”',
      choices: [
        { label: 'Grab the wheel', check: { kind: 'flood.tide', rank: 0 }, win: { relic: 'random' }, lose: { hp: -7 }, note: 'Rising Tide. Win: a relic. Lose: 7 HP.' },
        { label: 'Take cover', effect: {} },
      ],
    },
    'assay-office': {
      title: 'The Assay Office',
      text: 'An assayer sorts molten samples into tubes. “Faster than me and you can keep the fee.”',
      choices: [
        { label: 'Sort them', check: { kind: 'sort.potions', rank: 0 }, win: { coins: 50 }, lose: { hp: -6 }, note: 'Potion Rack. Win: 50 coins. Lose: 6 HP.' },
        { label: 'Watch', effect: {} },
      ],
    },
    'automaton-at-cards': {
      title: 'An Automaton at Dice',
      text: 'A brass gambler rattles a cup. “One short game. Beat my number and take a prize from my case.”',
      choices: [
        { label: 'Play', check: { kind: 'dice.yacht', rank: 0 }, win: { relic: 'rare' }, lose: { hp: -8 }, note: "Gambler's Table. Win: a rare relic. Lose: 8 HP." },
        { label: 'Decline', effect: {} },
      ],
    },
    'spare-parts': {
      title: 'The Spare Parts Bin',
      text: 'A bin of gears, springs and things that might be useful, if you don’t mind the burns.',
      choices: [
        { label: 'Dig in', cost: { hp: 10 }, effect: { upgrade: 'random', upgrade2: true }, note: 'Lose 10 HP: upgrade two random cards.' },
        { label: 'Take a handful', effect: { coins: 25 }, note: '25 coins.' },
      ],
    },
  },
};
