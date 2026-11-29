// What each Great Machine room ends by doing, drawn in ink like the board
// (no colour emoji: the game is drawn for daylight and e-paper screens).
// Line drawings on a 64-unit square, stroked in the current colour; the
// part named `move` is what animates when the room finishes (app.css).
const S = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
const FILL = 'fill="currentColor" stroke="none"';

export const FINALES = {
  // a bell on a bracket: it swings
  bell: `<path ${S} d="M20 6h24"/><g class="move swing"><path ${S} d="M32 6v6"/><path ${S} d="M19 44c3-3 3-9 3-15a10 10 0 0 1 20 0c0 6 0 12 3 15z"/><path ${S} d="M16 44h32"/><circle ${FILL} cx="32" cy="50" r="3.5"/></g>`,
  // a gong on its frame: it shudders
  gong: `<path ${S} d="M10 58V10h44v48M6 58h52M10 10h44"/><path ${S} d="M24 10v6M40 10v6"/><g class="move shake"><circle ${S} cx="32" cy="32" r="14"/><circle ${S} cx="32" cy="32" r="5"/></g>`,
  // a desk fan: the blades turn
  fan: `<path ${S} d="M32 40v16M22 58h20"/><circle ${S} cx="32" cy="26" r="18"/><g class="move spin"><path ${S} d="M32 26c-2-8 2-14 6-14s4 8-6 14zM32 26c8 0 12 6 10 9s-9 1-10-9zM32 26c-6 6-13 5-14 1s6-6 14-1z"/></g><circle ${FILL} cx="32" cy="26" r="2.5"/>`,
  // a clock: the minute hand sweeps round
  clock: `<circle ${S} cx="32" cy="34" r="22"/><path ${S} d="M32 14v4M32 50v4M12 34h4M48 34h4M22 8l-6 6M42 8l6 6"/><path ${S} d="M32 34l-8 6"/><g class="move tick"><path ${S} d="M32 34V18"/></g><circle ${FILL} cx="32" cy="34" r="2.5"/>`,
  // a flag pole: the flag runs up it
  flag: `<path ${S} d="M16 60V4M10 60h14"/><g class="move raise"><path ${S} d="M17 8h30l-7 8 7 8H17"/></g>`,
  // a jack-in-the-box: the head pops up on its spring
  jack: `<path ${S} d="M12 60V40h40v20zM12 40l-6-8M52 40l2-10"/><g class="move pop"><path ${S} d="M32 40l-6-4 12-4-12-4 12-4-6-4"/><circle ${S} cx="32" cy="12" r="8"/><path ${S} d="M29 14c2 2 4 2 6 0"/><circle ${FILL} cx="29" cy="10" r="1.3"/><circle ${FILL} cx="35" cy="10" r="1.3"/></g>`,
  // a warning lamp: its rays flash
  beacon: `<path ${S} d="M20 46a12 12 0 0 1 24 0zM16 46h32v8H16z"/><g class="move flash"><path ${S} d="M32 22v-8M18 28l-6-6M46 28l6-6M12 40H4M52 40h8"/></g>`,
  // a sign of bulbs: they blink in turn
  sign: `<rect ${S} x="6" y="16" width="52" height="28" rx="3"/><path ${S} d="M20 44v12M44 44v12"/><g class="move blink"><circle ${FILL} cx="16" cy="30" r="4"/><circle ${FILL} cx="32" cy="30" r="4"/><circle ${FILL} cx="48" cy="30" r="4"/></g>`,
  // a night light: a moon on a small lamp, glowing
  moon: `<path ${S} d="M24 52h16M28 52v6h8v-6"/><path ${S} d="M38 12a16 16 0 1 0 8 30 18 18 0 0 1-8-30z"/><g class="move glow"><path ${S} d="M48 10v6M45 13h6M54 24v4M52 26h4"/></g>`,
  // ta-da: a burst of streamers
  burst: `<g class="move pop-burst"><path ${S} d="M32 32l-14-14M32 32l14-14M32 32V8M32 32l-20 6M32 32l20 6M32 32l-10 18M32 32l10 18"/><circle ${FILL} cx="16" cy="14" r="2.5"/><circle ${FILL} cx="50" cy="12" r="2.5"/><circle ${FILL} cx="8" cy="40" r="2.5"/><circle ${FILL} cx="56" cy="40" r="2.5"/><circle ${FILL} cx="22" cy="54" r="2.5"/><circle ${FILL} cx="44" cy="54" r="2.5"/></g>`,
};

/** The drawing for a room's finale, as SVG markup (fixed strings, no user content). */
export const finaleSvg = (kind) => `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">${FINALES[kind] || FINALES.bell}</svg>`;
