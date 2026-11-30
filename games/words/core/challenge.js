// Challenge mode: how a game plays one fight for The Long Game.
//
// The Long Game opens a game in a frame with its challenge in the link:
// `../mines/#lg=<spec>`. The game sees `challengeHost()` return a host,
// plays the spec instead of its normal start, and reports back:
//
//   const host = challengeHost();          // null when played normally
//   if (host) startChallenge(host.spec);   // ...then, once it can be played:
//   host.ready();                          // the frame starts the clock
//   host.progress(0.4);                    // how far along (0..1), for partial credit
//   host.finish({ won: true, hints: 1 });  // once, when it ends
//
// While a challenge runs, saves stay in memory (see storage.js), so a fight
// never touches the player's own saved game, and the hub link, update
// notices and theme offers keep quiet. Each game's rules for a challenge
// live in its pure `js/challenge.js` (the cartridge); see docs/longgame.md.
//
// The helpers at the bottom are pure, for cartridges and their tests.

const SOURCE = 'longgame';

function readSpec() {
  try {
    if (typeof location === 'undefined') return null;
    const m = /(?:^#|&)lg=([^&]+)/.exec(location.hash);
    return m ? decodeSpec(m[1]) : null;
  } catch {
    return null;
  }
}

export function encodeSpec(spec) {
  const bytes = new TextEncoder().encode(JSON.stringify(spec));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSpec(text) {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Read once, when the first module loads, before a game tidies its link.
const SPEC = readSpec();
export const inChallenge = SPEC != null;

let host = null;
export function challengeHost() {
  if (!SPEC) return null;
  if (host) return host;
  const post = (msg) => {
    try {
      if (window.parent !== window) window.parent.postMessage({ source: SOURCE, ...msg }, location.origin);
    } catch {
      /* opened on its own: nothing to tell */
    }
  };
  let done = false;
  let last = 0;
  document.documentElement.dataset.challenge = '';
  if (SPEC.silence) document.documentElement.dataset.silence = '';
  let readied = false;
  host = {
    spec: SPEC,
    silence: Boolean(SPEC.silence),
    ready() {
      if (readied) return;
      readied = true;
      post({ type: 'ready' });
    },
    progress(p) {
      if (done) return;
      const v = Math.max(0, Math.min(1, Number(p) || 0));
      if (v === last) return;
      last = v;
      post({ type: 'progress', p: v });
    },
    finish(outcome) {
      if (done) return;
      done = true;
      post({ type: 'done', outcome: { p: outcome.won ? 1 : last, ...outcome } });
      if (window.parent === window) document.title = outcome.won ? 'Won' : 'Lost';
    },
    get done() {
      return done;
    },
    // Hide controls that make no sense in a fight (menus, new game).
    hide(...ids) {
      for (const id of ids) {
        const node = document.getElementById(id);
        node?.classList.add('no-challenge');
      }
    },
    // Keep a control visible but stop it opening menus.
    lock(...ids) {
      for (const id of ids) {
        const node = document.getElementById(id);
        if (node) {
          node.style.pointerEvents = 'none';
          node.tabIndex = -1;
        }
      }
    },
  };
  return host;
}

// ---------- Pure helpers for cartridges ----------

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// Rank 1..10 as 0..1.
export const tOf = (rank) => clamp((rank - 1) / 9, 0, 1);

// Stars for a win from the share of the time limit used, less one per hint
// (never below one star for a win).
export function timeStars(timeMs, limitSec, hints = 0, freeHints = 0) {
  const f = limitSec ? timeMs / 1000 / limitSec : 1;
  const base = f <= 0.5 ? 3 : f <= 0.75 ? 2 : 1;
  return clamp(base - Math.max(0, hints - freeHints), 1, 3);
}

// The usual grade: a win scores stars by time; a loss keeps its progress.
export function gradeByTime(spec, outcome) {
  if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.95) };
  return { won: true, stars: timeStars(outcome.timeMs || 0, spec.limit, outcome.hints || 0, outcome.freeHints || 0), p: 1 };
}

// Stars from moves against the solver's par: at par 3, within `slack` 2,
// else 1; a hint (beyond any free one) costs a star. outcome: { moves, par }.
export const gradeByMoves = (slack) => (spec, outcome) => {
  if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
  const over = (outcome.moves ?? 99) - (outcome.par ?? 0);
  const base = over <= 0 ? 3 : over <= slack ? 2 : 1;
  return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
};
