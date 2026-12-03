// Starting positions for the Long Game's chess cards. Pure (no DOM).
//   oddsFen(remove): the usual start with some of Black's pieces gone.
//   endingFen(pieces, seed): White's king and `pieces` against a lone
//   black king, placed at random but fair (no check, no capture at once).

import { START, fromFen, toFen, attacked, legalMoves, inCheck } from './chess.js';
import { mulberry32 } from '../core/rng.js';

// Which square each removable black piece starts on.
const HOME = { q: 3, r: 0, R: 7, n: 1, N: 6, b: 2, B: 5 };

export function oddsFen(remove = []) {
  const pos = fromFen(START);
  let castle = pos.castle;
  for (const k of remove) {
    pos.board[HOME[k]] = '';
    if (k === 'r') castle = castle.replace('q', '');
    if (k === 'R') castle = castle.replace('k', '');
  }
  pos.castle = castle || '-';
  return toFen(pos);
}

export function endingFen(pieces, seed) {
  const random = mulberry32(seed);
  for (let tries = 0; tries < 500; tries++) {
    const board = Array(64).fill('');
    const free = () => {
      let i;
      do i = Math.floor(random() * 64);
      while (board[i]);
      return i;
    };
    const wk = free();
    board[wk] = 'K';
    const bk = free();
    board[bk] = 'k';
    if (Math.abs((wk >> 3) - (bk >> 3)) <= 1 && Math.abs((wk & 7) - (bk & 7)) <= 1) continue;
    for (const p of pieces) board[free()] = p;
    const pos = { board, turn: 'w', castle: '-', ep: -1, half: 0, full: 1 };
    if (inCheck(pos, 'b') || inCheck(pos, 'w')) continue;
    // No white piece next to the black king, so nothing hangs at once.
    let hangs = false;
    for (let i = 0; i < 64; i++) {
      if (board[i] && board[i] !== 'K' && board[i] !== 'k' && Math.abs((i >> 3) - (bk >> 3)) <= 1 && Math.abs((i & 7) - (bk & 7)) <= 1) hangs = true;
    }
    if (hangs) continue;
    // Bishops on different colours.
    const bishops = [];
    for (let i = 0; i < 64; i++) if (board[i] === 'B') bishops.push(((i >> 3) + (i & 7)) % 2);
    if (bishops.length === 2 && bishops[0] === bishops[1]) continue;
    // Black must have moves after any quiet white move: start with Black
    // not boxed in already.
    if (!legalMoves({ ...pos, turn: 'b' }).length) continue;
    if (attacked(board, bk, 'w')) continue;
    return toFen(pos);
  }
  return '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';
}
