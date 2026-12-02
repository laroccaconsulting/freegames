// The Frost Fair: a winter market on a frozen river. Fortune and Craft.
// Its boss is kind to winners: win a phase and the next one thaws (more
// time). Ids are save keys: append only, never rename.

import { KINDS } from './catalog.js';

// Won the last phase? The next one thaws: a third more time.
const thaw = (base, carry) => (carry?.prev?.won ? { ...base, limit: Math.round(base.limit * 1.35), thawed: true } : base);

export const FROST = {
  id: 'frost',
  name: 'The Frost Fair',
  short: 'Frost Fair',
  tier: 1,
  blurb: 'A winter market on the ice. Fortune and craft; a gentle boss.',
  focus: ['fortune', 'craft'],
  intro: [
    'The river froze in a single night, and by morning there was a fair on it: stalls of roast chestnuts, sledges, a carousel of ice horses that turn without being pushed.',
    'The stallholders play for everything. Prices, directions, the time of day. Lose, and you pay in warmth.',
    'At the far end of the fair, in a tent of blue lanterns, the Frost Warden keeps the winter going. Somebody ought to ask it to stop.',
  ],
  victory: 'The Frost Warden laughs, a sound like a cracking pond, and bows. The ice groans; the stalls pack themselves away. By the time you reach the bank the river is running again, and the road goes on.',
  enemies: {
    'snow-sprite': { name: 'Snow Sprite', hp: 64, atk: 6, weak: ['reflex'], resist: [], line: 'It throws snowballs and never misses on purpose.' },
    'chestnut-seller': { name: 'Chestnut Seller', hp: 76, atk: 7, weak: ['lore'], resist: ['fortune'], line: '“Hot ones, cold ones, lucky ones. Play for the bag?”' },
    'ice-skater': { name: 'Ice Skater', hp: 70, atk: 8, weak: [], resist: ['reflex'], traits: ['haste'], line: 'Round and round, faster every lap.' },
    'sledge-hound': { name: 'Sledge Hound', hp: 86, atk: 8, weak: ['strategy'], resist: [], line: 'It pulls harder than it thinks.' },
    'frost-moth': { name: 'Frost Moth', hp: 66, atk: 7, weak: ['craft'], resist: [], traits: ['fog'], line: 'Its wings leave rime on everything you read.' },
    'carol-ghost': { name: 'Carol Ghost', hp: 80, atk: 8, weak: ['fortune'], resist: ['lore'], traits: ['silence'], line: 'It sings the same verse, very quietly, forever.' },
    'snow-golem': { name: 'Snow Golem', hp: 96, atk: 7, weak: ['reflex'], resist: ['craft'], line: 'Coal eyes. Carrot nose. No mercy.' },
  },
  elites: {
    'ice-queen': { name: 'Ice Queen of the Carousel', hp: 150, atk: 12, weak: ['strategy'], resist: [], traits: ['iron'], line: 'Every ride is a test, and she marks hard.' },
    'krampus-clown': { name: 'The Switch Clown', hp: 140, atk: 13, weak: [], resist: ['fortune'], traits: ['haste'], line: 'Naughty or nice? It already knows.' },
    'yeti-bouncer': { name: 'Yeti Bouncer', hp: 175, atk: 11, weak: ['lore'], resist: ['reflex'], traits: ['silence'], line: 'No hints get past the door.' },
  },
  boss: {
    id: 'frost-warden',
    name: 'The Frost Warden',
    hp: 540,
    atk: 13,
    line: 'A tall figure in a coat of icicles, its breath hanging in the lantern light. “Three games, traveller. Win one and I’ll warm to you.”',
    rule: 'Win a phase and the next one thaws: a third more time.',
    phases: [
      {
        id: 'lanterns',
        name: 'The Ice Lanterns',
        kind: 'pairs.memory',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Warm Mittens', desc: 'The Ice Lanterns: half as much time again.', apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.5) }) },
        story: 'A wall of frosted lanterns, each with a picture inside. They light in pairs. Find them all.',
        make: ({ rank, seed }) => KINDS['pairs.memory'].def.make(rank, seed),
      },
      {
        id: 'tower',
        name: 'The Ice Tower',
        kind: 'stacker.tower',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Salted Blocks', desc: 'The Ice Tower: wider blocks that slide a little slower.', apply: (s) => ({ ...s, width: s.width + 40, speed: Math.round(s.speed * 85) / 100 }) },
        story: 'The Warden sets a slab of ice on the river. Build it into a tower before it melts.',
        make: ({ rank, seed, carry }) => thaw(KINDS['stacker.tower'].def.make(rank, seed), carry),
      },
      {
        id: 'stall',
        name: 'The Card Stall',
        kind: 'peaks.clear',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Lucky Chestnut', desc: 'The Card Stall: a minute and a half more.', apply: (s) => ({ ...s, limit: s.limit + 90 }) },
        story: 'Last, a game of cards on an upturned barrel. Clear the peaks and the winter is yours to end.',
        make: ({ rank, seed, carry }) => thaw(KINDS['peaks.clear'].def.make(rank, seed), carry),
      },
    ],
  },
  events: {
    'mulled-wine': {
      title: 'The Mulled Wine Stall',
      text: 'A copper pot steams over a brazier. “A cup for the cold,” says the stallholder, “or two for the road?”',
      choices: [
        { label: 'One cup', cost: { coins: 15 }, effect: { hp: 14 }, note: '15 coins: heal 14 HP.' },
        { label: 'Two for the road', cost: { coins: 35 }, effect: { maxHp: 5, hp: 10 }, note: '35 coins: +5 max HP and heal 10.' },
        { label: 'Walk on', effect: {} },
      ],
    },
    'carousel': {
      title: 'The Ice Carousel',
      text: 'The ice horses turn and turn. A brass sign says: “Ride till you fall. Prizes for the last one on.”',
      choices: [
        { label: 'Ride', check: { kind: 'stacker.tower', rank: 1 }, win: { relic: 'random' }, lose: { hp: -6 }, note: 'Tower Drop. Win: a relic. Lose: 6 HP.' },
        { label: 'Watch', effect: {} },
      ],
    },
    'gift-swap': {
      title: 'The Gift Swap',
      text: 'A table of wrapped parcels. “Leave one, take one,” says the sign. Nobody is watching.',
      choices: [
        { label: 'Swap a card', effect: { remove: true, card: 1 }, note: 'Remove a card of your choice; gain a random card.' },
        { label: 'Take one anyway', effect: { card: 2, hp: -6 }, note: 'A random level II card; lose 6 HP to a guilty chill.' },
        { label: 'Leave it', effect: {} },
      ],
    },
    'memory-stall': {
      title: 'The Memory Stall',
      text: 'An old woman lays out face-down cards. “Turn them in pairs. Match them all and I’ll mend whatever’s worn.”',
      choices: [
        { label: 'Play', check: { kind: 'pairs.memory', rank: 0 }, win: { upgrade: 'random', hp: 6 }, lose: { hp: -4 }, note: 'Matching Pairs. Win: upgrade a random card and heal 6. Lose: 4 HP.' },
        { label: 'Not now', effect: {} },
      ],
    },
    'thin-ice': {
      title: 'Thin Ice',
      text: 'A shortcut across the river, marked with a skull drawn in the snow. It would save an hour.',
      choices: [
        { label: 'Risk it', cost: { hp: 8 }, effect: { coins: 45 }, note: 'Lose 8 HP: find 45 coins in the ice.' },
        { label: 'Go round', effect: { hp: 3 }, note: 'Heal 3 HP on the long walk.' },
      ],
    },
  },
};
