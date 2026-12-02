// Act 2: the Lantern Library. Lore and Logic. Its boss hoards time: what
// you leave on the clock in one phase carries into the next.
// Ids are save keys: append only, never rename.

import { KINDS } from './catalog.js';

const timeBack = (base, carry) => {
  const left = Math.max(0, Math.round(carry?.prev?.timeLeft || 0));
  return left ? { ...base, limit: base.limit + left, bonus: left } : base;
};

export const LIBRARY = {
  id: 'library',
  name: 'The Lantern Library',
  short: 'Library',
  tier: 2,
  blurb: 'Restless books and a boss who hoards time. Lore and logic.',
  focus: ['lore', 'logic'],
  intro: [
    'The road ends at a library cut into the hill. Its lanterns never go out, and nobody remembers lighting them.',
    'The books are restless. Words wander off their pages; catalogues rearrange themselves at night. Somewhere in the stacks, the Archivist decides what is kept and what is lost.',
    'Read carefully. Everything here is listening.',
  ],
  victory: 'The Archivist closes its ledger and, for the first time in a century, sleeps. The lanterns dim to a reading glow. A side door you hadn’t noticed opens, and the road goes on.',
  enemies: {
    bookworm: { name: 'Bookworm', hp: 70, atk: 7, weak: ['lore'], resist: [], line: 'It has eaten a dictionary and wants seconds.' },
    'silent-librarian': { name: 'Silent Librarian', hp: 74, atk: 8, weak: [], resist: [], traits: ['silence'], line: 'Shh.' },
    'ink-golem': { name: 'Ink Golem', hp: 96, atk: 8, weak: ['reflex'], resist: ['craft'], line: 'It drips. It means to.' },
    'riddle-sphinx': { name: 'Riddle Sphinx', hp: 84, atk: 9, weak: ['fortune'], resist: ['lore'], line: 'It has a question. It always has a question.' },
    'paper-wasps': { name: 'Paper Wasps', hp: 62, atk: 7, weak: ['reflex'], resist: [], traits: ['haste'], line: 'A swarm folded from overdue notices.' },
    'mimic-tome': { name: 'Mimic Tome', hp: 88, atk: 9, weak: ['strategy'], resist: ['logic'], line: 'The book you reached for reached back.' },
    'candle-wraith': { name: 'Candle Wraith', hp: 78, atk: 8, weak: [], resist: [], traits: ['fog'], line: 'It snuffs out what you just learned.' },
  },
  elites: {
    'head-censor': { name: 'Head Censor', hp: 150, atk: 13, weak: ['fortune'], resist: [], traits: ['silence', 'iron'], line: 'Every mark you make, it checks twice.' },
    'sphinx-of-pages': { name: 'Sphinx of Pages', hp: 160, atk: 12, weak: [], resist: ['lore'], traits: ['iron'], line: 'Answer well or not at all.' },
    'overdue-golem': { name: 'Overdue Golem', hp: 190, atk: 12, weak: ['strategy'], resist: [], traits: ['haste'], line: 'Centuries late, and in a hurry.' },
  },
  boss: {
    id: 'archivist',
    name: 'The Archivist',
    hp: 700,
    atk: 18,
    line: 'A figure of folded paper and lamplight, writing in a ledger that never ends. “Everything you do here is recorded. Do it quickly.”',
    rule: 'Time you leave on the clock in one phase is added to the next.',
    phases: [
      {
        id: 'shelve',
        name: 'Shelve the Words',
        kind: 'words.ladder',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Pocket Thesaurus', desc: 'Shelve the Words: the ladder gets 60% more time.', apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.6) }) },
        story: 'The Archivist pulls two words from the shelves. Build the ladder between them.',
        make: ({ rank, seed, carry }) => timeBack(KINDS['words.ladder'].def.make(rank, seed), carry),
      },
      {
        id: 'catalogue',
        name: 'The Catalogue',
        kind: 'sudoku.fill',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Card Index', desc: 'The Catalogue: 8 more numbers given, and a minute more.', apply: (s) => ({ ...s, empties: Math.max(6, s.empties - 8), limit: s.limit + 60 }) },
        story: 'The card catalogue has scattered. Put the numbers back. Every second you saved is yours to spend.',
        make: ({ rank, seed, carry }) => timeBack(KINDS['sudoku.fill'].def.make(rank, seed), carry),
      },
      {
        id: 'seal',
        name: 'Break the Seal',
        kind: 'codebreaker.lock',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Wax Impression', desc: 'Break the Seal: two more guesses.', apply: (s) => ({ ...s, rows: s.rows + 2 }) },
        story: 'The ledger is sealed with a coloured lock. Open it before the lanterns go out.',
        make: ({ rank, seed, carry }) => timeBack(KINDS['codebreaker.lock'].def.make(rank, seed), carry),
      },
    ],
  },
  events: {
    'reading-room': {
      title: 'The Reading Room',
      text: 'A quiet room with one lamp and one wheel of letters carved into the table. A note says: “Find enough, and the room will teach you something.”',
      choices: [
        { label: 'Read', check: { kind: 'words.wheel', rank: 0 }, win: { upgrade: 'random', coins: 15 }, lose: { hp: -5 }, note: 'Word Wheel. Win: upgrade a random card and 15 coins. Lose: 5 HP.' },
        { label: 'Move on', effect: {} },
      ],
    },
    'forbidden-index': {
      title: 'The Forbidden Index',
      text: 'A locked case of books nobody is meant to read. The glass is thin.',
      choices: [
        { label: 'Break the glass', cost: { hp: 7 }, effect: { relic: 'rare' }, note: 'Lose 7 HP: a rare relic.' },
        { label: 'Read the spines only', effect: { coins: 20 }, note: '20 coins.' },
      ],
    },
    'lending-desk': {
      title: 'The Lending Desk',
      text: '“You may borrow one volume,” says the clerk. “Return it with interest.”',
      choices: [
        { label: 'Borrow a strong card', effect: { card: 2, maxHp: -5 }, note: 'A random level II card; lose 5 max HP.' },
        { label: 'Pay a late fee', cost: { coins: 30 }, effect: { hp: 15 }, note: '30 coins: heal 15 HP.' },
        { label: 'Leave', effect: {} },
      ],
    },
    'chess-problem': {
      title: 'The Chess Problem',
      text: 'An old board in an alcove, pieces set for a problem nobody finished. A card says: “White to move and win.”',
      choices: [
        { label: 'Solve it', check: { kind: 'mate.mate', rank: 0 }, win: { relic: 'random' }, lose: { hp: -5 }, note: 'Mating Net. Win: a relic. Lose: 5 HP.' },
        { label: 'Leave it set', effect: {} },
      ],
    },
    'card-catalogue': {
      title: 'The Card Catalogue',
      text: 'Drawers of index cards, half of them blank. A librarian sighs: “If you could just finish that one…”',
      choices: [
        { label: 'Help', check: { kind: 'sudoku.fill', rank: 0 }, win: { coins: 40 }, lose: { hp: -5 }, note: 'Fill the Grid. Win: 40 coins. Lose: 5 HP.' },
        { label: 'Not my job', effect: {} },
      ],
    },
  },
};
