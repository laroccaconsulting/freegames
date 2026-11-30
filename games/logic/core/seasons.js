// Seasons: which seasonal look is in season, and the one look shared by
// every game. The hub page (site/) uses this file too (sync-core copies it).
//
// A seasonal look is the default while it's in season, for anyone who
// hasn't picked a theme; anyone can pick one any time. Each season draws its
// own scenery (hallows.js, christmas.js); applyTheme in ui.js puts it up.
//
// To add a season: an entry here, a scenery module, a
// :root[data-season='<id>'] block in base.css, and an option in each
// game's theme picker. Games without their own styling for a season show
// their dark palette under the season's core colours (see `base` below).

// from/to are [month 1-12, day], inclusive; a season may wrap the new year.
// base: the theme a game's own CSS sees during the season. Hallows games
// style [data-theme='hallows'] themselves; Christmas rides on 'dark'.
export const SEASONS = [
  { id: 'hallows', name: 'Hallows', from: [9, 1], to: [11, 7], base: 'hallows' },
  { id: 'christmas', name: 'Christmas', from: [11, 24], to: [1, 6], base: 'dark' },
];
export const SEASON_IDS = SEASONS.map((s) => s.id);
export const seasonById = (id) => SEASONS.find((s) => s.id === id) || null;

const dayOf = (m, d) => m * 100 + d;
function inRange(date, { from, to }) {
  const today = dayOf(date.getMonth() + 1, date.getDate());
  const a = dayOf(...from);
  const b = dayOf(...to);
  return a <= b ? today >= a && today <= b : today >= a || today <= b;
}

// The season on a date, or null.
export function seasonFor(date = new Date()) {
  return SEASONS.find((s) => inRange(date, s))?.id ?? null;
}
export const isHallowsSeason = (date = new Date()) => seasonFor(date) === 'hallows';

// The games list (hub) has one look for every game: a season id or
// 'classic'. Games on the same site read it from localStorage. The newest
// choice wins: changing the look on the hub applies to every game, and
// picking a theme inside a game afterwards overrides it for that game only.
// A game hosted on its own domain can't see the hub's choice.
const LOOK_KEY = 'freegames:look';

export function readLook() {
  try {
    const v = JSON.parse(localStorage.getItem(LOOK_KEY));
    return v && (v.look === 'classic' || SEASON_IDS.includes(v.look)) ? v : null;
  } catch {
    return null;
  }
}

export function saveLook(look) {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify({ look, at: Date.now() }));
  } catch {
    /* private mode: applies to this page only */
  }
}

// The theme a game shows. `picked` is the player's choice in the game (null
// if none), made at time `pickedAt`; `normal` is the game's usual default.
export function themeFor(picked, pickedAt, normal, date = new Date()) {
  const look = readLook();
  if (look && look.at >= (pickedAt || 0)) {
    if (look.look !== 'classic') return look.look;
    return picked && !SEASON_IDS.includes(picked) ? picked : normal;
  }
  return picked ?? seasonFor(date) ?? normal;
}

// Calls fn when the hub's look changes in another tab, or when the player
// comes back to a game page kept in the back/forward cache.
export function onLookChange(fn) {
  addEventListener('storage', (e) => e.key === LOOK_KEY && fn());
  addEventListener('pageshow', (e) => e.persisted && fn());
}
