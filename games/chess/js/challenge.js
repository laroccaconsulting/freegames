// Chess's cartridges for The Long Game. Odds Game: a whole game against
// the computer, which starts a piece or two short. Endgame: mate a lone
// king with a queen, a rook or two bishops. You play White. A draw counts
// as a loss. Stars by time against the limit. Pure (no DOM).
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';
import { oddsFen, endingFen } from './setups.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));
const NAMES = { q: 'queen', r: 'rook', R: 'rook', n: 'knight', N: 'knight', b: 'bishop', B: 'bishop' };

// [Black's missing pieces, computer level] by rank.
const ODDS = [
  [['q', 'r'], 1],
  [['q'], 1],
  [['q'], 2],
  [['r', 'n'], 2],
  [['r'], 2],
  [['q'], 3],
  [['r'], 3],
  [['n'], 3],
  [['r'], 4],
  [['n'], 4],
];
// [White's pieces, the defending king's level] by rank.
const ENDINGS = [
  ['QQ', 2],
  ['Q', 3],
  ['Q', 5],
  ['Q', 6],
  ['RR', 6],
  ['R', 4],
  ['R', 6],
  ['R', 6],
  ['BB', 5],
  ['BB', 6],
];

export const cartridge = {
  slug: 'chess',
  name: 'Chess',
  kinds: {
    odds: {
      name: 'Odds Game',
      attrs: ['strategy'],
      blurb: 'A whole game of chess as White. The computer starts a piece short. Checkmate it.',
      mods: [],
      make(rank, seed) {
        const [remove, level] = ODDS[clamp(rank) - 1];
        return { game: 'chess', kind: 'odds', fen: oddsFen(remove), remove, level, seed, limit: 600 + clamp(rank) * 30 };
      },
      describe: (s) => `No ${[...new Set(s.remove.map((k) => NAMES[k]))].join(' or ')} · level ${s.level}`,
      assist: {
        name: 'Distraction',
        desc: 'Odds Games: the computer plays a level weaker.',
        apply: (s) => ({ ...s, level: Math.max(1, s.level - 1) }),
      },
      grade: gradeByTime,
    },
    ending: {
      name: 'Endgame',
      attrs: ['strategy', 'logic'],
      blurb: 'Your king and a piece or two against a lone king. Mate it before fifty moves pass.',
      mods: [],
      make(rank, seed) {
        const [pieces, level] = ENDINGS[clamp(rank) - 1];
        return { game: 'chess', kind: 'ending', fen: endingFen(pieces.split(''), seed), pieces, level, seed, limit: 90 + clamp(rank) * 20 };
      },
      describe: (s) => `King and ${{ QQ: 'two queens', Q: 'queen', RR: 'two rooks', R: 'rook', BB: 'two bishops' }[s.pieces]}`,
      assist: {
        name: 'Reinforcement',
        desc: 'Endgames: a second rook joins you.',
        apply: (s) => ({ ...s, fen: endingFen([...s.pieces.split(''), 'R'], s.seed), pieces: s.pieces }),
      },
      grade: gradeByTime,
    },
  },
};
