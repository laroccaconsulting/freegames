// Anagrams: a run of scrambled words, getting longer. Unscramble each one;
// any real word that uses exactly the same letters counts. Pure (no DOM).
//
// puzzle: { words: [{ word, letters, answers: [every anagram in the list] }] }

import { mulberry32, shuffle } from '../core/rng.js';

export const LENGTHS = [5, 5, 6, 6, 7, 7, 8, 8];

const keyOf = (w) => [...w].sort().join('');

// Every playable word, keyed by its sorted letters (built once per word list).
const index = new WeakMap();
function anagramsOf(dict, word) {
  let map = index.get(dict);
  if (!map) {
    map = new Map();
    for (const w of dict.list) {
      if (w.length < 4 || w.length > 9) continue;
      const k = keyOf(w);
      const list = map.get(k);
      if (list) list.push(w);
      else map.set(k, [w]);
    }
    index.set(dict, map);
  }
  return map.get(keyOf(word)) || [word];
}

// A run of words from a seed. Each is a common word, shown scrambled so the
// letters never spell a word themselves.
export function generate(dict, seed, { lengths = LENGTHS } = {}) {
  const random = mulberry32(seed);
  const used = new Set();
  const words = lengths.map((len) => {
    const pool = dict.commonByLen.get(len) || dict.commonByLen.get(6);
    let word = pool[Math.floor(random() * pool.length)];
    for (let t = 0; t < 50 && (used.has(keyOf(word)) || new Set(word).size < 3); t++) word = pool[Math.floor(random() * pool.length)];
    used.add(keyOf(word));
    const answers = anagramsOf(dict, word);
    let letters = word;
    for (let t = 0; t < 30 && answers.includes(letters); t++) letters = shuffle([...word], random).join('');
    return { word, letters, answers };
  });
  return { words };
}

// Is `guess` an answer for this word?
export const solves = (item, guess) => item.answers.includes(guess);
