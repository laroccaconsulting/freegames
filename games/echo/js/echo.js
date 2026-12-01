// Echo: watch a sequence of pads light up (each with its own note and
// shape), then play it back. Each round adds one more. One wrong pad ends
// the run. Reverse mode asks for the sequence backwards. Pure (no DOM).
//
// state: { pads, seed, reverse, length (pads shown this round), at (how many
//          of the answer you've played), best, over }

import { mulberry32 } from '../core/rng.js';
import { hashSeed } from '../core/golf.js';

export const PAD_COUNTS = [4, 6, 9];
// Notes for the pads: a major pentatonic run, so any sequence sounds tuneful.
export const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
export const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'moon', 'drop', 'cross'];

// The whole sequence for a game, fixed by the seed: pad k of the run.
// No pad comes up three times in a row (that's no fun to watch).
export function sequence(seed, pads, length = 200) {
  const random = mulberry32(hashSeed(`echo:${seed}:${pads}`));
  const out = [];
  while (out.length < length) {
    const p = Math.floor(random() * pads);
    if (out.length >= 2 && out[out.length - 1] === p && out[out.length - 2] === p) continue;
    out.push(p);
  }
  return out;
}

export function newGame({ seed, pads = 4, reverse = false, start = 1 } = {}) {
  return { seed, pads, reverse, seq: sequence(seed, pads), length: start, at: 0, over: false, score: 0 };
}

// What the player must press now.
export const expected = (s) => (s.reverse ? s.seq[s.length - 1 - s.at] : s.seq[s.at]);

// Press a pad. Returns 'good' (keep going), 'round' (the round is done; the
// sequence grows) or 'wrong' (the run is over).
export function press(s, pad) {
  if (s.over) return null;
  if (pad !== expected(s)) {
    s.over = true;
    return 'wrong';
  }
  s.at++;
  if (s.at < s.length) return 'good';
  s.score = s.length;
  s.length++;
  s.at = 0;
  return 'round';
}

// How long each light stays on as the sequence grows (ms).
export const beat = (length, speed = 1) => Math.max(220, (640 - length * 18) / speed);
