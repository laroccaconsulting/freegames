// Full chess rules. Pure (no DOM).
//
// A position is { board: [64], turn, castle, ep, half, full }:
// square i = row * 8 + col, row 0 is the eighth rank (the top of the board
// as White sees it). Pieces: 'PNBRQK' for White, 'pnbrqk' for Black, ''
// for empty. castle is a string of the rights left ('KQkq', '-' or a
// part); ep is the square a pawn just skipped over (or -1); half counts
// moves since the last capture or pawn move (for the fifty-move rule).
//
// A move is { from, to, promo?, castle?: 'K'|'Q', ep?: true }.

export const FILES = 'abcdefgh';
export const squareName = (i) => `${FILES[i % 8]}${8 - Math.floor(i / 8)}`;
export const squareIndex = (name) => (8 - Number(name[1])) * 8 + FILES.indexOf(name[0]);
export const colorOf = (p) => (!p ? null : p === p.toUpperCase() ? 'w' : 'b');
export const other = (c) => (c === 'w' ? 'b' : 'w');
const row = (i) => i >> 3;
const col = (i) => i & 7;
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const QUEEN = [...ROOK, ...BISHOP];

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Is square i attacked by colour `by`?
export function attacked(board, i, by) {
  const r = row(i);
  const c = col(i);
  const white = by === 'w';
  const N = white ? 'N' : 'n';
  const K = white ? 'K' : 'k';
  const P = white ? 'P' : 'p';
  const RQ = white ? 'RQ' : 'rq';
  const BQ = white ? 'BQ' : 'bq';
  for (const [dr, dc] of KNIGHT) if (on(r + dr, c + dc) && board[(r + dr) * 8 + c + dc] === N) return true;
  for (const [dr, dc] of KING) if (on(r + dr, c + dc) && board[(r + dr) * 8 + c + dc] === K) return true;
  // White pawns attack upward (towards row 0), so they sit one row below.
  const pr = white ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) {
    if (c > 0 && board[pr * 8 + c - 1] === P) return true;
    if (c < 7 && board[pr * 8 + c + 1] === P) return true;
  }
  for (const [dirs, kinds] of [[ROOK, RQ], [BISHOP, BQ]]) {
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      while (on(rr, cc)) {
        const p = board[rr * 8 + cc];
        if (p) {
          if (kinds.includes(p)) return true;
          break;
        }
        rr += dr;
        cc += dc;
      }
    }
  }
  return false;
}

export const kingSquare = (board, color) => board.indexOf(color === 'w' ? 'K' : 'k');
export const inCheck = (pos, color = pos.turn) => attacked(pos.board, kingSquare(pos.board, color), other(color));

// Moves that follow the pieces' rules but may leave the king in check.
// capturesOnly: just captures and promotions (for the computer's search).
export function pseudo(pos, capturesOnly = false) {
  const { board, turn } = pos;
  const out = [];
  const white = turn === 'w';
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || (p === p.toUpperCase()) !== white) continue;
    const r = row(i);
    const c = col(i);
    const t = p.toLowerCase();
    if (t === 'p') {
      const dir = white ? -1 : 1;
      const start = white ? 6 : 1;
      const last = white ? 0 : 7;
      const push = (to) => {
        if (row(to) === last) for (const promo of 'qnrb') out.push({ from: i, to, promo: white ? promo.toUpperCase() : promo });
        else out.push({ from: i, to });
      };
      const one = (r + dir) * 8 + c;
      if (!board[one] && (!capturesOnly || r + dir === last)) {
        push(one);
        if (!capturesOnly && r === start && !board[(r + 2 * dir) * 8 + c]) out.push({ from: i, to: (r + 2 * dir) * 8 + c });
      }
      for (const dc of [-1, 1]) {
        if (c + dc < 0 || c + dc > 7) continue;
        const to = (r + dir) * 8 + c + dc;
        if (board[to] && colorOf(board[to]) !== turn) push(to);
        else if (to === pos.ep) out.push({ from: i, to, ep: true });
      }
      continue;
    }
    if (t === 'n' || t === 'k') {
      for (const [dr, dc] of t === 'n' ? KNIGHT : KING) {
        if (!on(r + dr, c + dc)) continue;
        const to = (r + dr) * 8 + c + dc;
        const q = board[to];
        if (q ? colorOf(q) !== turn : !capturesOnly) out.push({ from: i, to });
      }
      if (t === 'k' && !capturesOnly) castles(pos, i, out);
      continue;
    }
    const dirs = t === 'r' ? ROOK : t === 'b' ? BISHOP : QUEEN;
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      while (on(rr, cc)) {
        const to = rr * 8 + cc;
        const q = board[to];
        if (q) {
          if (colorOf(q) !== turn) out.push({ from: i, to });
          break;
        }
        if (!capturesOnly) out.push({ from: i, to });
        rr += dr;
        cc += dc;
      }
    }
  }
  return out;
}

function castles(pos, i, out) {
  const { board, turn, castle } = pos;
  const white = turn === 'w';
  const home = white ? 60 : 4;
  if (i !== home || !castle || castle === '-') return;
  const them = other(turn);
  if (attacked(board, home, them)) return;
  const rook = white ? 'R' : 'r';
  // King side: squares between empty, the king doesn't cross an attacked square.
  if (castle.includes(white ? 'K' : 'k') && board[home + 3] === rook && !board[home + 1] && !board[home + 2] && !attacked(board, home + 1, them) && !attacked(board, home + 2, them)) {
    out.push({ from: home, to: home + 2, castle: 'K' });
  }
  if (castle.includes(white ? 'Q' : 'q') && board[home - 4] === rook && !board[home - 1] && !board[home - 2] && !board[home - 3] && !attacked(board, home - 1, them) && !attacked(board, home - 2, them)) {
    out.push({ from: home, to: home - 2, castle: 'Q' });
  }
}

// Rights lost when a piece leaves or lands on these squares.
const RIGHTS = { 60: 'KQ', 56: 'Q', 63: 'K', 4: 'kq', 0: 'q', 7: 'k' };

export function play(pos, m) {
  const board = pos.board.slice();
  const p = board[m.from];
  const capture = board[m.to] || m.ep;
  board[m.to] = m.promo || p;
  board[m.from] = '';
  if (m.ep) board[m.to + (pos.turn === 'w' ? 8 : -8)] = '';
  if (m.castle) {
    const home = m.from;
    if (m.castle === 'K') {
      board[home + 1] = board[home + 3];
      board[home + 3] = '';
    } else {
      board[home - 1] = board[home - 4];
      board[home - 4] = '';
    }
  }
  let castle = pos.castle || '-';
  for (const sq of [m.from, m.to]) if (RIGHTS[sq]) for (const ch of RIGHTS[sq]) castle = castle.replace(ch, '');
  if (!castle) castle = '-';
  const pawn = p === 'P' || p === 'p';
  const ep = pawn && Math.abs(m.to - m.from) === 16 ? (m.to + m.from) / 2 : -1;
  return {
    board,
    turn: other(pos.turn),
    castle,
    ep,
    half: pawn || capture ? 0 : (pos.half || 0) + 1,
    full: (pos.full || 1) + (pos.turn === 'b' ? 1 : 0),
  };
}

export function legalMoves(pos) {
  return pseudo(pos).filter((m) => !inCheck(play(pos, m), pos.turn));
}

export const sameMove = (a, b) => a.from === b.from && a.to === b.to && (a.promo || '').toLowerCase() === (b.promo || '').toLowerCase();

// A position's identity for repetition: placement, turn, rights and a
// capturable en passant square.
export function keyOf(pos) {
  let ep = -1;
  if (pos.ep >= 0) {
    const pawn = pos.turn === 'w' ? 'P' : 'p';
    const r = row(pos.ep) + (pos.turn === 'w' ? 1 : -1);
    for (const dc of [-1, 1]) if (on(r, col(pos.ep) + dc) && pos.board[r * 8 + col(pos.ep) + dc] === pawn) ep = pos.ep;
  }
  return `${pos.board.map((p) => p || '.').join('')}${pos.turn}${pos.castle}${ep}`;
}

// Not enough to mate: K v K, K+minor v K, K+B v K+B with bishops on one colour.
export function insufficient(board) {
  const rest = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p === 'K' || p === 'k') continue;
    if ('PpRrQq'.includes(p)) return false;
    rest.push([p, (row(i) + col(i)) % 2]);
  }
  if (rest.length <= 1) return true;
  return rest.every(([p]) => p === 'B' || p === 'b') && new Set(rest.map(([, sq]) => sq)).size === 1;
}

// How the game stands: null while it goes on, or { result: '1-0' | '0-1' |
// '1/2', reason }. history: keys of every position so far (this one included).
export function status(pos, history = []) {
  const moves = legalMoves(pos);
  if (!moves.length) {
    if (inCheck(pos)) return { result: pos.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate' };
    return { result: '1/2', reason: 'stalemate' };
  }
  if (insufficient(pos.board)) return { result: '1/2', reason: 'material' };
  if ((pos.half || 0) >= 100) return { result: '1/2', reason: 'fifty' };
  const k = keyOf(pos);
  if (history.filter((h) => h === k).length >= 3) return { result: '1/2', reason: 'repetition' };
  return null;
}

// Standard notation for a move: Qh7#, exd8=Q+, Nbd2, O-O.
export function san(pos, m) {
  let s;
  if (m.castle) s = m.castle === 'K' ? 'O-O' : 'O-O-O';
  else {
    const p = pos.board[m.from];
    const t = p.toLowerCase();
    const capture = Boolean(pos.board[m.to]) || m.ep;
    if (t === 'p') s = `${capture ? `${FILES[col(m.from)]}x` : ''}${squareName(m.to)}${m.promo ? `=${m.promo.toUpperCase()}` : ''}`;
    else {
      const twins = legalMoves(pos).filter((o) => o.to === m.to && o.from !== m.from && pos.board[o.from] === p);
      let dis = '';
      if (twins.length) {
        if (twins.every((o) => col(o.from) !== col(m.from))) dis = FILES[col(m.from)];
        else if (twins.every((o) => row(o.from) !== row(m.from))) dis = String(8 - row(m.from));
        else dis = squareName(m.from);
      }
      s = `${t.toUpperCase()}${dis}${capture ? 'x' : ''}${squareName(m.to)}`;
    }
  }
  const after = play(pos, m);
  if (inCheck(after)) s += legalMoves(after).length ? '+' : '#';
  return s;
}

export function toFen(pos) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let s = '';
    let gap = 0;
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r * 8 + c];
      if (!p) gap++;
      else {
        if (gap) s += gap;
        gap = 0;
        s += p;
      }
    }
    rows.push(s + (gap || ''));
  }
  return `${rows.join('/')} ${pos.turn} ${pos.castle || '-'} ${pos.ep >= 0 ? squareName(pos.ep) : '-'} ${pos.half || 0} ${pos.full || 1}`;
}

export function fromFen(fen = START) {
  const [rows, turn = 'w', castle = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board = [];
  for (const ch of rows.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) board.push('');
    else board.push(ch);
  }
  return { board, turn, castle, ep: ep === '-' ? -1 : squareIndex(ep), half: Number(half), full: Number(full) };
}

// Material in pawns for one side (for the captured-pieces strip).
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function material(board, color) {
  let n = 0;
  for (const p of board) if (p && colorOf(p) === color) n += VALUE[p.toLowerCase()];
  return n;
}
