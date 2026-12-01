// Relics: small, readable effects that stack into a build. Plain data plus
// optional hooks the run calls:
//
//   spec(spec, ctx)     change a challenge before it's played (easier, longer)
//   score(b, ctx)       add to the damage breakdown: b.chip(label, n),
//                       b.add(label, n) (mult), b.times(label, x)
//   hurt(n, ctx)        change damage you take
//   coins(n)            change coins you earn
//   heal(ctx)           HP to heal after a round
//   freeHints           hints that cost no star (per fight)
//
// ctx: { run, fight, card, info (catalog kind), grade, round }.
// Ids are save keys: append only, never rename.

import { CARTRIDGES, KINDS } from './catalog.js';
import { WORLDS } from './worlds.js';

const BASE = [
  {
    id: 'hourglass',
    name: 'Hourglass',
    rarity: 'common',
    desc: 'Every challenge gets 25% more time.',
    spec: (s) => ({ ...s, limit: Math.round(s.limit * 1.25) }),
  },
  {
    id: 'whetstone',
    name: 'Whetstone',
    rarity: 'common',
    desc: '+12 chips every round.',
    score: (b) => b.chip('Whetstone', 12),
  },
  {
    id: 'first-light',
    name: 'First Light',
    rarity: 'common',
    desc: '+30 chips on the first round of each fight.',
    score: (b, { round }) => round === 1 && b.chip('First Light', 30),
  },
  {
    id: 'metronome',
    name: 'Metronome',
    rarity: 'rare',
    desc: '+0.25 mult for every win in a row (up to +2).',
    score: (b, { run, grade }) => grade.won && run.streak > 0 && b.add('Metronome', Math.min(2, run.streak * 0.25)),
  },
  {
    id: 'glass-cannon',
    name: 'Glass Cannon',
    rarity: 'rare',
    desc: '×1.5 damage, but you take 50% more.',
    score: (b) => b.times('Glass Cannon', 1.5),
    hurt: (n) => Math.round(n * 1.5),
  },
  {
    id: 'bloodstone',
    name: 'Bloodstone',
    rarity: 'common',
    desc: 'Heal 3 HP after every 3-star win.',
    heal: ({ grade }) => (grade.won && grade.stars === 3 ? 3 : 0),
  },
  {
    id: 'magpie-purse',
    name: 'Magpie Purse',
    rarity: 'common',
    desc: 'Earn 30% more coins.',
    coins: (n) => Math.round(n * 1.3),
  },
  {
    id: 'loaded-die',
    name: 'Loaded Die',
    rarity: 'common',
    desc: 'Once per fight, draw a new hand.',
  },
  {
    id: 'second-wind',
    name: 'Second Wind',
    rarity: 'rare',
    desc: 'The first time you are hit in each fight, take no damage.',
  },
  {
    id: 'tortoise-shell',
    name: 'Tortoise Shell',
    rarity: 'common',
    desc: 'Take 2 less damage from every hit.',
    hurt: (n) => Math.max(1, n - 2),
  },
  {
    id: 'inkwell',
    name: 'Inkwell',
    rarity: 'common',
    desc: 'Your first hint in each fight costs no star.',
    freeHints: 1,
  },
  {
    id: 'jewelers-loupe',
    name: "Jeweler's Loupe",
    rarity: 'rare',
    desc: '×1.5 damage on 3-star wins.',
    score: (b, { grade }) => grade.won && grade.stars === 3 && b.times("Jeweler's Loupe", 1.5),
  },
  {
    id: 'silver-lining',
    name: 'Silver Lining',
    rarity: 'common',
    desc: 'Losses still score double chips.',
    score: (b, { grade }) => !grade.won && b.chip('Silver Lining', b.chips),
  },
  {
    id: 'butchers-ledger',
    name: "Butcher's Ledger",
    rarity: 'common',
    desc: 'Damage beyond a kill becomes coins (1 per 4).',
  },
  {
    id: 'patchwork-cloak',
    name: 'Patchwork Cloak',
    rarity: 'rare',
    desc: '+0.2 mult for every different game in your deck.',
    score: (b, { run }) => b.add('Patchwork Cloak', 0.2 * new Set(run.deck.map((c) => KINDS[c.kind]?.game)).size),
  },
  {
    id: 'lodestone',
    name: 'Lodestone',
    rarity: 'rare',
    desc: '+1 mult on Logic cards.',
    score: (b, { info }) => info.attrs.includes('logic') && b.add('Lodestone', 1),
  },
  {
    id: 'quicksilver',
    name: 'Quicksilver',
    rarity: 'rare',
    desc: '×1.6 damage on Reflex cards.',
    score: (b, { info }) => info.attrs.includes('reflex') && b.times('Quicksilver', 1.6),
  },
  {
    id: 'four-leaf',
    name: 'Four-Leaf Clover',
    rarity: 'rare',
    desc: 'One-star wins count as two stars.',
    // Applied when grading (see run.js).
  },
];

// Each game's own assist ("Sapper's Lens" makes Minefields easier, and so
// on) comes from its cartridge, so new games bring their own relics.
const ASSISTS = CARTRIDGES.flatMap((c) =>
  Object.entries(c.kinds)
    .filter(([, def]) => def.assist)
    .map(([kind, def]) => ({
      id: `assist:${c.slug}.${kind}`,
      name: def.assist.name,
      rarity: 'common',
      desc: def.assist.desc,
      game: c.slug,
      spec: (s, { card }) => (card?.kind === `${c.slug}.${kind}` ? def.assist.apply(s) : s),
    })),
);

// Boss keys: one per boss phase, defined with the boss (world.js, library.js,
// foundry.js). Each makes its phase easier, and only turns up in its own act
// (shops, elites, treasure), so a run can prepare for the boss ahead.
const KEYS = WORLDS.flatMap((w) =>
  w.boss.phases
    .filter((p) => p.key)
    .map((p) => ({
      id: `key:${w.boss.id}.${p.id}`,
      name: p.key.name,
      rarity: 'key',
      desc: p.key.desc,
      game: p.kind.split('.')[0],
      boss: w.boss.id,
      phase: p.id,
      spec: (s, { run }) => {
        const f = run?.fight;
        const now = f?.enemy?.tier === 'boss' && w.boss.phases[f.phase]?.id === p.id && f.enemy.id === w.boss.id;
        return now ? p.key.apply(s) : s;
      },
    })),
);

export const RELICS = [...BASE, ...ASSISTS, ...KEYS];
export const RELIC = Object.fromEntries(RELICS.map((r) => [r.id, r]));
export const has = (run, id) => run.relics.includes(id);
