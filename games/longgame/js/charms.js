// High Score mode: tags, charms, tonics and twists, as data with hooks.
//
// Tags are what a play earned (like poker hands): each scores chips and
// mult, and almanac tonics level them up for the rest of the run.
//
// Charms sit in a row (at most CHARM_SLOTS) and score left to right:
//   score(b, ctx, me)   add to the tally: b.chip(label, n), b.add(label, n),
//                       b.times(label, x)
//   grow(ctx, me)       after scoring: change own counter me.n
//   spec(spec, ctx)     change a challenge before it's played
//   payout(hs, me)      coins at the end of a stage
// me: the charm's saved state { id, n }. ctx: { hs, card, info, attr, grade,
// tags (Set), play (1-based in the stage), stage, prev (last play), rng }.
//
// Ids are save keys: append only, never rename.

import { ATTRS } from './catalog.js';

export const CHARM_SLOTS = 5;
export const TONIC_SLOTS = 2;

export const TAGS = {
  win: { name: 'Win', chips: 20, mult: 2, up: [10, 1], desc: 'You won the game.' },
  star3: { name: 'Three Stars', chips: 25, mult: 3, up: [15, 2], desc: 'A three-star win.' },
  fast: { name: 'Fast', chips: 15, mult: 2, up: [10, 1], desc: 'Won with over half the time left.' },
  clean: { name: 'Clean', chips: 10, mult: 1, up: [10, 1], desc: 'Won without a hint.' },
  streak: { name: 'Streak', chips: 10, mult: 2, up: [10, 1], desc: 'Won, and won the play before too.' },
  near: { name: 'Near Miss', chips: 25, mult: 1, up: [15, 1], desc: 'Lost, but got 70% of the way.' },
};
export const TAG_IDS = Object.keys(TAGS);
export const tagValue = (id, level = 1) => {
  const t = TAGS[id];
  return { chips: t.chips + t.up[0] * (level - 1), mult: t.mult + t.up[1] * (level - 1) };
};

const sigil = (attr, glyph) => ({
  id: `sigil-${attr}`,
  name: `${ATTRS[attr].name} Sigil`,
  rarity: 'common',
  glyph,
  desc: () => `+4 mult when you play a ${ATTRS[attr].name} card.`,
  score: (b, { info }) => info.attrs.includes(attr) && b.add(`${ATTRS[attr].name} Sigil`, 4),
});

const won = (ctx) => ctx.grade.won;

export const CHARMS = [
  { id: 'tally-stick', name: 'Tally Stick', rarity: 'common', glyph: '‖', desc: () => '+4 mult.', score: (b) => b.add('Tally Stick', 4) },
  { id: 'chip-jar', name: 'Chip Jar', rarity: 'common', glyph: '◎', desc: () => '+50 chips.', score: (b) => b.chip('Chip Jar', 50) },
  sigil('logic', '∴'),
  sigil('reflex', '⚡'),
  sigil('strategy', '♞'),
  sigil('lore', '¶'),
  sigil('craft', '⚒'),
  sigil('fortune', '♣'),
  {
    id: 'mirror',
    name: 'Mirror',
    rarity: 'rare',
    glyph: '◐',
    desc: () => 'Copies the charm to its right.',
  },
  {
    id: 'piggy-bank',
    name: 'Piggy Bank',
    rarity: 'uncommon',
    glyph: '¤',
    desc: () => '+1 mult for every 4 coins you hold.',
    score: (b, { hs }) => b.add('Piggy Bank', Math.floor(hs.coins / 4)),
  },
  {
    id: 'snowball',
    name: 'Snowball',
    rarity: 'uncommon',
    glyph: '❄',
    desc: (me) => `Gains +2 mult for each win in a row; a loss melts it. (Now +${me?.n || 0}.)`,
    grow: (ctx, me) => (me.n = won(ctx) ? (me.n || 0) + 2 : 0),
    score: (b, ctx, me) => won(ctx) && b.add('Snowball', (me.n || 0) + 2),
  },
  {
    id: 'trophy-case',
    name: 'Trophy Case',
    rarity: 'rare',
    glyph: '♛',
    desc: (me) => `×0.25 more for every three-star win this run. (Now ×${1 + 0.25 * (me?.n || 0)}.)`,
    grow: (ctx, me) => ctx.tags.has('star3') && (me.n = (me.n || 0) + 1),
    score: (b, ctx, me) => b.times('Trophy Case', 1 + 0.25 * ((me.n || 0) + (ctx.tags.has('star3') ? 1 : 0))),
  },
  {
    id: 'stopwatch',
    name: 'Stopwatch',
    rarity: 'uncommon',
    glyph: '⏱',
    desc: () => 'Fast plays score their tag again, and ×1.5.',
    score: (b, ctx) => {
      if (!ctx.tags.has('fast')) return;
      const v = tagValue('fast', ctx.hs.tags.fast || 1);
      b.chip('Stopwatch', v.chips);
      b.add('Stopwatch', v.mult);
      b.times('Stopwatch', 1.5);
    },
  },
  {
    id: 'purist',
    name: 'Purist',
    rarity: 'common',
    glyph: '◇',
    desc: () => '×1.5 on clean plays (no hints).',
    score: (b, ctx) => ctx.tags.has('clean') && b.times('Purist', 1.5),
  },
  {
    id: 'one-trick',
    name: 'One Trick',
    rarity: 'uncommon',
    glyph: '❶',
    desc: () => '×0.5 more for each other copy of the game you play in your deck.',
    score: (b, { hs, card }) => {
      const n = hs.deck.filter((c) => c.kind === card.kind).length - 1;
      if (n > 0) b.times('One Trick', 1 + 0.5 * n);
    },
  },
  {
    id: 'rainbow',
    name: 'Rainbow Ribbon',
    rarity: 'uncommon',
    glyph: '☂',
    desc: () => '×3 if this play and the two before are three different attributes.',
    score: (b, { hs, attr }) => {
      const last = hs.history.slice(-2).map((h) => h.attr);
      if (last.length === 2 && new Set([...last, attr]).size === 3) b.times('Rainbow Ribbon', 3);
    },
  },
  {
    id: 'loyal-hound',
    name: 'Loyal Hound',
    rarity: 'common',
    glyph: '♥',
    desc: () => '×2 if the play before was the same attribute.',
    score: (b, { prev, attr }) => prev && prev.attr === attr && b.times('Loyal Hound', 2),
  },
  {
    id: 'underdog',
    name: 'Underdog',
    rarity: 'common',
    glyph: '↺',
    desc: () => 'Lost plays: +40 chips and ×2.',
    score: (b, ctx) => {
      if (won(ctx)) return;
      b.chip('Underdog', 40);
      b.times('Underdog', 2);
    },
  },
  {
    id: 'third-time',
    name: 'Third Time Lucky',
    rarity: 'uncommon',
    glyph: '③',
    desc: () => '×3 on the third play of a stage.',
    score: (b, { play }) => play === 3 && b.times('Third Time Lucky', 3),
  },
  {
    id: 'opening-act',
    name: 'Opening Act',
    rarity: 'common',
    glyph: '▶',
    desc: () => '+80 chips on the first play of a stage.',
    score: (b, { play }) => play === 1 && b.chip('Opening Act', 80),
  },
  {
    id: 'card-collector',
    name: 'Card Collector',
    rarity: 'common',
    glyph: '▤',
    desc: () => '+6 chips for every card in your deck.',
    score: (b, { hs }) => b.chip('Card Collector', 6 * hs.deck.length),
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    rarity: 'uncommon',
    glyph: '—',
    desc: () => '×2 while your deck has 6 cards or fewer.',
    score: (b, { hs }) => hs.deck.length <= 6 && b.times('Minimalist', 2),
  },
  {
    id: 'golden-goose',
    name: 'Golden Goose',
    rarity: 'common',
    glyph: '◉',
    desc: () => '+4 coins every stage you clear.',
    payout: () => 4,
  },
  {
    id: 'savings-bond',
    name: 'Savings Bond',
    rarity: 'uncommon',
    glyph: '%',
    desc: () => 'Interest can reach 10 coins a stage, not 5.',
  },
  {
    id: 'whetstone-charm',
    name: 'Grindstone',
    rarity: 'uncommon',
    glyph: '⚙',
    desc: () => 'Every win sharpens the card you played: +8 chips on it for good.',
    grow: (ctx) => won(ctx) && (ctx.card.chips = (ctx.card.chips || 0) + 8),
  },
  {
    id: 'lapidary',
    name: 'Lapidary',
    rarity: 'rare',
    glyph: '◆',
    desc: () => 'Three-star wins polish the card with +2 more mult (+3 in all).',
    grow: (ctx) => ctx.tags.has('star3') && (ctx.card.mult = (ctx.card.mult || 0) + 2),
  },
  {
    id: 'hourglass-charm',
    name: 'Sand Glass',
    rarity: 'common',
    glyph: '⌛',
    desc: () => 'Every game has 30% more time.',
    spec: (s) => ({ ...s, limit: Math.round(s.limit * 1.3) }),
  },
  {
    id: 'royal-crown',
    name: 'Royal Crown',
    rarity: 'rare',
    glyph: '♔',
    desc: () => '×2.5 on a win if every play before it this stage was a win too.',
    score: (b, ctx) => won(ctx) && ctx.play > 1 && ctx.hs.stagePlays.every((p) => p.won) && b.times('Royal Crown', 2.5),
  },
  {
    id: 'encore',
    name: 'Encore',
    rarity: 'uncommon',
    glyph: '♪',
    desc: () => 'The first win of each stage scores twice.',
    score: (b, ctx) => won(ctx) && !ctx.hs.stagePlays.some((p) => p.won) && b.times('Encore', 2),
  },
  {
    id: 'loaded-coin',
    name: 'Loaded Coin',
    rarity: 'uncommon',
    glyph: '⊛',
    desc: () => '1 in 3 plays: ×4.',
    score: (b, { rng }) => rng() < 1 / 3 && b.times('Loaded Coin', 4),
  },
  {
    id: 'fortune-teller',
    name: 'Fortune Teller',
    rarity: 'uncommon',
    glyph: '☽',
    desc: () => '+2 mult for every tonic used this run.',
    score: (b, { hs }) => b.add('Fortune Teller', 2 * (hs.tonicsUsed || 0)),
  },
  {
    id: 'patron',
    name: 'Patron',
    rarity: 'common',
    glyph: '♚',
    desc: () => '+3 mult for every charm you hold.',
    score: (b, { hs }) => b.add('Patron', 3 * hs.charms.length),
  },
  {
    id: 'kaleidoscope',
    name: 'Kaleidoscope',
    rarity: 'uncommon',
    glyph: '✺',
    desc: () => '+3 mult for every different attribute in your deck.',
    score: (b, { hs }) => b.add('Kaleidoscope', 3 * new Set(hs.deck.flatMap((c) => c.attr)).size),
  },
  {
    id: 'specialist',
    name: 'Specialist',
    rarity: 'rare',
    glyph: '⊕',
    desc: () => '×1 more for every 3 cards of the played card’s attribute in your deck.',
    score: (b, { hs, attr }) => {
      const n = Math.floor(hs.deck.filter((c) => c.attr === attr).length / 3);
      if (n) b.times('Specialist', 1 + n);
    },
  },
];
export const CHARM = Object.fromEntries(CHARMS.map((c) => [c.id, c]));
export const PRICE = { common: 4, uncommon: 6, rare: 8 };
for (const c of CHARMS) c.price = PRICE[c.rarity];

// Tonics: one use each. target: 'card' when you pick a card in your hand.
export const TONICS = [
  { id: 'double-shot', name: 'Double Shot', glyph: '×2', desc: 'Your next play’s chips are doubled.', price: 3, boost: { chipsX: 2 } },
  { id: 'triple-shot', name: 'Strong Brew', glyph: '×', desc: 'Your next play: ×2 at the end.', price: 5, boost: { x: 2 } },
  { id: 'slow-sand', name: 'Slow Sand', glyph: '⌛', desc: 'Your next game has 50% more time.', price: 3, boost: { time: 1.5 } },
  { id: 'extra-ball', name: 'Extra Ball', glyph: '+1', desc: 'One more play this stage.', price: 4 },
  { id: 'fresh-hand', name: 'Fresh Hand', glyph: '↻', desc: 'Draw a new hand.', price: 2 },
  { id: 'windfall', name: 'Windfall', glyph: '¤', desc: '+8 coins.', price: 3 },
  { id: 'carbon-copy', name: 'Carbon Copy', glyph: '⧉', desc: 'Copy a card in your hand into your deck.', price: 4, target: 'card' },
  { id: 'whet-oil', name: 'Whetting Oil', glyph: '◆', desc: 'A card in your hand gains +4 mult for good.', price: 4, target: 'card' },
  { id: 'scissors', name: 'Scissors', glyph: '✂', desc: 'Cut a card in your hand out of your deck.', price: 2, target: 'card' },
  ...TAG_IDS.map((t) => ({
    id: `almanac-${t}`,
    name: `Almanac: ${TAGS[t].name}`,
    glyph: '▣',
    desc: `${TAGS[t].name} scores +${TAGS[t].up[0]} chips and +${TAGS[t].up[1]} mult more, for good.`,
    price: 3,
    level: t,
  })),
];
export const TONIC = Object.fromEntries(TONICS.map((t) => [t.id, t]));

// Every third stage has a twist.
export const TWISTS = [
  { id: 'hurry', name: 'The Hurry', desc: 'Every game has 30% less time.', spec: (s) => ({ ...s, limit: Math.round(s.limit * 0.7) }) },
  { id: 'mute', name: 'The Hush', desc: 'No hints, and Clean scores nothing.', spec: (s) => ({ ...s, silence: true }), noTag: 'clean' },
  { id: 'wall', name: 'The Wall', desc: 'The target is half again as high.', target: 1.5 },
  { id: 'thief', name: 'The Thief', desc: 'Your leftmost charm does nothing.', thief: true },
  { id: 'split', name: 'The Split', desc: 'Chips are halved.', chipsX: 0.5 },
  { id: 'picky', name: 'The Snob', desc: 'One attribute (shown) scores ×0.5.', picky: true },
];
export const TWIST = Object.fromEntries(TWISTS.map((t) => [t.id, t]));
