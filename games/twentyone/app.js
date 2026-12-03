import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { randomSeed } from './core/rng.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import { injectSprite } from './js/art.js';
import { RANK_LABELS, RANK_NAMES, SUIT_NAMES, isRed } from './js/cards.js';
import { newTable, deal, hit, stand, double, split, surrender, total, book, canHit, canDouble, canSplit, canSurrender, suitOf, rankOf, valueOf, trueCount, PLAY_NAMES } from './js/twentyone.js';

// A Long Game fight (core/challenge.js): a hot streak, or play by the book.
const host = challengeHost();

const store = makeStore('twentyone');
const ach = makeAchievements('twentyone', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, coach: true, count: false });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(value);
  if (key === 'coach' || key === 'count') render();
});
injectSprite();

const sfx = {
  card() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.06, freq: 2400, gain: 0.08 });
  },
  chip() {
    const ac = audio();
    if (ac) tone(ac, { freq: 1500, duration: 0.04, gain: 0.03, type: 'triangle' });
  },
  win() {
    const ac = audio();
    if (ac) [659, 784, 988].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.05, when: i * 0.08, type: 'triangle' }));
  },
  lose() {
    const ac = audio();
    if (ac) [330, 262].forEach((f, i) => tone(ac, { freq: f, duration: 0.18, gain: 0.05, when: i * 0.12, type: 'triangle' }));
  },
  slip() {
    const ac = audio();
    if (ac) tone(ac, { freq: 200, duration: 0.12, gain: 0.04, type: 'square' });
  },
  big: () => sounds.win(),
};

// ---------- State ----------

const MIN_BET = 5;
let s = null;
let bet = 0; // the bet being built
let lastBet = store.get('lastBet', 25);
let shown = 1; // dealer cards shown face up (the hole stays down until 2)
let revealing = false;
let settled = true; // results shown for the last round
let coachLine = null; // { ok, text }
let hintOn = false;
let streak = store.get('streak', 0); // book plays in a row
let fight = null; // challenge progress
const seenCards = new Map(); // element keys already drawn (to animate new ones)

function start() {
  if (host) {
    const spec = host.spec;
    s = newTable({ seed: spec.seed, bank: spec.kind === 'streak' ? spec.bank : 10000 });
    fight = { kind: spec.kind, handsLeft: spec.hands, slips: 0, start: s.bank };
    bet = spec.kind === 'book' ? 10 : Math.min(lastBet, 25, s.bank);
  } else {
    s = newTable({ seed: randomSeed(), bank: store.get('bank', 1000) });
    bet = Math.min(lastBet, s.bank);
  }
  render();
}

function saveBank() {
  if (host) return;
  store.set('bank', s.bank);
  store.set('best', Math.max(store.get('best', 1000), s.bank));
  ach.at('bank-2000', s.bank);
  ach.at('bank-10000', s.bank);
}

// ---------- Actions ----------

function placeChip(v) {
  if (s.phase === 'play' || revealing) return;
  if (bet + v > s.bank) return;
  bet += v;
  sfx.chip();
  render();
}

function dealRound() {
  if (s.phase === 'play' || revealing) return;
  if (bet < (host?.spec.kind === 'book' ? 1 : MIN_BET) || bet > s.bank) return;
  lastBet = bet;
  if (!host) store.set('lastBet', bet);
  coachLine = null;
  hintOn = false;
  settled = false;
  shown = 1;
  seenCards.clear();
  deal(s, bet);
  sfx.card();
  if (!host) ach.add('hands-500');
  if (s.hands[0].cards.length === 2 && total(s.hands[0].cards).total === 21 && !host) ach.unlock('natural');
  after();
}

const ACTIONS = { H: hit, S: stand, D: double, P: split, R: surrender };
function act(code) {
  if (s.phase !== 'play' || revealing) return;
  const allowed = { H: canHit, S: canHit, D: canDouble, P: canSplit, R: canSurrender }[code](s);
  if (!allowed) return;
  // The coach compares with the textbook play first.
  const want = book(s);
  const h = s.hands[s.active];
  const up = rankOf(s.dealer[0]) === 1 ? 'an ace' : `a ${valueOf(s.dealer[0])}`;
  const t = total(h.cards);
  const desc = `${t.soft ? 'soft ' : ''}${t.total}${h.cards.length === 2 && valueOf(h.cards[0]) === valueOf(h.cards[1]) ? ` (a pair of ${RANK_NAMES[rankOf(h.cards[0])].toLowerCase()}s)` : ''} against ${up}`;
  const ok = code === want;
  if (ok) {
    streak++;
    coachLine = { ok: true, text: `${PLAY_NAMES[code]} is the book play with ${desc}.` };
  } else {
    streak = 0;
    coachLine = { ok: false, text: `The book says ${PLAY_NAMES[want]} with ${desc}.` };
    if (fight?.kind === 'book') {
      fight.slips++;
      sfx.slip();
    }
  }
  if (!host) {
    store.set('streak', streak);
    ach.at('book-50', streak);
    const st = store.get('stats', {});
    st.plays = (st.plays || 0) + 1;
    if (ok) st.good = (st.good || 0) + 1;
    store.set('stats', st);
  }
  hintOn = false;
  ACTIONS[code](s);
  sfx.card();
  if (s.hands.some((x) => x.cards.length >= 5 && total(x.cards).total <= 21) && !host) ach.unlock('five-card');
  after();
}

// After any change: if the round is over, turn the dealer's cards one by one.
function after() {
  s.events.length = 0;
  if (s.phase === 'done' && !settled) {
    revealing = true;
    render();
    const step = () => {
      shown++;
      sfx.card();
      render();
      if (shown < s.dealer.length) setTimeout(step, 520);
      else setTimeout(settle, 450);
    };
    setTimeout(step, 380);
    return;
  }
  render();
}

function settle() {
  revealing = false;
  settled = true;
  const net = s.hands.reduce((n, h) => n + payout(h) - h.bet, 0);
  if (net > 0) sfx.win();
  else if (net < 0) sfx.lose();
  if (!host) {
    if (s.hands.some((h) => h.doubled && h.result === 'win')) ach.unlock('double-win');
    if (s.hands.length > 1 && s.hands.every((h) => h.result === 'win' || h.result === 'natural')) ach.unlock('split-win');
    const st = store.get('stats', {});
    st.hands = (st.hands || 0) + 1;
    st.won = (st.won || 0) + (net > 0 ? 1 : 0);
    st.lost = (st.lost || 0) + (net < 0 ? 1 : 0);
    store.set('stats', st);
    saveBank();
    if (s.bank < MIN_BET) {
      setTimeout(() => {
        toast('Out of chips. The house lends you 1,000 to play on.', { duration: 2600 });
        s.bank = 1000;
        st.broke = (st.broke || 0) + 1;
        store.set('stats', st);
        saveBank();
        bet = Math.min(lastBet, s.bank);
        render();
      }, 900);
    }
  }
  bet = Math.min(lastBet, s.bank);
  if (fight) judge();
  render();
}

function payout(h) {
  return { natural: h.bet + Math.floor(h.bet * 1.5), win: h.bet * 2, push: h.bet, surrender: h.bet / 2 }[h.result] || 0;
}

function judge() {
  fight.handsLeft--;
  const spec = host.spec;
  if (fight.kind === 'streak') {
    if (s.bank >= spec.target) return done(true);
    if (s.bank < MIN_BET || fight.handsLeft <= 0) return done(false);
    host.progress(Math.max(0, Math.min(0.9, (s.bank - fight.start) / (spec.target - fight.start))));
  } else {
    if (fight.slips > spec.allow) return done(false);
    if (fight.handsLeft <= 0) return done(true);
    host.progress(Math.min(0.9, 1 - fight.handsLeft / spec.hands));
  }
}
function done(won) {
  fight.over = true;
  if (won) sfx.big();
  host.finish({ won, chips: s.bank, slips: fight.slips });
}

// ---------- Drawing ----------

const svgUse = (id, cls) => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
function cardEl(c, up, key) {
  const suit = suitOf(c);
  const rank = rankOf(c);
  const label = RANK_LABELS[rank];
  const fresh = !seenCards.has(key);
  const flip = up && seenCards.get(key) === false;
  seenCards.set(key, up);
  const e = el('div', {
    class: `card${up ? ' up' : ''} ${isRed(suit) ? 'red' : 'black'}${rank > 10 ? ' court' : ''}${fresh ? ' fresh' : ''}${flip ? ' flip' : ''}`,
    'aria-label': up ? `${RANK_NAMES[rank]} of ${SUIT_NAMES[suit]}` : 'Face down',
    role: 'img',
  });
  e.innerHTML = `<div class="card-inner"><div class="card-face"><div class="idx"><span class="r${label === '10' ? ' ten' : ''}">${label}</span>${svgUse(`suit-${suit}`, 's')}</div>${svgUse(rank > 10 ? `court-${rank}` : `suit-${suit}`, 'center')}</div><div class="card-back"></div></div>`;
  return e;
}

const RESULT = { natural: 'Natural!', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust', surrender: 'Gave up' };

function render() {
  const playing = s.phase === 'play';
  const dealing = s.dealer.length > 0;
  // Dealer.
  const dealerUp = playing ? 1 : Math.min(shown, s.dealer.length);
  $('dealer').replaceChildren(...s.dealer.slice(0, Math.max(2, dealerUp)).map((c, i) => cardEl(c, i < dealerUp, `d${i}`)));
  const visible = s.dealer.slice(0, dealerUp);
  const dt = dealing ? total(visible) : null;
  $('dealer-label').textContent = dealing ? `Dealer · ${dt.soft && dt.total < 21 && dealerUp >= 2 ? `soft ${dt.total}` : dt.total}${!playing && settled && dt.total > 21 ? ' · bust' : ''}` : 'Dealer';
  // Hands.
  const hands = s.hands.map((h, k) => {
    const t = total(h.cards);
    const showResult = settled && s.phase === 'done';
    return el(
      'div',
      { class: `hand${playing && k === s.active ? ' active' : ''}` },
      el('div', { class: 'row' }, ...h.cards.map((c, i) => cardEl(c, true, `h${k}-${i}`))),
      el('div', { class: 'tag' }, el('span', { class: 'bet' }, h.bet), el('span', {}, `${t.soft && t.total < 21 ? 'soft ' : ''}${t.total}`), showResult && h.result ? el('span', { class: 'res' }, RESULT[h.result]) : null),
    );
  });
  $('hands').replaceChildren(...hands);
  $('hands').classList.toggle('many', s.hands.length > 2);
  // Message.
  let msg = '';
  if (s.phase === 'done' && settled) {
    const net = s.hands.reduce((n, h) => n + payout(h) - h.bet, 0);
    msg = net > 0 ? `You win ${net}` : net < 0 ? `You lose ${-net}` : 'Push: your bet comes back';
    if (s.hands.length === 1 && s.hands[0].result === 'natural') msg = `Natural! You win ${net}`;
  } else if (playing) msg = s.hands.length > 1 ? `Hand ${s.active + 1} of ${s.hands.length}` : '';
  else if (!dealing) msg = host ? '' : 'Place a bet';
  $('message').textContent = msg;
  // Coach.
  const coachOn = settings.get('coach') || fight?.kind === 'book';
  const c = $('coach');
  c.className = 'coach';
  c.textContent = '';
  if (hintOn && playing) c.textContent = `Hint: ${PLAY_NAMES[book(s)]}.`;
  else if (coachOn && coachLine) {
    c.textContent = coachLine.text;
    c.classList.add(coachLine.ok ? 'ok' : 'slip');
  }
  // Count trainer.
  $('count').hidden = !settings.get('count') || host;
  if (settings.get('count')) $('count').textContent = `Running count ${s.count > 0 ? '+' : ''}${s.count} · true count ${trueCount(s).toFixed(1)}`;
  // Chips.
  $('bank').textContent = s.bank.toLocaleString();
  if (fight?.kind === 'streak') {
    $('third-label').textContent = 'Hands';
    $('third').textContent = fight.handsLeft;
  } else if (fight?.kind === 'book') {
    $('third-label').textContent = 'Slips';
    $('third').textContent = `${fight.slips}/${host.spec.allow}`;
  } else {
    $('third-label').textContent = 'Bet';
    $('third').textContent = playing ? s.hands.reduce((n, h) => n + h.bet, 0) : bet;
  }
  $('sub').textContent = host
    ? fight.kind === 'streak'
      ? `Reach ${host.spec.target} chips`
      : `${fight.handsLeft} hands by the book`
    : `Best ${store.get('best', 1000).toLocaleString()} chips`;
  $('bank').closest('.chip').querySelector('small').textContent = 'Chips';
  controls();
  $('hint-btn').disabled = !playing || revealing || fight?.kind === 'book';
}

function controls() {
  const box = $('controls');
  if (fight?.over) return box.replaceChildren();
  if (s.phase === 'play' && !revealing) {
    const b = (code, label, ok) => el('button', { class: `btn${code === 'S' ? '' : ''}`, disabled: !ok, onclick: () => act(code) }, label);
    box.replaceChildren(
      b('H', 'Hit', canHit(s)),
      b('S', 'Stand', canHit(s)),
      b('D', 'Double', canDouble(s)),
      b('P', 'Split', canSplit(s)),
      b('R', 'Give up', canSurrender(s)),
    );
    return;
  }
  if (revealing) return box.replaceChildren(el('button', { class: 'btn', disabled: true }, 'Dealer plays…'));
  if (fight?.kind === 'book') return box.replaceChildren(el('button', { class: 'btn btn-primary', onclick: dealRound }, 'Deal'));
  const chip = (v) => el('button', { class: `chipbtn c${v}`, disabled: bet + v > s.bank, 'aria-label': `Add ${v}`, onclick: () => placeChip(v) }, v);
  box.replaceChildren(
    chip(5),
    chip(25),
    chip(100),
    ...(host ? [] : [chip(500)]),
    el('button', { class: 'btn', disabled: !bet, onclick: () => ((bet = 0), render()) }, 'Clear'),
    el('button', { class: 'btn btn-primary', disabled: bet < MIN_BET || bet > s.bank, onclick: dealRound }, `Deal ${bet || ''}`.trim()),
  );
}

// ---------- Dialogs ----------

function openStats() {
  const st = store.get('stats', {});
  const pct = st.plays ? Math.round((100 * (st.good || 0)) / st.plays) : 0;
  openDialog({
    title: 'Stats',
    body: el(
      'div',
      { class: 'stats' },
      el('p', {}, `Hands played: ${st.hands || 0}`),
      el('p', {}, `Won ${st.won || 0} · lost ${st.lost || 0} · pushed ${(st.hands || 0) - (st.won || 0) - (st.lost || 0)}`),
      el('p', {}, `Chips now ${s.bank.toLocaleString()} · best ${store.get('best', 1000).toLocaleString()}`),
      el('p', {}, `Textbook plays: ${pct}% of ${st.plays || 0} · ${streak} in a row now`),
      st.broke ? el('p', { class: 'muted' }, `Borrowed from the house ${st.broke} time${st.broke > 1 ? 's' : ''}.`) : null,
    ),
    actions: [{ label: 'Reset chips to 1,000', value: 'reset' }, { label: 'Close', value: null, primary: true }],
  }).then((v) => {
    if (v !== 'reset' || s.phase === 'play' || revealing) return;
    s.bank = 1000;
    store.set('bank', 1000);
    bet = Math.min(lastBet, s.bank);
    render();
  });
}

function openMenu() {
  openDialog({
    title: 'Twenty-One',
    body: el(
      'div',
      {},
      el('p', {}, 'Get closer to 21 than the dealer without going over. Number cards count their number, J Q K count 10, an ace counts 1 or 11. An ace and a ten-card dealt together is a natural and pays 3 to 2.'),
      el('p', {}, 'Hit for another card, stand to stop. Double: double your bet for exactly one more card. Split a pair into two hands. Give up: take back half your bet on your first two cards. The dealer must draw to 16 and stand on 17.'),
      el('p', { class: 'muted' }, 'Play chips only: nothing here is real money. Six decks, reshuffled when three quarters are dealt.'),
      toggle('Coach', settings.get('coach'), (v) => settings.set('coach', v), 'Says after each play what the textbook play was'),
      toggle('Counting trainer', settings.get('count'), (v) => settings.set('count', v), 'Shows the high-low count: 2–6 add one, tens and aces take one away'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}

$('hint-btn').addEventListener('click', () => {
  if (s.phase !== 'play') return;
  hintOn = true;
  streak = 0;
  if (!host) store.set('streak', 0);
  render();
});
$('stats-btn').addEventListener('click', openStats);
$('menu-btn').addEventListener('click', openMenu);
for (const [id, name] of [['hint-btn', 'bulb'], ['stats-btn', 'chart'], ['menu-btn', 'settings']]) $(id).prepend(icon(name, { size: 22 }));

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if (s.phase === 'play') {
    const code = { h: 'H', s: 'S', d: 'D', p: 'P', r: 'R' }[k];
    if (code) act(code);
  } else if (k === 'enter' || k === ' ') {
    e.preventDefault();
    dealRound();
  }
});

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

start();
if (host) {
  host.hide('stats-btn', 'menu-btn', 'hint-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
