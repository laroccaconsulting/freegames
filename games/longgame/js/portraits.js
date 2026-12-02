// Foe portraits: a bold emblem on a tinted, framed tarot card. Emblems
// are silhouettes drawn for this game on a 64×64 grid (fill, with a few
// cut-outs in the card's dark colour). Plain data plus one builder.
//
// To give a new foe a face, add it to PORTRAIT (id → emblem), or add an
// emblem if none fits. See docs/longgame-style.md.

const E = {
  imp: '<path d="M14 10l8 14M50 10l-8 14"/><path d="M32 18c11 0 18 8 18 19 0 10-8 19-18 19S14 47 14 37c0-11 7-19 18-19z"/><path d="M8 10l10 16 4-3zM56 10L46 26l-4-3z"/><circle cx="25" cy="34" r="3.5" class="cut"/><circle cx="39" cy="34" r="3.5" class="cut"/><path d="M23 44c5 5 13 5 18 0l-3 5h-12z" class="cut"/>',
  moth: '<path d="M32 18c-4-10-22-14-26-4-3 8 6 16 20 16-12 2-20 10-16 18 5 7 18 2 22-10 4 12 17 17 22 10 4-8-4-16-16-18 14 0 23-8 20-16-4-10-22-6-26 4z"/><path d="M29 12c-3-4-6-6-9-6M35 12c3-4 6-6 9-6" class="stroke"/><circle cx="20" cy="18" r="3" class="cut"/><circle cx="44" cy="18" r="3" class="cut"/>',
  crow: '<path d="M10 40c6-14 16-22 28-22 6 0 10 2 13 5l9 1-8 4c0 12-8 22-22 24l-6 8-2-8-8 4 3-8c-4 0-7-3-7-8z"/><circle cx="44" cy="25" r="2.5" class="cut"/><path d="M22 40c6 2 14 0 18-6" class="cutline"/>',
  lurker: '<path d="M10 46c0-18 10-30 22-30s22 12 22 30z"/><circle cx="24" cy="32" r="5" class="cut"/><circle cx="40" cy="32" r="5" class="cut"/><circle cx="25" cy="33" r="2"/><circle cx="41" cy="33" r="2"/><path d="M4 50c6-3 10 3 16 0s10 3 16 0 10 3 16 0 6 3 8 1M8 57c6-3 10 3 16 0s10 3 16 0 10 3 16 0" class="stroke"/>',
  wisp: '<path d="M32 6c6 10 16 16 16 30 0 12-8 20-16 20s-16-8-16-20c0-6 3-10 6-13 0 5 2 8 5 9-1-9 1-17 5-26z"/><circle cx="27" cy="38" r="3" class="cut"/><circle cx="37" cy="38" r="3" class="cut"/><path d="M28 47c3 2 5 2 8 0" class="cutline"/>',
  golem: '<path d="M22 8h20l4 10-2 6h8l6 14-6 6-4-10v20h-6v-8h-8v8h-6V34l-4 10-6-6 6-14h8l-2-6z"/><path d="M26 15h4v4h-4zM34 15h4v4h-4z" class="cut"/><path d="M27 27h10v3H27z" class="cut"/>',
  hound: '<path d="M8 30l10-14 6 6 10-4 14 4 8 10-4 6-10-2-4 10-8 2-2-8-10 2-6-6z"/><path d="M18 16l-2-8 8 6zM26 20l2-9 4 8z"/><circle cx="40" cy="26" r="2.5" class="cut"/><path d="M48 38l6 2" class="cutline"/>',
  helm: '<path d="M14 30c0-14 8-22 18-22s18 8 18 22v18l-6 6H20l-6-6z"/><path d="M18 30h28v5H18z" class="cut"/><path d="M30 38h4v12h-4z" class="cut"/><path d="M32 2v8" class="stroke"/>',
  owl: '<path d="M14 12l8 6c6-3 14-3 20 0l8-6-2 14c4 6 4 14 2 20-4 10-12 14-18 14s-14-4-18-14c-2-6-2-14 2-20z"/><circle cx="24" cy="30" r="7" class="cut"/><circle cx="40" cy="30" r="7" class="cut"/><circle cx="24" cy="30" r="3"/><circle cx="40" cy="30" r="3"/><path d="M29 38l3 5 3-5z" class="cut"/>',
  thorn: '<path d="M8 46c2-12 12-20 26-20 10 0 18 6 22 14l2 6z"/><path d="M14 36l-4-12 9 9zM22 30l-2-14 8 12zM31 27l2-15 4 15zM40 29l7-12-2 14zM48 34l10-8-6 12z"/><circle cx="48" cy="40" r="2.5" class="cut"/>',
  worm: '<path d="M12 50c-4-8 0-18 8-20s12 6 18 2 4-14 12-16 10 8 6 14c-2-4-6-6-8-4-4 4 0 14-8 20s-18 2-22-2c-2 4-4 6-6 6z"/><circle cx="46" cy="20" r="4" class="cut"/><circle cx="54" cy="21" r="4" class="cut"/><path d="M50 21h0" class="cutline"/>',
  hood: '<path d="M32 6c12 0 20 10 20 24v28H12V30C12 16 20 6 32 6z"/><path d="M32 18c6 0 10 5 10 12s-4 12-10 12-10-5-10-12 4-12 10-12z" class="cut"/><circle cx="28" cy="29" r="1.8"/><circle cx="36" cy="29" r="1.8"/><path d="M40 34v14" class="stroke"/>',
  sphinx: '<path d="M18 22c0-10 6-16 14-16s14 6 14 16l6 22H12z"/><path d="M24 22h16v14c0 4-4 7-8 7s-8-3-8-7z" class="cut"/><circle cx="28.5" cy="28" r="1.8"/><circle cx="35.5" cy="28" r="1.8"/><path d="M8 50h48v6H8z"/>',
  wasp: '<path d="M30 20c6 0 10 6 10 12s-4 8-6 14-2 12-4 12-2-6-4-12-6-8-6-14 4-12 10-12z" transform="rotate(-20 32 32)"/><path d="M26 22c-8-10-20-8-20-2s10 6 18 4zM38 20c4-12 18-14 20-8s-8 10-16 10z"/><path d="M23 38l14-5M25 45l12-4" class="cutline"/>',
  tome: '<path d="M6 16l26 6 26-6v34l-26 6-26-6z"/><path d="M32 22v34" class="cutline"/><path d="M12 40l4 4 4-4 4 4 4-4M36 40l4 4 4-4 4 4 4-4" class="cutline"/><circle cx="18" cy="30" r="3" class="cut"/><circle cx="46" cy="30" r="3" class="cut"/>',
  candle: '<path d="M32 4c4 6 8 9 8 15a8 8 0 0 1-16 0c0-6 4-9 8-15z"/><path d="M22 28h20v30H22z"/><path d="M42 34c4 2 4 8 0 10" class="stroke"/><circle cx="28" cy="40" r="2.5" class="cut"/><circle cx="36" cy="40" r="2.5" class="cut"/><path d="M28 49c3 2 5 2 8 0" class="cutline"/>',
  gear: '<path d="M28 6h8l2 7 6 3 6-4 6 6-4 6 3 6 7 2v8l-7 2-3 6 4 6-6 6-6-4-6 3-2 7h-8l-2-7-6-3-6 4-6-6 4-6-3-6-7-2v-8l7-2 3-6-4-6 6-6 6 4 6-3z"/><circle cx="32" cy="32" r="10" class="cut"/><circle cx="32" cy="32" r="4"/>',
  automaton: '<path d="M18 14h28v26H18z"/><path d="M32 4v10M26 4h12" class="stroke"/><path d="M22 22h8v6h-8zM34 22h8v6h-8z" class="cut"/><path d="M24 33h16v3H24z" class="cut"/><path d="M14 44h36l4 16H10z"/>',
  flame: '<path d="M32 4c4 10 18 16 18 32a18 18 0 0 1-36 0c0-8 4-14 9-18 0 7 3 11 7 12-2-10 0-18 2-26z"/><path d="M26 38l4 3M38 38l-4 3" class="cutline"/><path d="M27 48c3 3 7 3 10 0" class="cutline"/>',
  valve: '<circle cx="32" cy="22" r="16"/><circle cx="32" cy="22" r="11" class="cut"/><path d="M32 6v32M16 22h32M21 11l22 22M43 11L21 33" class="stroke"/><circle cx="32" cy="22" r="4"/><path d="M26 38h12v20H26z"/>',
  die: '<path d="M12 18l20-10 20 10v26L32 56 12 44z"/><path d="M12 18l20 10 20-10M32 28v28" class="cutline"/><circle cx="32" cy="17" r="3" class="cut"/><circle cx="20" cy="30" r="2.5" class="cut"/><circle cx="24" cy="42" r="2.5" class="cut"/><circle cx="40" cy="32" r="2.5" class="cut"/><circle cx="44" cy="44" r="2.5" class="cut"/><circle cx="42" cy="38" r="0"/>',
  swarm: '<circle cx="20" cy="18" r="6"/><circle cx="38" cy="14" r="5"/><circle cx="48" cy="28" r="6"/><circle cx="28" cy="32" r="7"/><circle cx="14" cy="40" r="5"/><circle cx="40" cy="44" r="6"/><circle cx="24" cy="52" r="4"/><circle cx="52" cy="50" r="3"/><circle cx="10" cy="26" r="3"/>',
  boiler: '<path d="M14 14h36v8h4v20h-4v12H14V42h-4V22h4z"/><circle cx="24" cy="32" r="5" class="cut"/><circle cx="40" cy="32" r="5" class="cut"/><path d="M22 46h20" class="cutline"/><path d="M20 14c0-6 4-10 4-10M44 14c0-6-4-10-4-10" class="stroke"/>',
  king: '<path d="M32 4v12M26 9h12" class="stroke"/><path d="M14 42c-6-12 4-22 18-14 14-8 24 2 18 14z"/><path d="M14 46h36v6H14zM10 54h44v6H10z"/>',
  quill: '<path d="M54 6C36 8 22 22 16 44l-4 14 6-6c18-6 30-20 36-46z"/><path d="M16 44c8-10 18-20 30-30" class="cutline"/><path d="M8 58h22" class="stroke"/><circle cx="46" cy="46" r="10" class="ring"/><path d="M46 34v24M34 46h24" class="stroke"/>',
  'eye-book': '<path d="M4 18l28 6 28-6v34l-28 6-28-6z"/><path d="M32 24v34" class="cutline"/><path d="M12 38c6-8 14-8 20 0-6 8-14 8-20 0zM32 38c6-8 14-8 20 0-6 8-14 8-20 0z" class="cut"/><circle cx="22" cy="38" r="3"/><circle cx="42" cy="38" r="3"/><path d="M32 4v10M24 8l4 7M40 8l-4 7" class="stroke"/>',
  'gear-eye': '<path d="M28 4h8l2 6 7 3 5-4 6 6-4 5 3 7 6 2v8l-6 2-3 7 4 5-6 6-5-4-7 3-2 6h-8l-2-6-7-3-5 4-6-6 4-5-3-7-6-2v-8l6-2 3-7-4-5 6-6 5 4 7-3z"/><path d="M18 32c6-9 22-9 28 0-6 9-22 9-28 0z" class="cut"/><circle cx="32" cy="32" r="5"/>',
  snowflake: '<path d="M32 4v56M8 18l48 28M8 46l48-28" class="stroke"/><path d="M26 8l6 6 6-6M26 56l6-6 6 6M6 26l8-2-2-8M58 38l-8 2 2 8M6 38l8 2-2 8M58 26l-8-2 2-8" class="stroke"/><circle cx="32" cy="32" r="7"/>',
  cabinet: '<path d="M16 4h32v14l4 4v38H12V22l4-4z"/><path d="M18 10h28v6H18z" class="cut"/><path d="M18 22h28v20H18z" class="cut"/><circle cx="26" cy="51" r="3" class="cut"/><path d="M36 51h8" class="cutline"/><path d="M22 32h4M38 28v8M34 32h8" class="stroke"/>',
};

export const PORTRAIT = {
  'mire-imp': 'imp',
  'lantern-moth': 'moth',
  'riddling-crow': 'crow',
  'bog-lurker': 'lurker',
  'fog-wisp': 'wisp',
  'stone-sentry': 'golem',
  'ink-hound': 'hound',
  'gate-warden': 'helm',
  'hexing-owl': 'owl',
  thornback: 'thorn',
  cartographer: 'quill',
  bookworm: 'worm',
  'silent-librarian': 'hood',
  'ink-golem': 'golem',
  'riddle-sphinx': 'sphinx',
  'paper-wasps': 'wasp',
  'mimic-tome': 'tome',
  'candle-wraith': 'candle',
  'head-censor': 'hood',
  'sphinx-of-pages': 'sphinx',
  'overdue-golem': 'golem',
  archivist: 'eye-book',
  'cog-mite': 'gear',
  'steam-hound': 'hound',
  'brass-duelist': 'helm',
  'furnace-imp': 'flame',
  'valve-golem': 'valve',
  'dice-automaton': 'die',
  'rivet-swarm': 'swarm',
  foreman: 'automaton',
  'tin-chessmaster': 'king',
  'boiler-titan': 'boiler',
  'great-gear': 'gear-eye',
  'snow-sprite': 'wisp',
  'chestnut-seller': 'flame',
  'ice-skater': 'moth',
  'sledge-hound': 'hound',
  'frost-moth': 'moth',
  'carol-ghost': 'hood',
  'snow-golem': 'golem',
  'ice-queen': 'king',
  'krampus-clown': 'imp',
  'yeti-bouncer': 'lurker',
  'frost-warden': 'snowflake',
  'token-goblin': 'imp',
  'neon-bat': 'wasp',
  'claw-machine': 'valve',
  'pinball-imp': 'die',
  'joystick-ghost': 'wisp',
  'scanline-wisp': 'swarm',
  'prize-golem': 'golem',
  'high-scorer': 'crow',
  'change-machine': 'automaton',
  'bumper-titan': 'boiler',
  'last-cabinet': 'cabinet',
};

// Each world tints its foes: [deep, mid, emblem].
const TINT = {
  vale: ['#1d2a26', '#3e5a4c', '#e6d7a8'],
  library: ['#1a1f36', '#33406e', '#f0dca0'],
  foundry: ['#2c1a12', '#7a3b1e', '#ffd28a'],
  frost: ['#14283a', '#3d6f8f', '#eaf6ff'],
  arcade: ['#1a0f2e', '#5a1f6e', '#7dffd8'],
};

// The portrait for a foe: an SVG string (100×130, a tarot card's shape).
export function portrait(id, world = 'vale', tier = 'normal') {
  const [deep, mid, glyph] = TINT[world] || TINT.vale;
  const emblem = E[PORTRAIT[id]] || E.wisp;
  const g = `p${Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7))}`;
  return `<svg viewBox="0 0 100 130" class="portrait ${tier}" aria-hidden="true">
  <defs><radialGradient id="${g}" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
  <rect width="100" height="130" fill="url(#${g})"/>
  <g fill="none" stroke="${glyph}" stroke-opacity=".18" stroke-width="1"><circle cx="50" cy="58" r="40"/><circle cx="50" cy="58" r="33"/></g>
  <g transform="translate(13 21) scale(1.15)" class="emblem" fill="${glyph}" stroke="${glyph}" stroke-width="0" style="--cut:${deep}">${emblem}</g>
</svg>`;
}
