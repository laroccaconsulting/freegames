// Line art for the map and relics, as SVG path data on a 24×24 grid
// (drawn with stroke, no fill unless noted). Plain data.

export const NODE_ART = {
  fight: 'M5 19l9-9M14 10l1-5 4-1-1 4-5 1M19 19l-9-9M10 10L9 5 5 4l1 4 5 1M4 16l4 4M16 20l4-4',
  elite: 'M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6zM9 11l2 2 4-4',
  event: 'M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.2-1.5 2.3v.5M12 18h.01',
  shop: 'M6 8h12l-1 11H7zM9 8a3 3 0 0 1 6 0M10 13h4',
  camp: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5zM5 21l14-2M19 21L5 19',
  treasure: 'M4 10h16v9H4zM4 10a8 5 0 0 1 16 0M4 13h16M12 12v3',
  boss: 'M4 18l1.5-10 4.5 4.5L12 6l2 6.5L18.5 8 20 18zM4 21h16',
};

export const NODE_NAMES = { fight: 'Fight', elite: 'Elite', event: 'Event', shop: 'Shop', camp: 'Camp', treasure: 'Treasure', boss: 'Boss' };

export const RELIC_ART = {
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  whetstone: 'M4 15l7-9 9 3-7 9zM11 6l2 12',
  'first-light': 'M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2 2M15.7 15.7l2 2M6.3 17.7l2-2M15.7 8.3l2-2M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  metronome: 'M8 21l2-17h4l2 17zM6 21h12M12 15l4-9',
  'glass-cannon': 'M10 6l8 8-4 4-8-8zM6 10l-2 2 4 4M14 18l2 2M16 4l4 4',
  bloodstone: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  'magpie-purse': 'M7 9h10l1 10H6zM9 9c0-3 1.5-5 3-5s3 2 3 5M10 13h4',
  'loaded-die': 'M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01',
  'second-wind': 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8',
  'tortoise-shell': 'M4 14a8 6 0 0 1 16 0zM8 14l2-4h4l2 4M12 10V8M2 14h20',
  inkwell: 'M7 12h10v8H7zM9 12V9h6v3M12 9l5-6',
  'jewelers-loupe': 'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM14.5 14.5L20 20M8 10l2-2 2 2-2 2z',
  'silver-lining': 'M7 17a4 4 0 0 1 .5-8A5 5 0 0 1 17 9.5a3.8 3.8 0 0 1 0 7.5zM6 20h12',
  'butchers-ledger': 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  'patchwork-cloak': 'M12 3l6 4-2 14H8L6 7zM9 9h6M8.5 14h7M12 9v5',
  lodestone: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  quicksilver: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11zM9.5 15a2.5 2.5 0 0 0 2.5 2.5',
  'four-leaf': 'M12 12c-3-4-7-3-6 0s3 3 6 0zM12 12c4-3 3-7 0-6s-3 3 0 6zM12 12c3 4 7 3 6 0s-3-3-6 0zM12 12c-4 3-3 7 0 6s3-3 0-6zM12 12l3 9',
};
export const RELIC_FALLBACK = 'M12 3l7 6-7 12-7-12z';
