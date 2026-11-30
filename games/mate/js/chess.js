// Chess rules for puzzles, and a mate solver. Pure (no DOM).
//
// A position is { board: [64], turn: 'w' | 'b' }. Square i = row * 8 + col,
// row 0 is the eighth rank (the top of the board as White sees it).
// Pieces: 'PNBRQK' for White, 'pnbrqk' for Black, '' for empty.
// Puzzles never need castling or en passant, so neither exists here;
// pawns promote (to any piece) and move two squares from their first rank.

export const FILES = 'abcdefgh';
export const squareName = (i) => `${FILES[i % 8]}${8 - Math.floor(i / 8)}`;
export const colorOf = (p) => (!p ? null : p === p.toUpperCase() ? 'w' : 'b');
export const other = (c) => (c === 'w' ? 'b' : 'w');
const row = (i) => Math.floor(i / 8);
const col = (i) => i % 8;
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

// Is square i attacked by colour `by`?
export function attacked(board, i, by) {
  const r = row(i);
  const c = col(i);
  const mine = (p) => p && colorOf(p) === by;
  const is = (p, t) => mine(p) && p.toLowerCase() === t;
  for (const [dr, dc] of KNIGHT) if (on(r + dr, c + dc) && is(board[(r + dr) * 8 + c + dc], 'n')) return true;
  for (const [dr, dc] of KING) if (on(r + dr, c + dc) && is(board[(r + dr) * 8 + c + dc], 'k')) return true;
  // White pawns attack upward (towards row 0), so they sit one row below.
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) if (on(pr, c + dc) && is(board[pr * 8 + c + dc], 'p')) return true;
  for (const [dirs, kinds] of [[ROOK, 'rq'], [BISHOP, 'bq']]) {
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      while (on(rr, cc)) {
        const p = board[rr * 8 + cc];
        if (p) {
          if (mine(p) && kinds.includes(p.toLowerCase())) return true;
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

function pseudo(pos) {
  const { board, turn } = pos;
  const out = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || colorOf(p) !== turn) continue;
    const r = row(i);
    const c = col(i);
    const t = p.toLowerCase();
    const add = (to) => {
      const q = board[to];
      if (q && colorOf(q) === turn) return false;
      out.push({ from: i, to });
      return !q;
    };
    if (t === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const start = turn === 'w' ? 6 : 1;
      const last = turn === 'w' ? 0 : 7;
      const push = (to) => {
        if (row(to) === last) for (const promo of 'qrbn') out.push({ from: i, to, promo: turn === 'w' ? promo.toUpperCase() : promo });
        else out.push({ from: i, to });
      };
      if (on(r + dir, c) && !board[(r + dir) * 8 + c]) {
        push((r + dir) * 8 + c);
        if (r === start && !board[(r + 2 * dir) * 8 + c]) out.push({ from: i, to: (r + 2 * dir) * 8 + c });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + dir, c + dc)) continue;
        const to = (r + dir) * 8 + c + dc;
        if (board[to] && colorOf(board[to]) !== turn) push(to);
      }
    } else if (t === 'n' || t === 'k') {
      for (const [dr, dc] of t === 'n' ? KNIGHT : KING) if (on(r + dr, c + dc)) add((r + dr) * 8 + c + dc);
    } else {
      const dirs = t === 'r' ? ROOK : t === 'b' ? BISHOP : [...ROOK, ...BISHOP];
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        while (on(rr, cc) && add(rr * 8 + cc)) {
          rr += dr;
          cc += dc;
        }
      }
    }
  }
  return out;
}

export function play(pos, m) {
  const board = pos.board.slice();
  board[m.to] = m.promo || board[m.from];
  board[m.from] = '';
  return { board, turn: other(pos.turn) };
}

export function legalMoves(pos) {
  return pseudo(pos).filter((m) => !inCheck(play(pos, m), pos.turn));
}

export const isMate = (pos) => inCheck(pos) && legalMoves(pos).length === 0;
export const isStalemate = (pos) => !inCheck(pos) && legalMoves(pos).length === 0;
export const sameMove = (a, b) => a.from === b.from && a.to === b.to && (a.promo || '').toLowerCase() === (b.promo || '').toLowerCase();

// Can the side to move force mate within n of its own moves?
export function forcedMate(pos, n) {
  return n > 0 && mateMoves(pos, n, 1).length > 0;
}

// The first moves that force mate within n moves (stops after `max`).
export function mateMoves(pos, n, max = Infinity) {
  const out = [];
  if (n < 1) return out;
  for (const m of legalMoves(pos)) {
    const after = play(pos, m);
    if (defenceFails(after, n - 1)) {
      out.push(m);
      if (out.length >= max) break;
    }
  }
  return out;
}

// The defender is to move: true if every reply still loses within n.
function defenceFails(pos, n) {
  const replies = legalMoves(pos);
  if (!replies.length) return inCheck(pos);
  if (n === 0) return false;
  return replies.every((r) => forcedMate(play(pos, r), n));
}

// The defender's replies that last longest (for the computer to play).
export function stubbornReplies(pos, n) {
  const replies = legalMoves(pos);
  // Prefer replies after which mate takes the full n moves.
  const slow = replies.filter((r) => !forcedMate(play(pos, r), n - 1));
  return slow.length ? slow : replies;
}

// Standard notation for a move: Qh7#, exd8=Q+, Nbd2.
export function san(pos, m) {
  const p = pos.board[m.from];
  const t = p.toLowerCase();
  const capture = Boolean(pos.board[m.to]);
  let s;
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
  const after = play(pos, m);
  return s + (isMate(after) ? '#' : inCheck(after) ? '+' : '');
}

// A position as a short string (board + turn), for links and tests.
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
  return `${rows.join('/')} ${pos.turn}`;
}

export function fromFen(fen) {
  const [rows, turn = 'w'] = fen.trim().split(/\s+/);
  const board = [];
  for (const ch of rows.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) board.push('');
    else board.push(ch);
  }
  return { board, turn };
}
