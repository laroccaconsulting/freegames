import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast, formatTime } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { dateKey, dailyNumber, dailySeed, dailyStreak, parseHash, buildHash, shareText, hashSeed } from './core/golf.js';
import { icon, withIcon, medal } from './core/icons.js';
import { makeDict } from './js/dict.js';
import * as codeword from './js/codeword.js';
import * as wheel from './js/wheel.js';
import * as ladder from './js/ladder.js';
import * as wgrid from './js/grid.js';
import * as wsearch from './js/search.js';
import * as anagram from './js/anagram.js';
import * as crypto from './js/crypto.js';
import { rating, overText, squares } from './core/golf.js';
import { makeAchievements } from './core/achievements.js';
import ACHIEVEMENTS from './achievements.js';
import { challengeHost } from './core/challenge.js';
import { wheelTarget, gridTarget } from './js/challenge.js';

// A Long Game fight (core/challenge.js): its spec comes from js/challenge.js.
const host = challengeHost();

const LAUNCH_DAY = '2026-09-25';
const store = makeStore('words');
const ach = makeAchievements('words', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, autoNext: true });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const announce = (text) => ($('announce').textContent = text);

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(value);
});

const sfx = {
  key() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.025, freq: 3200, q: 1.5, gain: 0.12 });
  },
  good(len = 4) {
    const ac = audio();
    if (!ac) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    for (let i = 0; i < Math.min(notes.length, len - 2); i++) tone(ac, { freq: notes[i], duration: 0.25, gain: 0.05, when: i * 0.06 });
  },
  bad: () => sounds.invalid(),
  win: () => sounds.win(),
};

// ---------- Words ----------

let dict = null;
async function loadDict() {
  const [w, c] = await Promise.all(['data/words.txt', 'data/common.txt'].map((f) => fetch(f).then((r) => r.text())));
  dict = makeDict(w, c);
}

// ---------- Puzzles ----------

// spec: { mode: 'codeword' | 'wheel' | 'ladder' | 'grid' | 'search', daily: 'YYYY-MM-DD' } or { mode, n } (numbered puzzles)
const MODE_NAMES = { codeword: 'Codeword', wheel: 'Word Wheel', ladder: 'Word Ladder', grid: 'Word Grid', search: 'Word Search', anagram: 'Anagrams', crypto: 'Cryptogram' };
const specId = (s) => `${s.mode}:${s.daily ? `d${s.daily}` : `n${s.n}`}`;
const seedOf = (s) => (s.daily ? dailySeed(`words-${s.mode}`, s.daily) : hashSeed(`words-${s.mode}:${s.n}`));
const titleOf = (s) => `${MODE_NAMES[s.mode]} ${s.daily ? `· Daily #${dailyNumber(s.daily, LAUNCH_DAY)}` : `#${s.n}`}`;
const today = () => dateKey();

let spec = null;
let puzzle = null;
let prefixCache = null;
const prefixes = () => (prefixCache ||= wgrid.prefixSet(dict.list));
let play = null; // saved progress for this puzzle

function open(next) {
  spec = next;
  store.set('last', spec);
  const seed = seedOf(spec);
  const fresh = { codeword: () => codeword.generate(dict, seed), wheel: () => wheel.generate(dict, seed), ladder: () => ladder.generate(dict, seed), grid: () => wgrid.generate(dict, seed, prefixes()), search: () => wsearch.generate(dict, seed), anagram: () => anagram.generate(dict, seed), crypto: () => crypto.generate(seed) };
  puzzle = fresh[spec.mode]();
  const saved = store.get(`p:${specId(spec)}`);
  const blank = { codeword: { guesses: {}, hints: 0, checks: 0, time: 0, done: false }, wheel: { found: [], revealed: false, done: false }, ladder: { steps: [], hints: 0, done: false }, grid: { found: [], revealed: false, done: false }, search: { found: [], hints: 0, time: 0, done: false }, anagram: ANAGRAM_BLANK(), crypto: { guesses: {}, hints: 0, checks: 0, time: 0, done: false } };
  play = { ...blank[spec.mode], ...saved };
  ({ codeword: startCodeword, wheel: startWheel, ladder: startLadder, grid: startGrid, search: startSearch, anagram: startAnagram, crypto: startCrypto })[spec.mode]();
  $('title').textContent = MODE_NAMES[spec.mode];
  $('subtitle').textContent = spec.daily ? `Daily #${dailyNumber(spec.daily, LAUNCH_DAY)}${streakText()}` : `Puzzle #${spec.n}`;
  announce(titleOf(spec));
}

const save = () => spec && !spec.lg && store.set(`p:${specId(spec)}`, play);
const streakText = () => {
  const s = dailyStreak(store.get(`daily-${spec.mode}`, {}), today());
  return s ? ` · ${s}-day streak` : '';
};

function markDaily(result) {
  // Every finish passes through here, so it's where "one of each" is counted.
  const kinds = new Set([...store.get('finished-kinds', []), spec.mode]);
  store.set('finished-kinds', [...kinds]);
  if (['codeword', 'wheel', 'ladder', 'grid', 'search'].every((k) => kinds.has(k))) ach.unlock('all-five');
  if (!spec.daily) return;
  const log = store.get(`daily-${spec.mode}`, {});
  if (!log[spec.daily]) store.set(`daily-${spec.mode}`, { ...log, [spec.daily]: result });
  ach.unlock('daily');
  ach.at('streak-7', dailyStreak(store.get(`daily-${spec.mode}`, {}), today()));
}

function tool(id, name, label, onClick) {
  // In a Long Game fight there are no menus, new puzzles or answers.
  if (host && ['new-btn', 'menu-btn', 'reveal-btn', 'help-btn'].includes(id)) return el('span', { hidden: true });
  const b = el('button', { class: 'tool', id, onclick: onClick }, icon(name, { size: 22 }), el('span', {}, label));
  return b;
}

// ---------- Codeword ----------

let selected = null; // the number being filled in
let wrong = [];
let clock = null;

function startCodeword() {
  selected = null;
  wrong = [];
  const size = puzzle.size;
  const grid = el('div', { class: 'cw-grid', style: `--n: ${size}`, role: 'grid', 'aria-label': 'Codeword grid' });
  puzzle.cells.forEach((l, i) => {
    if (!l) {
      grid.append(el('div', { class: 'cw-block' }));
      return;
    }
    const n = puzzle.code[l];
    grid.append(el('button', { class: 'cw-cell', dataset: { i, n }, onclick: () => select(n), 'aria-label': `Number ${n}` }, el('small', {}, n), el('b', {})));
  });
  const keyStrip = el('div', { class: 'cw-key', 'aria-label': 'Code key' });
  const nums = Object.values(puzzle.code).sort((a, b) => a - b);
  for (const n of nums) keyStrip.append(el('button', { class: 'cw-keycell', dataset: { n }, onclick: () => select(n) }, el('small', {}, n), el('b', {})));
  const kb = el('div', { class: 'kb' });
  for (const row of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']) {
    const r = el('div', { class: 'kb-row' });
    for (const ch of row) r.append(el('button', { class: 'kb-key', dataset: { l: ch }, onclick: () => type(ch) }, ch.toUpperCase()));
    kb.append(r);
  }
  kb.lastChild.append(el('button', { class: 'kb-key wide', onclick: () => type(''), 'aria-label': 'Clear' }, '⌫'));
  $('stage').replaceChildren(el('div', { class: 'cw' }, grid, keyStrip, kb));
  $('toolbar').replaceChildren(
    tool('check-btn', 'check', 'Check', check),
    tool('hint-btn', 'bulb', 'Reveal', reveal),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'codeword', n: nextNumber('codeword') })),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  const first = nums.find((n) => !givenNumber(n) && !play.guesses[n]);
  if (first && !play.done) select(first);
  renderCodeword();
  clearInterval(clock);
  let last = Date.now();
  clock = setInterval(() => {
    const now = Date.now();
    if (spec?.mode === 'codeword' && !play.done && document.visibilityState === 'visible') {
      play.time += (now - last) / 1000;
      if (Math.round(play.time) % 5 === 0) save();
    }
    last = now;
  }, 1000);
}

const givenNumber = (n) => puzzle.given.some((l) => puzzle.code[l] === n);
const letterOf = (n) => Object.keys(puzzle.code).find((l) => puzzle.code[l] === n);

function select(n) {
  if (play.done || givenNumber(n)) {
    if (givenNumber(n)) toast(`${n} is ${letterOf(n).toUpperCase()}: given at the start`);
    return;
  }
  selected = n;
  renderCodeword();
}

function type(letter) {
  if (play.done || selected == null) return;
  const guesses = { ...play.guesses };
  if (letter) {
    if (puzzle.given.includes(letter)) {
      sfx.bad();
      toast(`${letter.toUpperCase()} is already given`);
      return;
    }
    // A letter belongs to one number: move it if it was used elsewhere.
    for (const [n, l] of Object.entries(guesses)) if (l === letter) delete guesses[n];
    guesses[selected] = letter;
  } else delete guesses[selected];
  play.guesses = guesses;
  wrong = wrong.filter((n) => n !== selected);
  sfx.key();
  if (letter && settings.get('autoNext')) {
    const nums = Object.values(puzzle.code).sort((a, b) => a - b);
    const next = nums.find((n) => n > selected && !givenNumber(n) && !guesses[n]) ?? nums.find((n) => !givenNumber(n) && !guesses[n]);
    if (next != null) selected = next;
  }
  save();
  renderCodeword();
  if (host) {
    const nums = Object.values(puzzle.code).filter((n) => !givenNumber(n));
    host.progress(Math.min(0.9, nums.filter((n) => play.guesses[n] === letterOf(n)).length / (nums.length || 1)));
  }
  if (codeword.isSolved(puzzle, play.guesses)) finishCodeword();
}

function check() {
  if (play.done) return;
  wrong = codeword.mistakes(puzzle, play.guesses);
  play.checks++;
  save();
  renderCodeword();
  toast(wrong.length ? `${wrong.length} letter${wrong.length > 1 ? 's are' : ' is'} wrong` : 'Everything so far is right');
}

function reveal() {
  if (play.done || host?.silence) return;
  const target = selected != null && play.guesses[selected] !== letterOf(selected) ? selected : Object.values(puzzle.code).find((n) => !givenNumber(n) && play.guesses[n] !== letterOf(n));
  if (target == null) return;
  const l = letterOf(target);
  const guesses = { ...play.guesses };
  for (const [n, g] of Object.entries(guesses)) if (g === l) delete guesses[n];
  guesses[target] = l;
  play.guesses = guesses;
  play.hints++;
  selected = target;
  save();
  renderCodeword();
  announce(`${target} is ${l.toUpperCase()}`);
  if (codeword.isSolved(puzzle, play.guesses)) finishCodeword();
}

function renderCodeword() {
  const used = new Set([...Object.values(play.guesses), ...puzzle.given]);
  for (const cell of document.querySelectorAll('.cw-cell')) {
    const i = Number(cell.dataset.i);
    const n = Number(cell.dataset.n);
    cell.querySelector('b').textContent = codeword.shown(puzzle, play.guesses, i).toUpperCase();
    cell.classList.toggle('sel', n === selected);
    cell.classList.toggle('given', givenNumber(n));
    cell.classList.toggle('wrong', wrong.includes(n));
  }
  for (const k of document.querySelectorAll('.cw-keycell')) {
    const n = Number(k.dataset.n);
    k.querySelector('b').textContent = (givenNumber(n) ? letterOf(n) : play.guesses[n] || '').toUpperCase();
    k.classList.toggle('sel', n === selected);
    k.classList.toggle('given', givenNumber(n));
    k.classList.toggle('wrong', wrong.includes(n));
  }
  for (const k of document.querySelectorAll('.kb-key[data-l]')) k.classList.toggle('used', used.has(k.dataset.l));
  const total = Object.keys(puzzle.code).length;
  const filled = Object.values(puzzle.code).filter((n) => givenNumber(n) || play.guesses[n]).length;
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Letters'), el('b', {}, `${filled}/${total}`)));
}

function finishCodeword() {
  play.done = true;
  selected = null;
  save();
  renderCodeword();
  if (host) {
    sfx.win();
    host.finish({ won: true, hints: play.hints });
    return;
  }
  ach.unlock('codeword');
  if (!play.hints && !play.checks) ach.unlock('codeword-clean');

  markDaily({ time: Math.round(play.time), hints: play.hints });
  sfx.win();
  document.querySelector('.cw-grid')?.classList.add('solved');
  const clean = !play.hints && !play.checks;
  const text = `Words · ${titleOf(spec)} ${clean ? '💎' : '✅'}\nCracked in ${formatTime(play.time)}${play.hints ? ` · 💡${play.hints}` : ''}${play.checks ? ` · ✔︎${play.checks}` : ''}`;
  setTimeout(() => results({ title: 'Code cracked!', medalIcon: clean ? 'diamond' : 'check', lines: [`Time: ${formatTime(play.time)}`, play.hints ? `Letters revealed: ${play.hints}` : 'No letters revealed', play.checks ? `Checks: ${play.checks}` : null], text }), 900);
}

// ---------- Word Wheel ----------

let entry = []; // indexes into the wheel letters (0..7 outer, 8 centre)

function startWheel() {
  entry = [];
  const letters = [...puzzle.letters, puzzle.centre];
  const ring = el('div', { class: 'wheel', role: 'group', 'aria-label': 'Letters' });
  letters.forEach((l, i) => {
    const angle = (i / 8) * 360;
    ring.append(el('button', { class: `wl ${i === 8 ? 'centre' : ''}`, dataset: { i }, style: i < 8 ? `--a: ${angle}deg` : '', onclick: () => addLetter(i) }, l.toUpperCase()));
  });
  $('stage').replaceChildren(
    el(
      'div',
      { class: 'wh' },
      el('div', { class: 'wh-progress' }, el('div', { class: 'bar' }, el('i', {})), el('small', { class: 'bar-label' })),
      el('div', { class: 'wh-entry', id: 'entry', 'aria-live': 'polite' }),
      ring,
      el('div', { class: 'wh-actions' }, el('button', { class: 'btn', onclick: backspace }, 'Delete'), el('button', { class: 'btn', onclick: shuffleWheel }, withIcon('shuffle', 'Shuffle')), el('button', { class: 'btn btn-primary', onclick: submit }, 'Enter')),
      el('div', { class: 'wh-found', id: 'found' }),
    ),
  );
  $('toolbar').replaceChildren(
    tool('reveal-btn', 'flag', 'Answers', revealAnswers),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'wheel', n: nextNumber('wheel') })),
    tool('help-btn', 'help', 'Rules', openHelp),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  renderWheel();
}

function addLetter(i) {
  if (play.revealed || entry.includes(i)) return;
  entry.push(i);
  sfx.key();
  renderWheel();
}
function backspace() {
  entry.pop();
  renderWheel();
}
function shuffleWheel() {
  const outer = puzzle.letters.split('');
  for (let i = outer.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [outer[i], outer[j]] = [outer[j], outer[i]];
  }
  puzzle = { ...puzzle, letters: outer.join('') };
  entry = [];
  startWheel();
}

function submit() {
  if (play.revealed) return;
  const letters = [...puzzle.letters, puzzle.centre];
  const word = entry.map((i) => letters[i]).join('');
  entry = [];
  if (!word) return;
  const why = wheel.check(dict, puzzle, word, play.found);
  if (why) {
    sfx.bad();
    toast(why);
    document.getElementById('entry')?.classList.add('shake');
    setTimeout(() => document.getElementById('entry')?.classList.remove('shake'), 400);
    renderWheel();
    return;
  }
  const before = wheel.level(puzzle, play.found);
  play.found = [...play.found, word];
  const after = wheel.level(puzzle, play.found);
  save();
  sfx.good(word.length);
  const bonus = !puzzle.common.includes(word);
  if (word.length === 9) toast(`${word.toUpperCase()}: the nine-letter word!`);
  else if (after.tier > before.tier) toast(`${after.label}!`);
  else toast(bonus ? `${word}: bonus word` : `${word} +1`, { duration: 1200 });
  renderWheel();
  if (host) {
    const need = wheelTarget(host.spec, puzzle.common.length);
    host.progress(after.n / need);
    if (after.n >= need) {
      play.done = true;
      sfx.win();
      host.finish({ won: true });
    }
    return;
  }
  if (after.tier === 4 && before.tier < 4) finishWheel();
}

function renderWheel() {
  const letters = [...puzzle.letters, puzzle.centre];
  for (const b of document.querySelectorAll('.wl')) b.classList.toggle('used', entry.includes(Number(b.dataset.i)));
  const e = $('entry');
  if (e) e.textContent = entry.map((i) => letters[i]).join('').toUpperCase() || ' ';
  const lv = wheel.level(puzzle, play.found);
  const total = puzzle.common.length;
  const t = wheel.targets(total);
  const bar = document.querySelector('.wh-progress i');
  if (bar) bar.style.width = `${(100 * lv.n) / total}%`;
  const label = document.querySelector('.bar-label');
  if (label && host) label.textContent = `${lv.n} of ${wheelTarget(host.spec, total)} words needed`;
  else if (label) label.textContent = `${lv.label} · ${lv.n} of ${total} words${lv.tier < 4 ? ` · next: ${[t.good, t.great, t.excellent, total][lv.tier]}` : ''}`;
  const found = $('found');
  if (found) {
    const show = play.revealed ? [...new Set([...puzzle.common, ...play.found])].sort() : [...play.found].sort();
    found.replaceChildren(...show.map((w) => el('span', { class: `word ${play.found.includes(w) ? '' : 'missed'} ${w.length === 9 ? 'nine' : ''} ${puzzle.common.includes(w) ? '' : 'bonus'}` }, w)));
  }
  const nine = play.found.some((w) => w.length === 9);
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Words'), el('b', {}, lv.n)), el('div', { class: `chip ${nine ? 'nine' : ''}` }, el('small', {}, 'Nine'), el('b', {}, nine ? '★' : '–')));
}

async function revealAnswers() {
  if (play.revealed) return;
  const ok = await openDialog({ title: 'Show the answers?', body: 'This ends the puzzle. Words you missed are shown in grey.', actions: [{ label: 'Keep going', value: null }, { label: 'Show answers', value: 'yes', primary: true }] });
  if (ok !== 'yes') return;
  play.revealed = true;
  save();
  renderWheel();
  finishWheel();
}

function finishWheel() {
  play.done = true;
  save();
  const lv = wheel.level(puzzle, play.found);
  const nine = play.found.some((w) => w.length === 9);
  if (nine) ach.unlock('nine');
  if (lv.tier >= 4) ach.unlock('wheel-genius');
  markDaily({ n: lv.n, total: puzzle.common.length, nine });
  if (lv.tier >= 3) sfx.win();
  const text = `Words · ${titleOf(spec)} ${['🌱', '👍', '🌟', '💎', '🧠'][lv.tier]}\n${lv.label}: ${lv.n} of ${puzzle.common.length} words${nine ? ' · found the nine ⭐' : ''}`;
  results({ title: lv.label, medalIcon: ['medal', 'check', 'star', 'diamond', 'trophy'][lv.tier], lines: [`${lv.n} of ${puzzle.common.length} words`, nine ? `Nine-letter word: ${puzzle.nine.toUpperCase()}` : `The nine-letter word was ${puzzle.nine.toUpperCase()}`], text });
}

// ---------- Word Ladder ----------

let typed = '';

function startLadder() {
  typed = '';
  const kb = el('div', { class: 'kb' });
  for (const row of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']) {
    const r = el('div', { class: 'kb-row' });
    for (const ch of row) r.append(el('button', { class: 'kb-key', onclick: () => ladderKey(ch) }, ch.toUpperCase()));
    kb.append(r);
  }
  kb.lastChild.prepend(el('button', { class: 'kb-key wide', onclick: () => ladderKey('Enter') }, 'Go'));
  kb.lastChild.append(el('button', { class: 'kb-key wide', onclick: () => ladderKey('Backspace'), 'aria-label': 'Delete' }, '⌫'));
  $('stage').replaceChildren(el('div', { class: 'ld' }, el('div', { class: 'ladder', id: 'ladder' }), kb));
  $('toolbar').replaceChildren(
    tool('undo-btn', 'flag', 'Back a step', ladderBack),
    tool('hint-btn', 'bulb', 'Hint', ladderHint),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'ladder', n: nextNumber('ladder') })),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  renderLadder();
}

const ladderLast = () => (play.steps.length ? play.steps[play.steps.length - 1] : puzzle.start);

function ladderKey(k) {
  if (play.done) return;
  if (k === 'Backspace') typed = typed.slice(0, -1);
  else if (k === 'Enter') {
    const word = typed;
    const why = ladder.checkStep(dict, ladderLast(), word);
    if (why) {
      sfx.bad();
      toast(why);
      document.querySelector('.rung.typing')?.classList.add('shake');
      return;
    }
    play.steps = [...play.steps, word];
    typed = '';
    sfx.good(4);
    save();
    if (word === puzzle.end) finishLadder();
    else if (host) {
      const graph = ladder.makeGraph(dict.byLen.get(puzzle.length));
      const left = ladder.shortest(graph, word, puzzle.end)?.length - 1;
      host.progress(left > 0 ? 0.85 * (1 - left / (puzzle.par + 1)) : 0);
    }
  } else if (/^[a-z]$/.test(k) && typed.length < puzzle.length) {
    typed += k;
    sfx.key();
  }
  renderLadder();
}

function ladderBack() {
  if (play.done || !play.steps.length) return;
  play.steps = play.steps.slice(0, -1);
  save();
  renderLadder();
}

function ladderHint() {
  if (host?.silence) return;
  if (play.done) return;
  const graph = ladder.makeGraph(dict.byLen.get(puzzle.length));
  const path = ladder.shortest(graph, ladderLast(), puzzle.end);
  if (!path || path.length < 2) {
    toast('No way through from here. Go back a step.');
    return;
  }
  play.hints++;
  typed = path[1];
  save();
  renderLadder();
  const after = path.length - 2;
  toast(after ? `Try ${path[1].toUpperCase()}: it’s on a shortest way, with ${after} more step${after > 1 ? 's' : ''} after it.` : `${path[1].toUpperCase()} finishes it!`, { duration: 4000 });
}

function renderLadder() {
  const rung = (w, cls, prevW) =>
    el('div', { class: `rung ${cls}` }, ...Array.from({ length: puzzle.length }, (_, i) => el('span', { class: prevW && w[i] && w[i] !== prevW[i] ? 'changed' : '' }, (w[i] || '').toUpperCase())));
  const rows = [rung(puzzle.start, 'start')];
  let prevW = puzzle.start;
  for (const w of play.steps) {
    rows.push(rung(w, w === puzzle.end ? 'end reached' : 'step', prevW));
    prevW = w;
  }
  if (!play.done) {
    rows.push(rung(typed, 'typing', null));
    rows.push(rung(puzzle.end, 'end'));
  }
  $('ladder').replaceChildren(...rows);
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Steps'), el('b', {}, play.steps.length)), el('div', { class: 'chip' }, el('small', {}, 'Par'), el('b', {}, puzzle.par)));
}

function finishLadder() {
  play.done = true;
  save();
  const n = play.steps.length;
  if (host) {
    sfx.win();
    if (!play.hints && n <= puzzle.par) ach.unlock('ladder-par');
    host.finish({ won: true, steps: n, par: puzzle.par, hints: play.hints });
    return;
  }
  markDaily({ n, par: puzzle.par, hints: play.hints });
  if (!play.hints && n <= puzzle.par) ach.unlock('ladder-par');
  sfx.win();
  const r0 = rating(n, puzzle.par);
  const r = play.hints ? { ...r0, label: 'Climbed with help', emoji: '💡', icon: 'bulb', tier: Math.min(r0.tier, 1) } : r0;
  const text = `Words · ${titleOf(spec)} ${r.emoji}\n${puzzle.start.toUpperCase()} → ${puzzle.end.toUpperCase()} in ${n} steps · par ${puzzle.par} (${overText(n - puzzle.par)})\n${squares(n, puzzle.par)}`;
  results({ title: r.label, medalIcon: r.icon, lines: [`${n} steps · par ${puzzle.par}`, [puzzle.start, ...play.steps].join(' → ').toUpperCase()], text });
}

// ---------- Word Grid ----------

let trace = [];

function startGrid() {
  trace = [];
  const board = el('div', { class: 'wg-board', id: 'wg-board', role: 'grid', 'aria-label': 'Letters' });
  puzzle.tiles.forEach((t, i) => board.append(el('button', { class: 'wg-tile', dataset: { i } }, wgrid.tileText(t).replace(/^./, (c) => c.toUpperCase()))));
  // Drag across letters, or tap them one by one.
  let dragging = false;
  let moved = false;
  const tileAt = (e) => {
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.wg-tile');
    if (!t) return -1;
    // Only count the middle of a tile, so diagonals are easy to draw.
    const b = t.getBoundingClientRect();
    const dx = Math.abs(e.clientX - (b.left + b.width / 2)) / b.width;
    const dy = Math.abs(e.clientY - (b.top + b.height / 2)) / b.height;
    return dx < 0.36 && dy < 0.36 ? Number(t.dataset.i) : -1;
  };
  board.addEventListener('pointerdown', (e) => {
    if (play.revealed) return;
    const i = tileAt(e);
    if (i < 0) return;
    dragging = true;
    moved = false;
    board.setPointerCapture?.(e.pointerId);
    if (trace.length && trace[trace.length - 1] === i) return;
    addTile(i);
  });
  board.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const i = tileAt(e);
    if (i < 0 || i === trace[trace.length - 1]) return;
    moved = true;
    if (trace.length > 1 && trace[trace.length - 2] === i) {
      trace = trace.slice(0, -1);
      renderGrid();
    } else addTile(i);
  });
  board.addEventListener('pointerup', () => {
    if (dragging && moved) gridSubmit();
    dragging = false;
  });
  $('stage').replaceChildren(
    el(
      'div',
      { class: 'wg' },
      el('div', { class: 'wh-progress' }, el('div', { class: 'bar' }, el('i', {})), el('small', { class: 'bar-label' })),
      el('div', { class: 'wh-entry', id: 'entry' }),
      board,
      el('div', { class: 'wh-actions' }, el('button', { class: 'btn', onclick: () => ((trace = []), renderGrid()) }, 'Clear'), el('button', { class: 'btn btn-primary', onclick: gridSubmit }, 'Enter')),
      el('div', { class: 'wh-found', id: 'found' }),
    ),
  );
  $('toolbar').replaceChildren(
    tool('reveal-btn', 'flag', 'Answers', gridReveal),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'grid', n: nextNumber('grid') })),
    tool('help-btn', 'help', 'Rules', openHelp),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  renderGrid();
}

function addTile(i) {
  if (trace.includes(i)) return;
  if (trace.length && !wgrid.neighbours(trace[trace.length - 1]).includes(i)) {
    trace = [i];
  } else trace = [...trace, i];
  sfx.key();
  renderGrid();
}

function gridSubmit() {
  if (play.revealed || !trace.length) return;
  const word = wgrid.wordOf(puzzle.tiles, trace);
  trace = [];
  if (word.length < 3) toast('Words need at least three letters.');
  else if (play.found.includes(word)) toast('Already found.');
  else if (!dict.words.has(word)) {
    sfx.bad();
    toast(`${word.toUpperCase()} isn’t in the word list.`);
  } else {
    play.found = [...play.found, word];
    sfx.good(word.length + 1);
    if (word.length >= 7) ach.unlock('grid-long');
    toast(`${word} +${wgrid.points(word)}`, { duration: 1200 });
    save();
    if (host) {
      const pts = play.found.reduce((n, w) => n + wgrid.points(w), 0);
      const need = gridNeed();
      host.progress(pts / need);
      if (pts >= need && !play.done) {
        play.done = true;
        sfx.win();
        host.finish({ won: true });
      }
    }
  }
  renderGrid();
}
const gridNeed = () => gridTarget(host.spec, puzzle.common.reduce((n, w) => n + wgrid.points(w), 0));

async function gridReveal() {
  if (play.revealed) return;
  const ok = await openDialog({ title: 'Show the answers?', body: 'This ends the puzzle. Common words you missed are shown in grey.', actions: [{ label: 'Keep going', value: null }, { label: 'Show answers', value: 'yes', primary: true }] });
  if (ok !== 'yes') return;
  play.revealed = true;
  play.done = true;
  save();
  renderGrid();
  const pts = play.found.reduce((s, w) => s + wgrid.points(w), 0);
  const commonFound = play.found.filter((w) => puzzle.common.includes(w)).length;
  markDaily({ n: commonFound, total: puzzle.common.length, pts });
  const text = `Words · ${titleOf(spec)} 🔠\n${play.found.length} words · ${pts} points (${commonFound} of ${puzzle.common.length} common)`;
  results({ title: `${pts} points`, medalIcon: commonFound >= puzzle.common.length * 0.6 ? 'star' : 'check', lines: [`${play.found.length} words found`, `${commonFound} of ${puzzle.common.length} common words`], text });
}

function renderGrid() {
  for (const t of document.querySelectorAll('.wg-tile')) {
    const i = Number(t.dataset.i);
    t.classList.toggle('on', trace.includes(i));
    t.classList.toggle('head', trace[trace.length - 1] === i);
  }
  const e = $('entry');
  if (e) e.textContent = wgrid.wordOf(puzzle.tiles, trace).toUpperCase() || ' ';
  const n = play.found.filter((w) => puzzle.common.includes(w)).length;
  const bar = document.querySelector('.wh-progress i');
  if (bar) bar.style.width = `${(100 * n) / puzzle.common.length}%`;
  const label = document.querySelector('.bar-label');
  if (label) label.textContent = host?.spec.kind === 'grid' ? `${play.found.reduce((p, w) => p + wgrid.points(w), 0)} of ${gridNeed()} points needed` : `${n} of ${puzzle.common.length} common words · ${play.found.length} found in all`;
  const found = $('found');
  if (found) {
    const show = play.revealed ? [...new Set([...puzzle.common, ...play.found])].sort() : [...play.found].sort();
    found.replaceChildren(...show.map((w) => el('span', { class: `word ${play.found.includes(w) ? '' : 'missed'} ${puzzle.common.includes(w) ? '' : 'bonus'}` }, w)));
  }
  const pts = play.found.reduce((s, w) => s + wgrid.points(w), 0);
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Words'), el('b', {}, play.found.length)), el('div', { class: 'chip' }, el('small', {}, 'Points'), el('b', {}, pts)));
}

// ---------- Cryptogram ----------

let cgSel = null; // the cipher letter selected
let cgWrong = [];

function startCrypto() {
  cgSel = null;
  cgWrong = [];
  const words = puzzle.text.split(' ');
  const quote = el('div', { class: 'cg-quote', role: 'grid', 'aria-label': 'Coded quote' });
  for (const w of words) {
    const word = el('span', { class: 'cg-word' });
    for (const ch of w) {
      const l = ch.toLowerCase();
      if (l >= 'a' && l <= 'z') {
        const c = puzzle.code[l];
        word.append(el('button', { class: 'cg-cell', dataset: { c }, onclick: () => cgSelect(c) }, el('b', {}), el('small', {}, c.toUpperCase())));
      } else word.append(el('span', { class: 'cg-punct' }, ch));
    }
    quote.append(word);
  }
  const kb = el('div', { class: 'kb' });
  for (const row of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']) {
    const r = el('div', { class: 'kb-row' });
    for (const ch of row) r.append(el('button', { class: 'kb-key', dataset: { l: ch }, onclick: () => cgType(ch) }, ch.toUpperCase()));
    kb.append(r);
  }
  kb.lastChild.append(el('button', { class: 'kb-key wide', onclick: () => cgType(''), 'aria-label': 'Clear' }, '⌫'));
  $('stage').replaceChildren(el('div', { class: 'cg' }, quote, el('p', { class: 'cg-author', id: 'cg-author' }), kb));
  $('toolbar').replaceChildren(
    tool('check-btn', 'check', 'Check', cgCheck),
    tool('hint-btn', 'bulb', 'Reveal', cgReveal),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'crypto', n: nextNumber('crypto') })),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  const first = puzzle.letters.find((l) => !puzzle.given.includes(l) && !play.guesses[puzzle.code[l]]);
  if (first && !play.done) cgSel = puzzle.code[first];
  clearInterval(clock);
  let last = Date.now();
  clock = setInterval(() => {
    const now = Date.now();
    if (spec?.mode === 'crypto' && !play.done && document.visibilityState === 'visible') play.time += (now - last) / 1000;
    last = now;
  }, 1000);
  renderCrypto();
}

const cgGivenCipher = (c) => puzzle.given.some((l) => puzzle.code[l] === c);
const cgPlainOf = (c) => Object.keys(puzzle.code).find((l) => puzzle.code[l] === c);

function cgSelect(c) {
  if (play.done || cgGivenCipher(c)) return;
  cgSel = c;
  renderCrypto();
}

function cgType(letter) {
  if (play.done || !cgSel) return;
  const guesses = { ...play.guesses };
  if (letter) {
    if (puzzle.given.includes(letter)) {
      sfx.bad();
      return toast(`${letter.toUpperCase()} is already given`);
    }
    for (const [c, l] of Object.entries(guesses)) if (l === letter) delete guesses[c];
    guesses[cgSel] = letter;
  } else delete guesses[cgSel];
  play.guesses = guesses;
  cgWrong = cgWrong.filter((c) => c !== cgSel);
  sfx.key();
  // On to the next cipher letter still blank, in reading order.
  if (letter) {
    const order = [...new Set([...puzzle.text.toLowerCase()].filter((ch) => ch >= 'a' && ch <= 'z').map((l) => puzzle.code[l]))];
    const at = order.indexOf(cgSel);
    const next = [...order.slice(at + 1), ...order.slice(0, at)].find((c) => !cgGivenCipher(c) && !guesses[c]);
    if (next) cgSel = next;
  }
  save();
  renderCrypto();
  if (host) {
    const need = puzzle.letters.filter((l) => !puzzle.given.includes(l));
    host.progress(Math.min(0.9, need.filter((l) => guesses[puzzle.code[l]] === l).length / (need.length || 1)));
  }
  if (crypto.isSolved(puzzle, play.guesses)) finishCrypto();
}

function cgCheck() {
  if (play.done) return;
  cgWrong = crypto.mistakes(puzzle, play.guesses);
  play.checks++;
  save();
  renderCrypto();
  toast(cgWrong.length ? `${cgWrong.length} letter${cgWrong.length > 1 ? 's are' : ' is'} wrong` : 'Everything so far is right');
}

function cgReveal() {
  if (play.done || host?.silence) return;
  const target = cgSel && play.guesses[cgSel] !== cgPlainOf(cgSel) ? cgSel : puzzle.letters.map((l) => puzzle.code[l]).find((c) => !cgGivenCipher(c) && play.guesses[c] !== cgPlainOf(c));
  if (!target) return;
  play.guesses = { ...play.guesses };
  for (const [c, l] of Object.entries(play.guesses)) if (l === cgPlainOf(target)) delete play.guesses[c];
  play.guesses[target] = cgPlainOf(target);
  play.hints++;
  cgSel = target;
  save();
  renderCrypto();
  if (crypto.isSolved(puzzle, play.guesses)) finishCrypto();
}

function renderCrypto() {
  for (const cell of document.querySelectorAll('.cg-cell')) {
    const c = cell.dataset.c;
    const given = cgGivenCipher(c);
    const l = given ? cgPlainOf(c) : play.guesses[c] || '';
    cell.querySelector('b').textContent = l.toUpperCase();
    cell.classList.toggle('given', given);
    cell.classList.toggle('sel', c === cgSel && !play.done);
    cell.classList.toggle('wrong', cgWrong.includes(c));
  }
  const used = new Set([...Object.values(play.guesses), ...puzzle.given]);
  for (const k of document.querySelectorAll('.cg .kb-key[data-l]')) k.classList.toggle('used', used.has(k.dataset.l));
  const a = $('cg-author');
  if (a) a.textContent = play.done ? `— ${puzzle.author}` : '';
  const left = puzzle.letters.filter((l) => !puzzle.given.includes(l) && play.guesses[puzzle.code[l]] !== l).length;
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Letters'), el('b', {}, puzzle.letters.length - left)), el('div', { class: 'chip' }, el('small', {}, 'Of'), el('b', {}, puzzle.letters.length)));
}

function finishCrypto() {
  play.done = true;
  cgSel = null;
  save();
  clearInterval(clock);
  renderCrypto();
  document.querySelector('.cg-quote')?.classList.add('solved');
  if (host) {
    sfx.win();
    host.finish({ won: true, hints: play.hints });
    return;
  }
  ach.unlock('crypto');
  if (!play.hints && !play.checks) ach.unlock('crypto-clean');
  markDaily({ time: Math.round(play.time), hints: play.hints });
  sfx.win();
  const clean = !play.hints && !play.checks;
  const text = `Words · ${titleOf(spec)} ${clean ? '💎' : '✅'}\nDecoded in ${formatTime(play.time)}${play.hints ? ` · 💡${play.hints}` : ''}`;
  setTimeout(() => results({ title: 'Decoded!', medalIcon: clean ? 'diamond' : 'check', lines: [`“${puzzle.text}”`, `— ${puzzle.author}`, `Time: ${formatTime(play.time)}`], text }), 900);
}

// ---------- Anagrams ----------

const ANAGRAM_BLANK = () => ({ cur: 0, solved: [], skipped: [], hints: 0, shown: 0, time: 0, done: false });
let picked = []; // indexes into the current scrambled letters

function startAnagram() {
  picked = [];
  $('stage').replaceChildren(
    el(
      'div',
      { class: 'wh an' },
      el('div', { class: 'wh-progress' }, el('div', { class: 'bar' }, el('i', {})), el('small', { class: 'bar-label' })),
      el('div', { class: 'wh-entry', id: 'entry', 'aria-live': 'polite' }),
      el('div', { class: 'an-tiles', id: 'an-tiles', role: 'group', 'aria-label': 'Letters' }),
      el('div', { class: 'wh-actions' }, el('button', { class: 'btn', onclick: anBack }, 'Delete'), el('button', { class: 'btn', onclick: anShuffle }, withIcon('shuffle', 'Shuffle')), el('button', { class: 'btn btn-primary', onclick: anSubmit }, 'Enter')),
      el('div', { class: 'wh-found', id: 'found' }),
    ),
  );
  $('toolbar').replaceChildren(
    tool('hint-btn', 'bulb', 'Hint', anHint),
    tool('skip-btn', 'flag', 'Skip', anSkip),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'anagram', n: nextNumber('anagram') })),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  if (host) document.getElementById('skip-btn')?.setAttribute('hidden', '');
  clearInterval(clock);
  let last = Date.now();
  clock = setInterval(() => {
    const now = Date.now();
    if (spec?.mode === 'anagram' && !play.done && document.visibilityState === 'visible') play.time += (now - last) / 1000;
    last = now;
    if (spec?.mode === 'anagram') renderAnagramScore();
  }, 1000);
  renderAnagram();
}

const anItem = () => puzzle.words[play.cur];
// The letters on offer: the scramble, less any the hint has placed.
const anLetters = () => anItem().letters.split('');

function anTap(i) {
  if (play.done || picked.includes(i)) return;
  picked = [...picked, i];
  sfx.key();
  renderAnagram();
  if (play.shown + picked.length === anItem().word.length) anSubmit();
}
function anBack() {
  picked = picked.slice(0, -1);
  renderAnagram();
}
function anShuffle() {
  const item = anItem();
  const letters = item.letters.split('');
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  puzzle.words[play.cur] = { ...item, letters: letters.join('') };
  picked = [];
  renderAnagram();
}
// The hint fixes the next letter of the word (the first answer).
function anHint() {
  if (play.done || host?.silence) return;
  const item = anItem();
  if (play.shown >= item.word.length - 1) return;
  play.shown++;
  play.hints++;
  picked = [];
  save();
  renderAnagram();
}
function anGuess() {
  const item = anItem();
  const letters = anLetters();
  // Letters the hint fixed are taken out of the tiles from the left.
  const rest = letters.slice();
  for (const ch of item.word.slice(0, play.shown)) rest.splice(rest.indexOf(ch), 1);
  return { rest, guess: item.word.slice(0, play.shown) + picked.map((i) => rest[i]).join('') };
}
function anSubmit() {
  const item = anItem();
  const { guess } = anGuess();
  if (guess.length < item.word.length) return;
  picked = [];
  if (anagram.solves(item, guess)) {
    sfx.good(guess.length);
    navigator.vibrate?.(12);
    play.solved = [...play.solved, play.cur];
    anNext();
  } else {
    sfx.bad();
    toast(dict.words.has(guess) ? `${guess.toUpperCase()} is a word, but not with these letters.` : `${guess.toUpperCase()} isn’t in the word list.`, { duration: 1500 });
    renderAnagram();
  }
}
function anSkip() {
  if (play.done || host) return;
  toast(`It was ${anItem().word.toUpperCase()}.`, { duration: 1800 });
  play.skipped = [...play.skipped, play.cur];
  anNext();
}
function anNext() {
  play.shown = 0;
  if (host) host.progress(Math.min(0.95, play.solved.length / puzzle.words.length));
  if (play.cur + 1 >= puzzle.words.length) return finishAnagram();
  play.cur++;
  save();
  renderAnagram();
}
function finishAnagram() {
  play.done = true;
  save();
  clearInterval(clock);
  renderAnagram();
  if (host) {
    sfx.win();
    host.finish({ won: true, hints: play.hints });
    return;
  }
  const n = play.solved.length;
  const all = puzzle.words.length;
  ach.unlock('anagram');
  if (n === all && !play.hints) ach.unlock('anagram-clean');
  markDaily({ n, total: all, time: Math.round(play.time), hints: play.hints });
  if (n === all) sfx.win();
  const text = `Words · ${titleOf(spec)} ${n === all && !play.hints ? '💎' : n === all ? '✅' : '🔤'}\n${n} of ${all} unscrambled in ${formatTime(play.time)}${play.hints ? ` · 💡${play.hints}` : ''}`;
  setTimeout(() => results({ title: n === all ? 'All unscrambled!' : `${n} of ${all}`, medalIcon: n === all && !play.hints ? 'diamond' : 'check', lines: [`Time: ${formatTime(play.time)}`, play.skipped.length ? `Skipped: ${play.skipped.length}` : 'None skipped', play.hints ? `Letters hinted: ${play.hints}` : 'No hints'], text }), 600);
}

function renderAnagram() {
  const item = anItem();
  const { rest, guess } = anGuess();
  const tiles = $('an-tiles');
  if (tiles) {
    tiles.style.setProperty('--n', rest.length);
    tiles.replaceChildren(...rest.map((ch, i) => el('button', { class: `an-tile${picked.includes(i) ? ' used' : ''}`, onclick: () => anTap(i), disabled: play.done || null }, ch.toUpperCase())));
  }
  const e = $('entry');
  if (e) e.replaceChildren(...[...item.word].map((_, k) => el('span', { class: `an-slot${k < play.shown ? ' fixed' : ''}${guess[k] ? ' on' : ''}` }, (guess[k] || '').toUpperCase())));
  const bar = document.querySelector('.wh-progress i');
  if (bar) bar.style.width = `${(100 * (play.solved.length + play.skipped.length)) / puzzle.words.length}%`;
  const label = document.querySelector('.bar-label');
  if (label) label.textContent = play.done ? `${play.solved.length} of ${puzzle.words.length} unscrambled` : `Word ${play.cur + 1} of ${puzzle.words.length} · ${item.word.length} letters`;
  const found = $('found');
  if (found) found.replaceChildren(...[...play.solved, ...play.skipped].sort((a, b) => a - b).map((k) => el('span', { class: `word ${play.skipped.includes(k) ? 'missed' : ''}` }, puzzle.words[k].word)));
  renderAnagramScore();
}
function renderAnagramScore() {
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Solved'), el('b', {}, `${play.solved.length}/${puzzle.words.length}`)), el('div', { class: 'chip' }, el('small', {}, 'Time'), el('b', {}, formatTime(play.time))));
}

// ---------- Word Search ----------

let anchor = -1; // first square of a tap-tap selection
let sel = [];
const HUES = [8, 40, 140, 200, 265, 320, 90, 180, 290, 20, 230, 60, 160, 340, 110];

function startSearch() {
  anchor = -1;
  sel = [];
  const n = puzzle.size;
  const board = el('div', { class: 'ws-board', style: `--n: ${n}`, role: 'grid', 'aria-label': 'Letters' });
  puzzle.cells.forEach((ch, i) => board.append(el('div', { class: 'ws-cell', dataset: { i } }, ch.toUpperCase())));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ws-lines');
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
  svg.setAttribute('aria-hidden', 'true');
  board.prepend(svg);
  // Drag from the first letter to the last, or tap both ends.
  const cellAt = (e) => {
    const b = board.getBoundingClientRect();
    const c = Math.floor(((e.clientX - b.left) / b.width) * n);
    const r = Math.floor(((e.clientY - b.top) / b.height) * n);
    return { r: Math.max(0, Math.min(n - 1, r)), c: Math.max(0, Math.min(n - 1, c)), inside: c >= 0 && r >= 0 && c < n && r < n };
  };
  // Snap the pointer to the nearest of the eight directions from the start.
  const snap = (start, e) => {
    const b = board.getBoundingClientRect();
    const size = b.width / n;
    const x = (e.clientX - b.left) / size - ((start % n) + 0.5);
    const y = (e.clientY - b.top) / size - (Math.floor(start / n) + 0.5);
    const len = Math.round(Math.max(Math.abs(x), Math.abs(y)));
    if (!len) return [start];
    const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4));
    const dr = Math.round(Math.sin((angle * Math.PI) / 4));
    const dc = Math.round(Math.cos((angle * Math.PI) / 4));
    const out = [start];
    for (let k = 1; k <= len; k++) {
      const r = Math.floor(start / n) + dr * k;
      const c = (start % n) + dc * k;
      if (r < 0 || c < 0 || r >= n || c >= n) break;
      out.push(r * n + c);
    }
    return out;
  };
  let dragFrom = -1;
  let moved = false;
  board.addEventListener('pointerdown', (e) => {
    if (play.done) return;
    const { r, c, inside } = cellAt(e);
    if (!inside) return;
    board.setPointerCapture?.(e.pointerId);
    dragFrom = r * n + c;
    moved = false;
    if (anchor < 0) sel = [dragFrom];
  });
  board.addEventListener('pointermove', (e) => {
    if (dragFrom < 0) return;
    const next = snap(dragFrom, e);
    if (next.length > 1) moved = true;
    if (moved) {
      anchor = -1;
      sel = next;
      renderSearch();
    }
  });
  board.addEventListener('pointerup', () => {
    if (dragFrom < 0) return;
    const from = dragFrom;
    dragFrom = -1;
    if (moved) return searchSubmit(sel);
    // A tap: the first sets the start, the second finishes the line.
    if (anchor < 0 || anchor === from) {
      anchor = anchor === from ? -1 : from;
      sel = anchor < 0 ? [] : [anchor];
      sfx.key();
      return renderSearch();
    }
    const line = wsearch.line(n, anchor, from);
    anchor = -1;
    if (!line) {
      sel = [];
      sfx.bad();
      toast('Words run in straight lines: across, down or diagonally.');
      return renderSearch();
    }
    searchSubmit(line);
  });
  $('stage').replaceChildren(el('div', { class: 'ws' }, board, el('div', { class: 'ws-words', id: 'ws-words' })));
  $('toolbar').replaceChildren(
    tool('hint-btn', 'bulb', 'Hint', searchHint),
    tool('new-btn', 'infinity', 'New', () => open({ mode: 'search', n: nextNumber('search') })),
    tool('help-btn', 'help', 'Rules', openHelp),
    tool('menu-btn', 'levels', 'Menu', openMenu),
  );
  clearInterval(clock);
  let last = Date.now();
  clock = setInterval(() => {
    const now = Date.now();
    if (spec?.mode === 'search' && !play.done && document.visibilityState === 'visible') {
      play.time += (now - last) / 1000;
      if (Math.round(play.time) % 5 === 0) save();
      renderSearchScore();
    }
    last = now;
  }, 1000);
  renderSearch();
}

function searchSubmit(line) {
  sel = [];
  const k = wsearch.match(puzzle, line);
  if (k < 0) {
    if (line.length > 1) sfx.bad();
  } else if (play.found.includes(k)) toast('Already found.');
  else {
    play.found = [...play.found, k];
    sfx.good(Math.min(8, puzzle.words[k].word.length));
    navigator.vibrate?.(12);
    save();
    host?.progress(Math.min(0.9, play.found.length / puzzle.words.length));
    if (play.found.length === puzzle.words.length) finishSearch();
  }
  renderSearch();
}

function searchHint() {
  if (play.done || host?.silence) return;
  const left = puzzle.words.map((_, k) => k).filter((k) => !play.found.includes(k));
  const k = left.sort((a, b) => puzzle.words[b].word.length - puzzle.words[a].word.length)[0];
  if (k == null) return;
  play.hints++;
  save();
  const first = wsearch.squaresOf(puzzle, k)[0];
  const cell = document.querySelector(`.ws-cell[data-i="${first}"]`);
  cell?.classList.remove('hinted');
  void cell?.offsetWidth;
  cell?.classList.add('hinted');
  toast(`${puzzle.words[k].word.toUpperCase()} starts at the flashing letter.`, { duration: 2500 });
  renderSearchScore();
}

function finishSearch() {
  play.done = true;
  save();
  clearInterval(clock);
  if (host) {
    sfx.win();
    host.finish({ won: true, hints: play.hints });
    return;
  }
  markDaily({ time: Math.round(play.time), hints: play.hints });
  const clean = !play.hints;
  ach.unlock('search');
  const text = `Words · ${titleOf(spec)} ${clean ? '💎' : '✅'}\nAll ${puzzle.words.length} words in ${formatTime(play.time)}${play.hints ? ` · 💡${play.hints}` : ''}`;
  setTimeout(() => results({ title: 'All found!', medalIcon: clean ? 'diamond' : 'check', lines: [`Time: ${formatTime(play.time)}`, play.hints ? `Hints: ${play.hints}` : 'No hints'], text }), 700);
}

function renderSearch() {
  const n = puzzle.size;
  const svg = document.querySelector('.ws-lines');
  if (!svg) return;
  const capsule = (squares, hue, cls) => {
    const a = squares[0];
    const b = squares[squares.length - 1];
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', (a % n) + 0.5);
    l.setAttribute('y1', Math.floor(a / n) + 0.5);
    l.setAttribute('x2', (b % n) + 0.5);
    l.setAttribute('y2', Math.floor(b / n) + 0.5);
    l.setAttribute('class', cls);
    if (hue != null) l.style.setProperty('--h', hue);
    return l;
  };
  const lines = play.found.map((k) => capsule(wsearch.squaresOf(puzzle, k), HUES[k % HUES.length], 'found'));
  if (sel.length) lines.push(capsule(sel, null, 'live'));
  svg.replaceChildren(...lines);
  const on = new Set(sel);
  for (const c of document.querySelectorAll('.ws-cell')) c.classList.toggle('on', on.has(Number(c.dataset.i)));
  $('ws-words').replaceChildren(...puzzle.words.map((w, k) => el('span', { class: `word${play.found.includes(k) ? ' got' : ''}`, style: play.found.includes(k) ? `--h: ${HUES[k % HUES.length]}` : '' }, w.word)));
  renderSearchScore();
}

function renderSearchScore() {
  $('score').replaceChildren(el('div', { class: 'chip' }, el('small', {}, 'Found'), el('b', {}, `${play.found.length}/${puzzle.words.length}`)), el('div', { class: 'chip' }, el('small', {}, 'Time'), el('b', {}, formatTime(play.time))));
}

// ---------- Shared ----------

function results({ title, medalIcon, lines, text }) {
  const url = location.origin + location.pathname + buildHash(spec.daily ? { m: spec.mode, d: spec.daily } : { m: spec.mode, n: spec.n });
  openDialog({
    title,
    className: 'results',
    body: el(
      'div',
      {},
      el('div', { class: 'stamp show' }, medal(medalIcon)),
      lines.filter(Boolean).map((l) => el('p', { class: 'result-note' }, l)),
      spec.daily && el('p', { class: 'result-note' }, icon('flame', { size: 18 }), `${dailyStreak(store.get(`daily-${spec.mode}`, {}), today())}-day streak`),
      el(
        'button',
        {
          class: 'btn share-btn',
          onclick: async () => {
            const how = await shareText(text, url);
            if (how === 'copied') toast('Result copied — paste it anywhere');
          },
        },
        icon('share'),
        'Share result',
      ),
    ),
    actions: [
      { label: 'See the puzzle', value: null },
      { label: 'Next puzzle', value: 'next', primary: true },
    ],
  }).then((v) => v === 'next' && open({ mode: spec.mode, n: nextNumber(spec.mode) }));
}

function nextNumber(mode) {
  const n = store.get(`next-${mode}`, 1);
  store.set(`next-${mode}`, n + 1);
  return n;
}

function menuCard(name, title, sub, onClick) {
  return el('button', { class: 'menu-card', onclick: onClick }, el('span', { class: 'menu-icon' }, icon(name, { size: 24 })), el('span', {}, el('b', {}, title), el('small', {}, sub)));
}

function openMenu() {
  const key = today();
  let dialog;
  const go = (s) => () => {
    dialog?.closeWith?.(null);
    open(s);
  };
  const dailySub = (mode) => {
    const r = store.get(`daily-${mode}`, {})[key];
    const s = dailyStreak(store.get(`daily-${mode}`, {}), key);
    const streak = s ? ` · ${s}-day streak` : '';
    if (!r) return `${{ codeword: 'Crack the number code', wheel: 'Nine letters, one in the middle', ladder: 'One letter at a time', grid: 'Trace words through the letters', search: 'Find the hidden words', anagram: 'Unscramble eight words', crypto: 'Decode a famous line' }[mode]}${streak}`;
    if (mode === 'codeword') return `Cracked in ${formatTime(r.time)}${streak}`;
    if (mode === 'search' || mode === 'crypto') return `${mode === 'crypto' ? 'Decoded' : 'All found'} in ${formatTime(r.time)}${streak}`;
    if (mode === 'anagram') return `${r.n} of ${r.total} in ${formatTime(r.time)}${streak}`;
    if (mode === 'ladder') return `${r.n} steps (par ${r.par})${streak}`;
    return `${r.n} of ${r.total} words${streak}`;
  };
  const body = el(
    'div',
    {},
    el(
      'div',
      { class: 'menu-list' },
      menuCard('grid', `Daily Codeword #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('codeword'), go({ mode: 'codeword', daily: key })),
      menuCard('disc', `Daily Word Wheel #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('wheel'), go({ mode: 'wheel', daily: key })),
      menuCard('share', `Daily Word Ladder #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('ladder'), go({ mode: 'ladder', daily: key })),
      menuCard('blocks', `Daily Word Grid #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('grid'), go({ mode: 'grid', daily: key })),
      menuCard('tiles', `Daily Word Search #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('search'), go({ mode: 'search', daily: key })),
      menuCard('shuffle', `Daily Anagrams #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('anagram'), go({ mode: 'anagram', daily: key })),
      menuCard('key', `Daily Cryptogram #${dailyNumber(key, LAUNCH_DAY)}`, dailySub('crypto'), go({ mode: 'crypto', daily: key })),
    ),
    el('div', { class: 'size-row' },
      ...['codeword', 'wheel', 'ladder', 'grid', 'search', 'anagram', 'crypto'].map((m) => el('button', { class: 'btn', onclick: go({ mode: m, n: nextNumber(m) }) }, `New ${MODE_NAMES[m].replace('Word ', '').toLowerCase()}`)),
    ),
    el('div', { class: 'menu-row' }, el('button', { class: 'btn', onclick: () => (dialog?.closeWith?.(null), openSettings()) }, withIcon('settings', 'Settings')), el('button', { class: 'btn', onclick: () => (dialog?.closeWith?.(null), openHelp()) }, withIcon('help', 'How to play'))),
  );
  openDialog({ title: 'Words', body });
  dialog = document.querySelector('dialog.dialog:last-of-type');
}

function openSettings() {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      toggle('Jump to the next number', settings.get('autoNext'), (v) => settings.set('autoNext', v), 'Codeword: after you type a letter'),
    ),
  });
}

function openHelp() {
  openDialog({
    title: 'How to play',
    body: el(
      'div',
      { class: 'help' },
      el('p', {}, el('b', {}, 'Codeword.'), ' A crossword with no clues: every letter has been swapped for a number, and the same number is always the same letter. A few letters are given. Tap a square, type the letter you think its number stands for, and it fills in everywhere. Every puzzle has exactly one answer.'),
      el('p', {}, el('b', {}, 'Word Wheel.'), ' Make words of four letters or more. Every word must use the middle letter, and each letter only once. One word uses all nine. Rarer words count as bonus words.'),
      el('p', {}, el('b', {}, 'Word Ladder.'), ' Change one letter at a time to turn the top word into the bottom one. Every step must be a real word. Par is the shortest possible ladder.'),
      el('p', {}, el('b', {}, 'Word Grid.'), ' Drag across neighbouring letters (diagonals count) to spell words of three letters or more, using each square once per word. Longer words score more.'),
      el('p', {}, el('b', {}, 'Cryptogram.'), ' A famous line or proverb with every letter swapped for another (never itself). Tap a letter, type what you think it stands for, and it fills in everywhere. The commonest letters are given.'),
      el('p', {}, el('b', {}, 'Anagrams.'), ' Eight scrambled words, getting longer. Tap the letters in order to spell the word; any real word that uses exactly those letters counts. Hint fixes the next letter; Skip shows the word and moves on.'),
      el('p', {}, el('b', {}, 'Word Search.'), ' Find every word in the list. Words run in straight lines across, down or diagonally, forwards or backwards. Drag from the first letter to the last, or tap both ends.'),
      el('p', { class: 'muted' }, 'Keyboard: type letters, Backspace deletes, Enter submits. Words come from the public-domain ENABLE list.'),
      el('p', { class: 'muted' }, 'Free forever. No ads, no tracking, works offline.'),
    ),
  });
}

// Physical keyboard.
document.addEventListener('keydown', (e) => {
  if (!spec || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if (spec.mode === 'codeword') {
    if (/^[a-z]$/.test(k)) type(k);
    else if (k === 'backspace' || k === 'delete') type('');
    else if (k === 'arrowright' || k === 'arrowleft') {
      const nums = Object.values(puzzle.code).filter((n) => !givenNumber(n)).sort((a, b) => a - b);
      const i = Math.max(0, nums.indexOf(selected));
      select(nums[(i + (k === 'arrowright' ? 1 : -1) + nums.length) % nums.length]);
    } else return;
  } else if (spec.mode === 'ladder') {
    if (/^[a-z]$/.test(k)) ladderKey(k);
    else if (k === 'backspace') ladderKey('Backspace');
    else if (k === 'enter') ladderKey('Enter');
    else return;
  } else if (spec.mode === 'search') {
    if (k === 'escape') {
      anchor = -1;
      sel = [];
      renderSearch();
    } else return;
  } else if (spec.mode === 'grid') {
    if (k === 'enter') gridSubmit();
    else if (k === 'escape' || k === 'backspace') {
      trace = k === 'backspace' ? trace.slice(0, -1) : [];
      renderGrid();
    } else return;
  } else {
    const letters = [...puzzle.letters, puzzle.centre];
    if (/^[a-z]$/.test(k)) {
      const i = letters.findIndex((l, j) => l === k && !entry.includes(j));
      if (i >= 0) addLetter(i);
      else sfx.bad();
    } else if (k === 'backspace') backspace();
    else if (k === 'enter') submit();
    else if (k === ' ') shuffleWheel();
    else return;
  }
  e.preventDefault();
});

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

// ---------- Start ----------

function fromLink() {
  const h = parseHash(location.hash);
  if (!MODE_NAMES[h.m]) return null;
  history.replaceState(null, '', location.pathname + location.search);
  if (h.d && /^\d{4}-\d{2}-\d{2}$/.test(h.d)) return { mode: h.m, daily: h.d > today() ? today() : h.d };
  if (Number(h.n) >= 1) return { mode: h.m, n: Math.floor(Number(h.n)) };
  return { mode: h.m, daily: today() };
}

// A fight from the spec's seed: a ladder, a wheel, a codeword, a letter grid
// or a word search. Nothing is saved.
const FIGHT_MODES = { ladder: 'ladder', wheel: 'wheel', code: 'codeword', grid: 'grid', search: 'search', anagram: 'anagram', crypto: 'crypto' };
function openChallenge(c) {
  const mode = FIGHT_MODES[c.kind];
  spec = { mode, lg: true };
  puzzle = {
    ladder: () => ladder.generate(dict, c.seed, { length: c.length, min: c.min, max: c.max }),
    wheel: () => wheel.generate(dict, c.seed),
    codeword: () => {
      try {
        return codeword.generate(dict, c.seed, { size: c.size });
      } catch {
        return codeword.generate(dict, c.seed); // the full size always works
      }
    },
    grid: () => wgrid.generate(dict, c.seed, prefixes()),
    search: () => wsearch.generate(dict, c.seed, { size: c.size }),
    anagram: () => anagram.generate(dict, c.seed, { lengths: c.lengths }),
    crypto: () => crypto.generate(c.seed, { given: c.given, maxLength: c.maxLength }),
  }[mode]();
  play = {
    ladder: { steps: [], hints: 0, done: false },
    wheel: { found: [], revealed: false, done: false },
    codeword: { guesses: {}, hints: 0, checks: 0, time: 0, done: false },
    grid: { found: [], revealed: false, done: false },
    search: { found: [], hints: 0, time: 0, done: false },
    anagram: ANAGRAM_BLANK(),
    crypto: { guesses: {}, hints: 0, checks: 0, time: 0, done: false },
  }[mode];
  ({ codeword: startCodeword, wheel: startWheel, ladder: startLadder, grid: startGrid, search: startSearch, anagram: startAnagram, crypto: startCrypto })[mode]();
  host.lock('mode-btn');
  $('title').textContent = MODE_NAMES[mode];
  $('subtitle').textContent = {
    ladder: () => `${puzzle.start.toUpperCase()} to ${puzzle.end.toUpperCase()} · par ${puzzle.par}`,
    wheel: () => `Find ${wheelTarget(c, puzzle.common.length)} words`,
    codeword: () => 'Crack every letter',
    grid: () => `Score ${gridNeed()} points`,
    search: () => `Find all ${puzzle.words.length} words`,
    anagram: () => `Unscramble all ${puzzle.words.length}`,
    crypto: () => 'Decode the line',
  }[mode]();
  host.ready();
}

loadDict()
  .then(() => {
    if (host) return openChallenge(host.spec);
    const last = store.get('last');
    open(fromLink() || (last?.n ? last : { mode: last?.mode || 'codeword', daily: today() }));
    if (!store.get('welcomed')) {
      store.set('welcomed', true);
      openHelp();
    }
  })
  .catch(() => ($('loading').textContent = 'Couldn’t load the word list. Check your connection and reload.'));

addEventListener('hashchange', () => {
  const next = fromLink();
  if (next && dict) open(next);
});

