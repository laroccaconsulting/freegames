// The Midnight Arcade: an amusement hall that opens after dark. Reflex and
// Strategy. Its boss speeds up when you slip: lose a phase and the next
// one has less time. Ids are save keys: append only, never rename.

import { KINDS } from './catalog.js';

// Lost the last phase? The cabinet speeds up: a fifth less time.
const tilt = (base, carry) => (carry?.prev && !carry.prev.won ? { ...base, limit: Math.round(base.limit * 0.8), tilted: true } : base);

export const ARCADE = {
  id: 'arcade',
  name: 'The Midnight Arcade',
  short: 'Arcade',
  tier: 2,
  blurb: 'A neon hall that opens after dark. Reflex and strategy; a quick-fingered boss.',
  focus: ['reflex', 'strategy'],
  intro: [
    'At midnight a hall on the pier lights up: pink and green neon, a hum of machines, a carpet patterned with stars. Nobody owns it. Nobody has ever seen it close.',
    'The cabinets play back. Their high scores are signed by people who came in for one game and stayed for years.',
    'In the back room glows the Last Cabinet, the one with no name on the high-score table but its own. Beat it, and the lights go out for good.',
  ],
  victory: 'The Last Cabinet flickers, prints GAME OVER across its own screen, and goes dark. One by one the machines follow. You walk out onto the pier at dawn with a pocket full of tokens and the road ahead of you.',
  enemies: {
    'token-goblin': { name: 'Token Goblin', hp: 66, atk: 7, weak: ['fortune'], resist: [], line: 'It will trade you one token for two.' },
    'neon-bat': { name: 'Neon Bat', hp: 64, atk: 7, weak: ['logic'], resist: ['reflex'], traits: ['haste'], line: 'A streak of pink light that bites.' },
    'claw-machine': { name: 'Claw Machine', hp: 84, atk: 8, weak: ['craft'], resist: [], line: 'It almost lets go. Every time.' },
    'pinball-imp': { name: 'Pinball Imp', hp: 72, atk: 8, weak: ['strategy'], resist: [], line: 'Tilt! Tilt! Tilt!' },
    'joystick-ghost': { name: 'Joystick Ghost', hp: 78, atk: 8, weak: ['lore'], resist: ['strategy'], traits: ['silence'], line: 'It plays the attract mode forever.' },
    'scanline-wisp': { name: 'Scanline Wisp', hp: 70, atk: 7, weak: [], resist: [], traits: ['fog'], line: 'It flickers between frames.' },
    'prize-golem': { name: 'Prize Golem', hp: 98, atk: 8, weak: ['reflex'], resist: ['fortune'], line: 'Stitched together from unwon prizes.' },
  },
  elites: {
    'high-scorer': { name: 'The High Scorer', hp: 160, atk: 13, weak: ['logic'], resist: ['reflex'], traits: ['iron'], line: 'Three initials. All of them sharp.' },
    'change-machine': { name: 'Change Machine', hp: 150, atk: 12, weak: ['reflex'], resist: [], traits: ['haste', 'silence'], line: 'Clink. Clink. Clink. Faster.' },
    'bumper-titan': { name: 'Bumper Titan', hp: 200, atk: 12, weak: ['strategy'], resist: ['craft'], line: 'A pinball table that stood up.' },
  },
  boss: {
    id: 'last-cabinet',
    name: 'The Last Cabinet',
    hp: 690,
    atk: 18,
    line: 'A cabinet taller than any other, its screen a slow green pulse. INSERT COIN, it says, and then, in smaller letters: YOU ALREADY HAVE.',
    rule: 'Lose a phase and the cabinet speeds up: the next one has a fifth less time.',
    phases: [
      {
        id: 'wall',
        name: 'Level One: The Wall',
        kind: 'bricks.wall',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Extra Ball', desc: 'Level One: two more balls.', apply: (s) => ({ ...s, lives: s.lives + 2 }) },
        story: 'The screen fills with bricks. A ball, a paddle, and the Cabinet watching.',
        make: ({ rank, seed }) => KINDS['bricks.wall'].def.make(rank, seed),
      },
      {
        id: 'rally',
        name: 'Level Two: The Rally',
        kind: 'rally.match',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Sticky Paddle', desc: 'Level Two: first to fewer points, and a minute more.', apply: (s) => ({ ...s, to: Math.max(3, s.to - 2), limit: s.limit + 60 }) },
        story: 'The bricks fall away and a net rises. The Cabinet picks up a paddle.',
        make: ({ rank, seed, carry }) => tilt(KINDS['rally.match'].def.make(rank, seed), carry),
      },
      {
        id: 'gates',
        name: 'Final Level: The Gates',
        kind: 'flap.gates',
        // The boss key for this phase (a relic found in this act).
        key: { name: 'Lucky Feather', desc: 'Final Level: a third fewer gates.', apply: (s) => ({ ...s, gates: Math.max(4, Math.round(s.gates * 0.67)) }) },
        story: 'The last screen scrolls sideways into the dark. Fly the gates and the high-score table is yours.',
        make: ({ rank, seed, carry }) => tilt(KINDS['flap.gates'].def.make(rank, seed), carry),
      },
    ],
  },
  events: {
    'prize-counter': {
      title: 'The Prize Counter',
      text: 'Shelves of plush, rubber spiders and one glass case with something that hums. “Tickets only,” says the attendant, “or coins, if you insist.”',
      choices: [
        { label: 'The humming thing', cost: { coins: 45 }, effect: { relic: 'random' }, note: '45 coins: a relic.' },
        { label: 'A rubber spider', cost: { coins: 10 }, effect: { hp: 6 }, note: '10 coins: heal 6 HP (it cheers you up).' },
        { label: 'Leave', effect: {} },
      ],
    },
    'attract-mode': {
      title: 'Attract Mode',
      text: 'A cabinet plays itself, badly. A note taped to it: “Beat my score. I dare you.”',
      choices: [
        { label: 'Play', check: { kind: 'bricks.wall', rank: 1 }, win: { coins: 45 }, lose: { hp: -6 }, note: 'Brick Wall. Win: 45 coins. Lose: 6 HP.' },
        { label: 'Walk past', effect: {} },
      ],
    },
    'photo-booth': {
      title: 'The Photo Booth',
      text: 'Four flashes and a strip of photos. In the last one, you look a little different. Stronger. Stranger.',
      choices: [
        { label: 'Keep the strip', effect: { upgrade: 'random', maxHp: -3 }, note: 'Upgrade a random card; lose 3 max HP.' },
        { label: 'Tear it up', effect: { remove: true }, note: 'Remove a card of your choice.' },
      ],
    },
    'token-pusher': {
      title: 'The Token Pusher',
      text: 'A ledge of tokens hangs over the edge, one nudge from falling.',
      choices: [
        { label: 'Feed it', cost: { coins: 20 }, effect: { coins: 50 }, note: '20 coins in, 50 out.' },
        { label: 'Shove the machine', cost: { hp: 6 }, effect: { coins: 35 }, note: 'Lose 6 HP: 35 coins.' },
        { label: 'Leave it', effect: {} },
      ],
    },
    'two-player': {
      title: 'Two Player',
      text: 'A stranger in a hood taps the second joystick. “Best of one?”',
      choices: [
        { label: 'Accept', check: { kind: 'rally.match', rank: 0 }, win: { relic: 'random' }, lose: { hp: -5 }, note: 'Paddle Match. Win: a relic. Lose: 5 HP.' },
        { label: 'Decline', effect: {} },
      ],
    },
  },
};
