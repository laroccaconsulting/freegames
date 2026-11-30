// What carries over between runs: renown, unlocked relics and starting
// decks. Pure (no DOM); app.js keeps the records in storage.
//
// Renown is earned by every run (floors climbed, more for bosses and
// wins) and unlocks relics in a fixed order. Starting decks unlock by
// beating bosses. Nothing is bought, and nothing is lost by losing.
// Ids are save keys: append only, never rename or reorder.

export const STARTING_DECKS = [
  {
    id: 'wanderer',
    name: 'The Wanderer',
    desc: 'A little of everything the Vale asks for.',
    cards: ['mines.field', 'nonograms.picture', 'sudoku.fill', 'codebreaker.lock', 'snake.pit'],
    unlock: null,
  },
  {
    id: 'scholar',
    name: 'The Scholar',
    desc: 'Logic and words. Starts with an Inkwell.',
    cards: ['sudoku.fill', 'nonograms.picture', 'codebreaker.lock', 'words.ladder', 'words.wheel'],
    relic: 'inkwell',
    unlock: { boss: 'cartographer', text: 'Beat the Cartographer' },
  },
  {
    id: 'tinker',
    name: 'The Tinker',
    desc: 'Puzzles of moves and pieces. Starts with a Whetstone.',
    cards: ['flood.tide', 'sort.potions', 'mines.field', 'four.duel', 'words.ladder'],
    relic: 'whetstone',
    unlock: { boss: 'archivist', text: 'Beat the Archivist' },
  },
  {
    id: 'gambler',
    name: 'The Gambler',
    desc: 'Luck you can steer. Starts with 80 coins and a Loaded Die.',
    cards: ['dice.yacht', 'fleet.hunt', 'codebreaker.lock', 'snake.pit', 'flood.tide'],
    relic: 'loaded-die',
    coins: 80,
    unlock: { fortune: 15, text: 'Win 15 Fortune rounds' },
  },
  {
    id: 'duelist',
    name: 'The Duelist',
    desc: 'Quick hands and a cool head. Starts with Second Wind.',
    cards: ['four.duel', 'snake.pit', 'fleet.hunt', 'dice.yacht', 'words.ladder'],
    relic: 'second-wind',
    unlock: { boss: 'great-gear', text: 'Beat the Great Gear' },
  },
];
export const DECK = Object.fromEntries(STARTING_DECKS.map((d) => [d.id, d]));

// Relics that start locked, and the renown that unlocks each.
export const RELIC_UNLOCKS = [
  { relic: 'four-leaf', renown: 30 },
  { relic: 'jewelers-loupe', renown: 70 },
  { relic: 'patchwork-cloak', renown: 120 },
  { relic: 'glass-cannon', renown: 180 },
  { relic: 'quicksilver', renown: 250 },
  { relic: 'metronome', renown: 330 },
  { relic: 'butchers-ledger', renown: 420 },
];

// Renown for a finished run: a point a floor, 15 a boss, 20 for a win,
// and a fifth more for each heat level.
export function renownFor(summary) {
  const base = summary.floor + 15 * (summary.bosses || 0) + (summary.won ? 20 : 0);
  return Math.round(base * (1 + 0.2 * (summary.heat || 0)));
}

export const lockedRelics = (renown = 0) => RELIC_UNLOCKS.filter((u) => renown < u.renown).map((u) => u.relic);
export const nextUnlock = (renown = 0) => RELIC_UNLOCKS.find((u) => renown < u.renown) || null;

// records: { bosses: { id: n }, fortune: n }
export function deckUnlocked(deck, records = {}) {
  const u = deck.unlock;
  if (!u) return true;
  if (u.boss) return (records.bosses?.[u.boss] || 0) > 0;
  if (u.fortune) return (records.fortune || 0) >= u.fortune;
  return false;
}
