// Chess pieces, drawn for this game as simple SVG shapes on a 45×45 grid.
// Plain data: the same shapes serve both colours, filled by CSS.

const BASE = '<path d="M10.5 36.5h24v3.5h-24z"/><path d="M13 31.5h19v5H13z"/>';

export const PIECES = {
  p: `<circle cx="22.5" cy="13.5" r="5"/><path d="M17.5 31.5c0-5 1.5-9 3-11h4c1.5 2 3 6 3 11z"/>${BASE}`,
  r: `<path d="M12.5 8.5h4.5v3.5h3v-3.5h5v3.5h3v-3.5h4.5v8l-3.5 2.5v12.5h-13V19l-3.5-2.5z"/><path d="M15 16.5h15" class="line"/>${BASE}`,
  n: `<path d="M14 31.5c0-6 5-9 6.5-13.5l-5.5 4-3.5-1 1-4 7-6.5 1.5-4 3 3.5c6.5 1.5 10 8 9.5 21.5z"/><circle cx="20" cy="12.5" r="1.3" class="eye"/>`,
  b: `<circle cx="22.5" cy="7.5" r="2.5"/><path d="M22.5 10.5c-6.5 4-8.5 11-5 17h10c3.5-6 1.5-13-5-17z"/><path d="M25.5 14.5l-4.5 5.5M17.5 27.5h10" class="line"/>${BASE}`,
  q: `<path d="M12 29.5l-3.5-15 7.5 8 2.5-11.5 4 10.5 4-10.5 2.5 11.5 7.5-8-3.5 15z"/><circle cx="8.5" cy="12.5" r="2.2"/><circle cx="18.5" cy="9" r="2.2"/><circle cx="26.5" cy="9" r="2.2"/><circle cx="36.5" cy="12.5" r="2.2"/>${BASE}`,
  k: `<path d="M22.5 4v9M18.5 7.5h8" class="line"/><path d="M12.5 30c-4-8.5 3-15 10-9 7-6 14 .5 10 9z"/><path d="M22.5 15c-2 2-2 4.5 0 6.5 2-2 2-4.5 0-6.5z"/>${BASE}`,
};

export function pieceSvg(p) {
  const white = p === p.toUpperCase();
  return `<svg viewBox="0 0 45 45" class="piece ${white ? 'white' : 'black'}" aria-hidden="true">${PIECES[p.toLowerCase()]}</svg>`;
}

export const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
