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
import { newGame, bid, call, choose, validBid, totalDice, countFace, isWild, lowFace } from './js/bluff.js';

const store = makeStore('bluff');
const settings = makeSettings(store, { theme: null, sound: true, level: 'medium', rivals: 2, wild: true });
const ach = makeAchievements('bluff', ACHIEVEMENTS);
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

// In a Long Game fight: the spec picks the rivals, their level and the dice.
const host = challengeHost();

const $ = (id) => document.getElementById(id);
const NAMES = ['You', 'Wren', 'Otto', 'Iris'];
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const qty = (n) => WORDS[n] || String(n);

const sfx = {
  shake() {
    const ac = audio();
    if (ac) for (let k = 0; k < 5; k++) noiseBurst(ac, { duration: 0.04, freq: 1800 + k * 200, gain: 0.08, when: k * 0.06 });
  },
  bid() {
    const ac = audio();
    if (ac) tone(ac, { freq: 520, duration: 0.08, gain: 0.06, type: 'triangle' });
  },
  call() {
    const ac = audio();
    if (ac) [660, 440].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.08, when: i * 0.1, type: 'square' }));
  },
  win: () => sounds.win(),
};

// Pips for a die face (viewBox 0 0 24 24).
const PIPS = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[7, 7], [12, 12], [17, 17]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
// With wilds on, the one is a skull and crossbones.
const SKULL =
  '<g stroke-width="2.2" stroke-linecap="round" style="stroke:var(--pip)"><path d="M5.5 14 18.5 21.5M18.5 14 5.5 21.5"/></g>' +
  '<path fill-rule="evenodd" d="M12 2.5a6.2 6.2 0 0 1 6.2 6.2c0 2-1 3.3-2.1 4v2.9a1 1 0 0 1-1 1H8.9a1 1 0 0 1-1-1v-2.9c-1.1-.7-2.1-2-2.1-4A6.2 6.2 0 0 1 12 2.5zM7.9 9.3a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0zM12.7 9.3a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0zM12 11.6l-1 1.7h2z"/>';
const skulls = () => (s ? isWild(s) : settings.get('wild'));
const die = (f, cls = '') => {
  const skull = f === 1 && skulls();
  const art = skull ? SKULL : PIPS[f].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3"/>`).join('');
  return el('span', { class: `die ${skull ? 'skull ' : ''}${cls}`, html: `<svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg>`, 'aria-label': skull ? 'a skull' : `a ${f}` });
};

// ---------- Game ----------

let s = null;
let level = 'medium';
let pick = { q: 1, f: 2 };
let busy = false; // a computer is thinking or a reveal is showing
let timer = null;

function start() {
  clearTimeout(timer);
  const spec = host?.spec;
  const rivals = spec?.rivals ?? settings.get('rivals');
  level = spec?.level ?? settings.get('level');
  const wild = spec ? spec.wild ?? true : settings.get('wild');
  s = newGame({ names: NAMES.slice(0, rivals + 1), dice: spec?.dice ?? 5, seed: spec?.seed ?? randomSeed(), first: 0, wild });
  busy = false;
  $('reveal').hidden = true;
  sfx.shake();
  $('subtitle').textContent = `Liar’s dice · ${rivals} ${level} rival${rivals > 1 ? 's' : ''}`;
  render();
  step();
}

// Let the computers move until it's your turn.
function step() {
  render();
  if (s.winner >= 0) return finish();
  if (s.turn === 0) {
    setQ = null;
    // Suggest the smallest raise: the same number on the next face up, or one
    // more die. Opening, suggest one of the face you hold most of.
    const low = lowFace(s);
    if (s.bid) pick = s.bid.f < 6 ? { q: s.bid.q, f: s.bid.f + 1 } : { q: s.bid.q + 1, f: low };
    else {
      const held = (f) => s.players[0].dice.filter((d) => d === f || (isWild(s) && d === 1)).length;
      pick = { q: 1, f: faceList().reduce((best, f) => (held(f) > held(best) ? f : best), low) };
    }
    if (!validBid(s, pick)) pick = { q: Math.min(totalDice(s), (s.bid?.q || 0) + 1), f: low };
    render();
    return;
  }
  busy = true;
  render();
  timer = setTimeout(() => {
    const m = choose(s, level);
    if (m.call || !bid(s, m.bid)) return doCall();
    sfx.bid();
    busy = false;
    step();
  }, 900);
}

function playerBid() {
  if (busy || s.turn !== 0 || s.winner >= 0) return;
  if (!bid(s, pick)) return toast('That bid isn’t higher than the last one.');
  sfx.bid();
  step();
}

function playerCall() {
  if (busy || s.turn !== 0 || !s.bid || s.winner >= 0) return;
  doCall();
}

function doCall() {
  busy = true;
  sfx.call();
  const caller = s.turn;
  const r = call(s);
  showReveal(r, caller);
  if (r.loser === 0) navigator.vibrate?.(40);
  if (!host) {
    if (caller === 0 && !r.held) ach.unlock('caught');
    if (r.bid.by === 0 && r.held && caller !== 0) ach.unlock('honest');
    if (r.bid.by === 0 && caller !== 0 && r.held && countFace({ wild: s.wild, players: r.dice.map((d) => ({ dice: d })) }, r.bid.f) === r.bid.q) ach.unlock('exact');
  }
  render();
  timer = setTimeout(() => {
    $('reveal').hidden = true;
    busy = false;
    sfx.shake();
    step();
  }, host ? 2600 : 3200);
}

function showReveal(r, caller) {
  const b = r.bid;
  const rows = r.dice.map((dice, i) =>
    el('div', { class: 'reveal-row' }, el('span', {}, s.players[i].name), ...dice.map((f) => die(f, `small ${f === b.f ? 'match' : f === 1 && b.f !== 1 && isWild(s) ? 'wild' : ''}`))),
  );
  $('reveal').replaceChildren(...rows);
  $('reveal').hidden = false;
  const who = (i) => (i === 0 ? 'You' : s.players[i].name);
  $('status').textContent = `${who(caller)} called. There ${r.there === 1 ? 'was' : 'were'} ${qty(r.there)}. ${who(r.loser)} ${r.loser === 0 ? 'lose' : 'loses'} a die.`;
}

function finish() {
  const won = s.winner === 0;
  const left = s.players[0].count;
  if (host) {
    if (won) sfx.win();
    const startDice = s.players.length * (host.spec.dice ?? 5);
    host.finish({ won, left, p: won ? 1 : Math.min(0.8, 1 - totalDice(s) / startDice) });
    return;
  }
  if (won) {
    sfx.win();
    ach.unlock('first-win');
    if (level === 'hard') ach.unlock('beat-hard');
    if (s.players.length === 4) ach.unlock('full-table');
    if (left === 5) ach.unlock('flawless');
    ach.add('wins-10');
  }
  const rec = store.get('record', {});
  const r = (rec[level] ||= { won: 0, lost: 0 });
  r[won ? 'won' : 'lost']++;
  store.set('record', rec);
  setTimeout(() => {
    openDialog({
      title: won ? 'You win the table!' : `${s.players[s.winner].name} wins`,
      body: el('p', { class: 'muted' }, won ? `You kept ${qty(left)} ${left === 1 ? 'die' : 'dice'}.` : 'Out of dice. Watch how many of a face you hold before you bid.'),
      actions: [{ label: 'Play again', value: 'again', primary: true }],
    }).then(() => start());
  }, 2800);
}

// ---------- Drawing ----------

// The faces you can bid on: two to six with wilds, one to six without.
const faceList = () => Array.from({ length: 7 - lowFace(s) }, (_, k) => lowFace(s) + k);

function render() {
  const rivals = s.players.slice(1).map((p, k) =>
    el('div', { class: `rival${s.turn === k + 1 && s.winner < 0 ? ' turn' : ''}${p.count === 0 ? ' out' : ''}` }, el('b', {}, p.name), el('small', {}, p.count ? `${p.count} ${p.count === 1 ? 'die' : 'dice'}` : 'out'), el('div', { class: 'cup' }, ...Array.from({ length: p.count }, () => el('i')))),
  );
  $('rivals').replaceChildren(...rivals);
  // While the cups are up, the felt shows the bid that was called.
  const b = $('reveal').hidden ? s.bid : s.last?.bid;
  $('bid-now').replaceChildren(
    ...(b ? [`${b.by === 0 ? 'You' : s.players[b.by].name} ${$('reveal').hidden ? (b.by === 0 ? 'bid' : 'bids') : 'bid'} ${qty(b.q)} × `, die(b.f, 'small')] : [s.winner >= 0 ? '' : 'No bid yet']),
  );
  if ($('reveal').hidden) {
    $('status').textContent = s.winner >= 0 ? '' : s.turn === 0 ? (b ? 'Raise the bid, or call it a bluff.' : 'You open the bidding.') : `${s.players[s.turn].name} is thinking…`;
  }
  $('my-dice').replaceChildren(...s.players[0].dice.map((f) => die(f)));
  $('my-count').textContent = s.players[0].count ? `${totalDice(s)} dice on the table${isWild(s) ? ' · skulls are wild' : ''}` : 'You’re out';
  const mine = s.turn === 0 && !busy && s.winner < 0;
  $('controls').hidden = s.players[0].count === 0;
  $('q').textContent = pick.q;
  $('faces').replaceChildren(
    ...faceList().map((f) => {
      // Tapping a face keeps your number if that bid is high enough, or
      // raises it to the fewest dice of that face that beat the last bid.
      const need = s.bid ? s.bid.q + (f > s.bid.f ? 0 : 1) : 1;
      const b2 = { q: Math.max(setQ ?? need, need), f };
      return el('button', { class: pick.f === f ? 'on' : '', disabled: !validBid(s, b2) || !mine || null, onclick: () => ((pick = b2), render()), 'aria-label': f === 1 && isWild(s) ? 'skulls' : `${f}s` }, die(f));
    }),
  );
  $('bid-btn').disabled = !mine || !validBid(s, pick);
  $('bid-btn').textContent = validBid(s, pick) ? `Bid ${qty(pick.q)} × ${pick.f}` : 'Bid';
  $('call-btn').disabled = !mine || !s.bid;
  $('q-down').disabled = !mine || pick.q <= 1;
  $('q-up').disabled = !mine || pick.q >= totalDice(s);
}

// The number you chose with − and +, kept when you tap a face.
let setQ = null;
$('q-down').addEventListener('click', () => {
  pick = { ...pick, q: Math.max(1, pick.q - 1) };
  setQ = pick.q;
  render();
});
$('q-up').addEventListener('click', () => {
  pick = { ...pick, q: Math.min(totalDice(s), pick.q + 1) };
  setQ = pick.q;
  render();
});
$('bid-btn').addEventListener('click', playerBid);
$('call-btn').addEventListener('click', playerCall);

const RULES = 'Everyone has five dice under a cup and sees only their own. Bid how many dice of a face are on the whole table. To raise, bid more dice of any face, or the same number of dice on a higher face. Or call the last bid a bluff. If the bid was there, the caller loses a die; if not, the bidder does. Keep your last die to win.';
const WILD_RULE = 'Wild skulls: the skull counts as any face when the cups are lifted, so nobody bids on skulls; bids are on twos to sixes.';
const WILD_OFF = 'Wild skulls are off: every face is plain, and you can bid on ones.';

function openSettings() {
  const rec = store.get('record', {});
  const wasWild = settings.get('wild');
  const wildNote = el('p', { class: 'muted small' }, wasWild ? WILD_RULE : WILD_OFF);
  openDialog({
    title: 'Bluff',
    body: el(
      'div',
      {},
      el('p', { class: 'muted' }, RULES),
      wildNote,
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Rivals'), segmented('level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], settings.get('level'), (v) => settings.set('level', v))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Table'), segmented('rivals', [[1, 'Two'], [2, 'Three'], [3, 'Four']], settings.get('rivals'), (v) => settings.set('rivals', Number(v)))),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Wild skulls', settings.get('wild'), (v) => {
        settings.set('wild', v);
        wildNote.textContent = `${v ? WILD_RULE : WILD_OFF} Starts a new game.`;
      }),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      el('p', { class: 'muted small' }, ['easy', 'medium', 'hard'].map((l) => `${l[0].toUpperCase() + l.slice(1)} ${rec[l]?.won || 0}–${rec[l]?.lost || 0}`).join(' · ')),
    ),
    actions: [{ label: 'Close', value: null }, { label: 'New game', value: 'new', primary: true }],
  }).then((v) => (v === 'new' || settings.get('wild') !== wasWild) && start());
}

for (const [id, name] of [['new-btn', 'flag'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));
$('new-btn').addEventListener('click', () => start());
$('menu-btn').addEventListener('click', openSettings);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

start();
if (host) {
  host.hide('new-btn', 'menu-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openSettings();
}
