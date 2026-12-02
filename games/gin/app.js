import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, noiseBurst, tone } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { icon } from './core/icons.js';
import { randomSeed } from './core/rng.js';
import ACHIEVEMENTS from './achievements.js';
import { injectSprite } from './js/art.js';
import { RANK_LABELS, isRed } from './js/cards.js';
import { deal, draw, discard, bestMelds, deadwoodOf, chooseDraw, chooseDiscard, suitOf, rankOf, KNOCK_MAX } from './js/gin.js';

const store = makeStore('gin');
const settings = makeSettings(store, { theme: null, sound: true, level: 'medium', target: 100 });
const ach = makeAchievements('gin', ACHIEVEMENTS);
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(settings.get('sound'));
});
injectSprite();

// In a Long Game fight: a short match against the spec's computer.
const host = challengeHost();
const $ = (id) => document.getElementById(id);

const sfx = {
  card() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 3000, gain: 0.08 });
  },
  knock() {
    const ac = audio();
    if (ac) [0, 0.12].forEach((w) => noiseBurst(ac, { duration: 0.05, freq: 500, gain: 0.2, when: w }));
  },
  round(won) {
    const ac = audio();
    if (ac) (won ? [523.25, 659.25, 783.99] : [392, 311.13]).forEach((f, i) => tone(ac, { freq: f, duration: 0.15, gain: 0.07, when: i * 0.1 }));
  },
  win: () => sounds.win(),
};

const svgUse = (id, cls) => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
function cardEl(c, cls = '', up = true) {
  const suit = suitOf(c);
  const rank = rankOf(c);
  const label = RANK_LABELS[rank];
  const e = el('div', { class: `card${up ? ' up' : ''} ${isRed(suit) ? 'red' : 'black'}${rank > 10 ? ' court' : ''} ${cls}`, dataset: { c } });
  e.innerHTML = `<div class="card-inner"><div class="card-face"><div class="idx"><span class="r${label === '10' ? ' ten' : ''}">${label}</span>${svgUse(`suit-${suit}`, 's')}</div>${svgUse(rank > 10 ? `court-${rank}` : `suit-${suit}`, 'center')}</div><div class="card-back"></div></div>`;
  return e;
}

// ---------- Game ----------

let s = null;
let match = null;
let busy = false;
let knocking = false;
let fresh = null;

function newMatch() {
  match = { seed: host?.spec.seed ?? randomSeed(), target: host?.spec.target ?? settings.get('target'), level: host?.spec.level ?? settings.get('level'), round: 0, scores: [0, 0], dealer: 1 };
  newRound();
}
function newRound() {
  s = deal(match.seed, match.round, match.scores, match.dealer);
  busy = false;
  knocking = false;
  fresh = null;
  step();
}

function step() {
  render();
  if (s.result) return roundOver();
  if (s.turn === 0) return;
  busy = true;
  render();
  setTimeout(() => {
    draw(s, chooseDraw(s, match.level));
    sfx.card();
    render();
    setTimeout(() => {
      const d = chooseDiscard(s, match.level);
      if (!discard(s, d.card, d.knock)) discard(s, d.card, false);
      if (d.knock && s.result) sfx.knock();
      else sfx.card();
      busy = false;
      step();
    }, 550);
  }, 600);
}

function takeFrom(pile) {
  if (busy || s.turn !== 0 || s.phase !== 'draw' || s.result) return;
  fresh = draw(s, pile);
  if (fresh == null) return;
  sfx.card();
  render();
}

function tapCard(c) {
  if (busy || s.turn !== 0 || s.phase !== 'discard' || s.result) return;
  if (c === s.drawnFromDiscard) return toast('You can’t throw back the card you just took.', { duration: 1600 });
  if (knocking && deadwoodOf(s.hands[0].filter((x) => x !== c)) > KNOCK_MAX) return toast(`Knocking needs ${KNOCK_MAX} or less deadwood after the discard.`, { duration: 1800 });
  const ok = discard(s, c, knocking);
  if (!ok) return;
  if (knocking) sfx.knock();
  else sfx.card();
  knocking = false;
  fresh = null;
  step();
}

function roundOver() {
  const r = s.result;
  match.scores = s.scores.slice();
  const done = match.scores.some((v) => v >= match.target);
  const won = match.scores[0] >= match.target;
  if (!r.draw) sfx.round(r.winner === 0);
  if (host && done) {
    if (won) sfx.win();
    host.finish({ won, margin: match.scores[0] - match.scores[1], p: Math.min(0.85, match.scores[0] / match.target) });
    return;
  }
  host?.progress(Math.min(0.9, match.scores[0] / match.target));
  if (!host && !r.draw && r.winner === 0) {
    ach.unlock('first-round');
    if (r.gin) ach.unlock('gin');
    if (r.undercut) ach.unlock('undercut');
    if (done && won) {
      ach.unlock('match');
      if (match.level === 'hard') ach.unlock('beat-hard');
    }
  }
  const who = (p) => (p === 0 ? 'You' : 'The computer');
  const title = r.draw ? 'The stock ran out: no score' : r.gin ? `${who(r.winner)} ${r.winner === 0 ? 'go' : 'goes'} gin!` : r.undercut ? `Undercut! ${who(r.winner)} ${r.winner === 0 ? 'score' : 'scores'}` : `${who(r.knocker)} ${r.knocker === 0 ? 'knock' : 'knocks'} and ${r.winner === 0 ? 'win' : 'wins'}`;
  const show = (p) => {
    const m = bestMelds(s.hands[p]);
    return el('div', { class: 'reveal' }, ...m.melds.map((g) => el('div', { class: 'group' }, ...g.map((c) => cardEl(c)))), m.deadwood.length ? el('div', { class: 'group' }, ...m.deadwood.map((c) => cardEl(c, r.laid?.includes(c) ? 'dim' : ''))) : '');
  };
  const body = el(
    'div',
    {},
    r.draw ? '' : el('p', { class: 'muted' }, `+${r.points} to ${r.winner === 0 ? 'you' : 'the computer'}. Score ${match.scores[0]}–${match.scores[1]} (first to ${match.target}).`),
    el('p', { class: 'muted small' }, 'Your cards'),
    show(0),
    el('p', { class: 'muted small' }, 'The computer’s cards'),
    show(1),
  );
  setTimeout(() => {
    openDialog({ title: done ? (won ? 'You win the match!' : 'The computer wins the match') : title, body, actions: [{ label: done ? 'New match' : 'Next hand', value: 'next', primary: true }] }).then(() => {
      if (done) return newMatch();
      match.round++;
      match.dealer = 1 - match.dealer;
      newRound();
    });
  }, 700);
}

// ---------- Drawing ----------

function render() {
  $('rival').replaceChildren(...s.hands[1].map((c) => cardEl(c, '', false)));
  const top = s.discard[s.discard.length - 1];
  const myDraw = s.turn === 0 && s.phase === 'draw' && !busy && !s.result;
  $('stock').replaceChildren(...(s.stock.length ? [cardEl(0, '', false)] : []), el('span', { class: 'n' }, `${s.stock.length} left`));
  $('discard').replaceChildren(...(top != null ? [cardEl(top)] : []), el('span', { class: 'n' }, 'Discard'));
  $('stock').classList.toggle('can', myDraw);
  $('discard').classList.toggle('can', myDraw && top != null);
  $('stock').disabled = !myDraw;
  $('discard').disabled = !myDraw || top == null;
  // Your hand, sorted into melds first, then deadwood.
  const m = bestMelds(s.hands[0]);
  const order = [...m.melds.map((g) => g.slice().sort((a, b) => rankOf(a) - rankOf(b) || a - b)), m.deadwood.slice().sort((a, b) => suitOf(a) - suitOf(b) || rankOf(a) - rankOf(b))];
  const cards = [];
  order.forEach((g, k) =>
    g.forEach((c, j) => cards.push(cardEl(c, `${k < m.melds.length ? 'melded' : ''}${j === 0 && k > 0 ? ' gap' : ''}${c === fresh ? ' fresh' : ''}`))),
  );
  cards.forEach((e) => e.addEventListener('click', () => tapCard(Number(e.dataset.c))));
  $('hand').replaceChildren(...cards);
  $('hand').classList.toggle('picking', s.turn === 0 && s.phase === 'discard' && !busy);
  const canKnock = s.turn === 0 && s.phase === 'discard' && !busy && s.hands[0].some((c) => c !== s.drawnFromDiscard && deadwoodOf(s.hands[0].filter((x) => x !== c)) <= KNOCK_MAX);
  $('knock-btn').hidden = !canKnock;
  $('knock-btn').textContent = knocking ? 'Pick the card to knock with' : 'Knock';
  $('dead').textContent = `Deadwood ${m.points}`;
  $('me').textContent = s.scores[0];
  $('cpu').textContent = s.scores[1];
  $('status').textContent = s.result ? '' : busy ? 'The computer is playing…' : s.turn === 0 ? (s.phase === 'draw' ? 'Draw from the stock or the discard pile.' : knocking ? 'Tap the card to discard as you knock.' : 'Tap a card to discard it.') : '';
  $('subtitle').textContent = `First to ${match.target} · ${match.level} computer`;
}

$('stock').addEventListener('click', () => takeFrom('stock'));
$('discard').addEventListener('click', () => takeFrom('discard'));
$('knock-btn').addEventListener('click', () => {
  knocking = !knocking;
  render();
});

function openMenu() {
  openDialog({
    title: 'Gin Rummy',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, 'Draw a card (from the stock or the discard pile), then discard one. Build melds: three or four of a rank, or three or more in a row of one suit (aces low). Cards outside melds are deadwood (courts 10, aces 1). With 10 or less deadwood you can knock; with none, it’s gin (+25). Your rival lays off cards on your melds; if they match or beat your count, it’s an undercut (+25 to them).'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Computer'), segmented('level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], settings.get('level'), (v) => settings.set('level', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Match to'), segmented('target', [[50, '50'], [100, '100'], [150, '150']], settings.get('target'), (v) => settings.set('target', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New match', value: 'new', primary: true }],
  }).then((v) => v === 'new' && newMatch());
}

for (const [id, name] of [['new-btn', 'flag'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', newMatch);
$('menu-btn').addEventListener('click', openMenu);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

newMatch();
if (host) {
  host.hide('new-btn', 'menu-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
$('hand').game = { get state() { return s; }, takeFrom, tapCard };
