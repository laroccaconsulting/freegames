# The Long Game: the roguelite that plays every game

Look and feel: see [longgame-style.md](longgame-style.md) (a storybook played
on a table; every screen is HUD, scene, and a dock with one prompt).

Status: **phase 1 built** (`games/longgame/`): one world (the Fogbound Vale),
62 games, 44 relics, events, shops, camps, elites, the Cartographer boss,
heat 0–5 and a daily run. What's built is summarised in "Built so far"; the
rest of this document is the long-term design.

## The idea in one paragraph

A run is a journey through a world. Every fight is a short challenge in one
of our games: clear this minefield in 90 seconds, crack the code in five
guesses, mate in two, reach length 25 in the snake pit. How well you play
becomes damage, multiplied by the relics, cards and blessings you have
picked up on the way. Lose a fight and you lose health; lose all of it and
the run ends. Bosses are multi-phase gauntlets across several games, and
they are hard on purpose. Between runs you unlock new games, relics and
worlds. The library keeps growing behind it: every new game ships with a
**cartridge** that lets The Long Game use it, so each new game makes every run richer.

## Why this repo can do it well

- **Difficulty we can prove.** Solvers set par (Pour, Flood, Slide, Code
  Breaker), generators guarantee no-guess or unique boards (Mines, Sudoku,
  Nonograms, Logic), bots play at set levels (Four, Reversi, Checkers,
  Morris, Backgammon, Corridors) and bots prove arcade courses beatable
  (Pulse, Flap). A boss can be brutal and still provably fair.
- **Seeds everywhere.** Every challenge is `(game, kind, rank, seed, mods)`,
  so a whole run is reproducible: a daily run is the same for everyone and
  shareable as a link, with no server.
- **Rules are pure and tested,** so a cartridge can generate and grade
  challenges in Node, and we can simulate thousands of runs to balance.
- **Logic already works this way.** `games/logic/js/modes.js` registers
  modes that each supply rules, generator and view. The cartridge is that
  pattern generalised across games.

## The core loop

```
World map (branching paths, ~15 nodes per act)
  ├─ Fight         one challenge, a normal enemy
  ├─ Elite         harder challenge + an enemy trait; better loot
  ├─ Event         a story scene with a choice, often a skill check
  ├─ Shop          spend coins on relics, cards, healing, removals
  ├─ Camp          rest (heal), train (upgrade a card), or practise
  ├─ Treasure      a relic
  └─ Boss          a 2–4 phase gauntlet across different games
```

Three acts make a world; a run is one world (about 30–45 minutes). Short
runs (one act, ~12 minutes) for a lunch break.

### Your hand: game cards

You don't fight with "a character", you fight with a **deck of game
cards**. A card is a challenge kind at a rank, e.g. *Minefield II*,
*Code Lock I*, *Snake Pit III*. Each fight you draw three and pick one to
play. This is where builds come from:

- You lean on the games you're good at, and the deck shows it.
- Cards **tire** after use (can't be played again this act until a camp),
  so you can't play one game all run.
- Enemies **resist** some attributes and are **weak** to others, so a
  one-note deck stalls against the wrong enemy.
- Upgrading a card raises its multiplier *and* its difficulty: risk you choose.
- Shops sell new cards; events can add a curse card (a hard game you must
  sometimes play).

### Attributes

Every challenge kind carries one or two attributes. Relics, enemies and
blessings key off them.

| Attribute | Feel | Games (examples) |
|---|---|---|
| **Logic** | deduce, no guessing | Sudoku, Mines, Nonograms, Logic modes, Code Breaker |
| **Reflex** | timing and hands | Snake, Bricks, Flap, Drift, Pulse, Rally |
| **Strategy** | outplay an opponent | Chess puzzles, Four, Reversi, Checkers, Morris, Corridors, Boxes, Mancala, Backgammon |
| **Lore** | words and language | Words (Ladder, Wheel, Codeword, Grid, Search) |
| **Craft** | spatial planning, few moves | Pour, Slide, Flood, Pipes, Trio, Gems, Blocks, Contraption |
| **Fortune** | luck you manage | Dice, Solitaire, Peaks, Hearts, Spades, Mahjong |
| **Arcana** | the odd ones | Wand (glyphs), crossovers |

### Scoring: performance × build

Each challenge returns a **grade**, normalised across games:

```
result = { won, stars: 0–3, margin }     // margin: how far past the target
```

Damage is `base(stars, margin) × mult`, where `mult` multiplies up from the
build: card level, attribute bonuses, relics, combos. Winning a fight
outright with 3 stars can overkill (spill damage carries to the next enemy
or becomes coins). Losing deals the enemy's attack to you, softened by
"stars" you did earn, so a close loss hurts less than a wipe.

The fun is in the multiplier chain: small, readable effects that stack
into absurd numbers late in a run, while the *game you play* stays honest.

### Relics (examples, including crossovers)

- **Hourglass**: +20% time on every timed challenge.
- **Sapper's Lens**: Mines opens a bigger start; Fleet's first shot also
  reveals its neighbours. (One relic, two games.)
- **Inkwell**: once per fight, a free Nonogram or Logic hint that still
  counts as clean.
- **Metronome**: each Reflex win in a row adds +0.5 mult, reset on a loss.
- **Glass Cannon**: ×2 damage; puzzle-golf cards lose undo.
- **Polyglot**: +1 mult for every different attribute played this act.
- **Loaded Die**: once per fight, reroll the seed of a Fortune challenge.
- **Cartographer's Pen**: flags you place in Mines become walls in the
  next Snake fight (and score as "safe" tiles in it).
- **Tempo**: finish under half the time limit → the next card starts with
  a bonus.

### Enemy traits (what makes elites and bosses bite)

Traits change the rules of the challenge, which only works because the
cartridge accepts modifiers:

- **Fog**: Mines numbers fade after 3 seconds. Nonogram clues for done lines vanish.
- **Haste**: time limits 30% shorter, damage ×1.25.
- **Iron Will**: needs 3 stars, anything less is a loss.
- **Mirror**: Strategy bots play one level higher.
- **Silence**: no hints, no undo.
- **Cursed Die**: Fortune challenges start from a worse deal.

### Bosses

Hard and fair: every phase is generated with a proof (solver par, no-guess
board, bot-checked course), but the margin is thin and traits stack.
Phases are different games, and state carries between them:

> **The Cartographer** (Act 1, World 1)
> 1. Minefield 16×16 with Fog, 4 minutes. Every flag you place stays on the map.
> 2. Snake Pit on the same grid: your flags are walls, the mines you missed are poison.
> 3. Nonogram 10×10: the picture is the shape of the safe region you cleared.

> **The Chess Ghost**: three mate-in-2s against the clock, then a Four in
> a Row endgame on Hard where a loss heals it.

Carried state is a plain object passed from one phase's result into the
next phase's spec, so crossovers need no special plumbing.

**Same games every time; prepare on the way up.** A boss's games never
change, so you learn them. A player who is weak at one gets ready during
the act instead:

- **See it coming**: the top of the map shows the boss, its three games,
  which keys you hold and how many copies of each game you carry.
- **Boss keys**: one relic per phase (`key:<boss>.<phase>`, defined with the
  boss as `phase.key`) that eases that phase only: the Cartographer's
  Lantern of Clear Sight stops the fog, the Archivist's Card Index gives 8
  numbers, the Great Gear's Coolant Valve allows 3 more moves. Keys turn up
  only in their own act: one in each shop, one choice in each treasure, and
  most elites drop one. They never come up as random relics elsewhere.
- **Drilling**: each extra copy of a phase's game in your deck adds +0.25
  mult in that phase (up to +1), on top of the best copy's level.
- **Practice**: almost half of card offers include one of the boss's games,
  so you can collect and upgrade them.

### Events and skill checks

Story scenes with choices, some of which call for a **check**, the
tabletop idea of a difficulty class: *"The lock has five tumblers. Crack it
(Code Breaker, 5 pegs, ≤ 6 guesses) or force it (lose 10 health)."*
Success gives relics or coins; the check's difficulty is shown up front.
Dice can supply the luck side: roll for the check's target, then play.

### Worlds (story)

Each world has a story told through events and bosses, and a mix of games
that fits it. Seasonal looks (Hallows and the planned seasons) can add a
limited seasonal world.

1. **The Lantern Library**: the books have lost their words. Lore and Logic.
   Boss: the Archivist (Word Ladder → Codeword → Word Search under Fog).
2. **The Clockwork Foundry**: a city that stopped. Craft. Pipes, Pour,
   Slide, Contraption repairs. Boss: the Great Gear.
3. **The Drowned Coast**: a flooded kingdom. Fleet, Flood, Mancala, Pour.
4. **The Hollow Court**: card games and board games of a scheming court.
   Fortune and Strategy. Boss: the Queen of Spades (a Hearts hand where you
   must not take her, then a Spades contract).
5. **The Starfield Arcade**: Reflex. Snake, Bricks, Flap, Drift, Pulse, Rally.
6. **The Observatory**: the finale, everything at once.

### Difficulty and long-term play

- **Heat** (ascension): 20 levels, each adds one permanent trait or a
  tighter limit. Pick your own mix of heat modifiers for more rewards.
- **Daily run**: seeded by date, same map and relics for everyone, a
  spoiler-free share line (`The Long Game · Daily #41 · Act 3 · 🟩🟩🟨🟥 · heat 4`).
- **Seeded runs by link**: "beat my run" with no server.
- **Unlocks between runs**: new cards (games), relics, worlds, starting
  decks ("The Scholar": Logic-heavy; "The Gambler": Fortune). Unlocks come
  from play, never from grinding a currency.
- **Codex**: every relic, enemy and game card you have met.
- **Rising challenge over time** (planned): balance is tuned as we play
  (`docs/longgame-balance.md`); a boss you have beaten comes back harder on
  later runs (a rank up, then a new twist), on top of heat.
- **Skill profile**: an on-device rating per attribute (from your results),
  used to suggest starting decks and to show your growth. It never makes
  the fixed bosses easier.

### Principles still hold

No ads, accounts, servers or dark patterns. No energy, no daily-login
rewards, no streak guilt. Fully offline. Timers are the point of The Long Game,
but the stand-alone games stay timer-free, and a **Gentle** setting swaps
time limits for move limits so older players can still play every run.

## Architecture: games as a library

### The cartridge contract

Each game that joins adds one pure file, `games/<slug>/js/challenge.js`
(no DOM, tested in Node), exporting `cartridge`:

```js
import { gradeByTime } from '../core/challenge.js';

export const cartridge = {
  slug: 'mines',
  name: 'Minesweeper',
  kinds: {
    field: {
      name: 'Minefield',
      attrs: ['logic'],              // logic, reflex, strategy, lore, craft, fortune
      blurb: 'Clear every safe square. One mine ends it.',
      mods: ['fog', 'silence'],      // traits the game itself understands
      // rank 1..10 → a spec the game can play. Same seed, same spec.
      make(rank, seed, mods) { return { game: 'mines', kind: 'field', w, h, mines, seed, limit, ... }; },
      describe: (spec) => '12×12 field · 22 mines',   // short: it goes on a card
      // A relic for this game, made by the run from the cartridge.
      assist: { name: "Sapper's Lens", desc: '…', apply: (spec) => ({ ...spec, reveal: 5 }) },
      // outcome (from the game, plus timeMs and freeHints) → { won, stars 0–3, p 0..1 }
      grade: gradeByTime,
    },
  },
};
```

`spec.limit` (seconds) and `spec.silence` (no hints) mean the same in every
game; the rest of a spec is the game's own business.

The game's `app.js` plays a spec when opened as `../mines/#lg=<spec>`.
`template/core/challenge.js` (synced into every game) does the plumbing:

```js
import { challengeHost } from './core/challenge.js';
const host = challengeHost();           // null when played normally
if (host) {
  host.hide('new-btn', 'menu-btn');     // no menus or new games in a fight
  host.lock('mode-btn');
  startFromSpec(host.spec);
  host.ready();                         // the frame starts the clock now
} else normalStart();
host?.progress(0.4);                    // as it goes: partial credit on a loss
host?.finish({ won, hints, ...extras }); // once
```

In challenge mode, `core/storage.js` keeps writes in memory (a fight never
touches the player's saved game), the hub link, update notices and theme
offers stay quiet, and `:root[data-silence] #hint-btn` is hidden. Guard the
welcome dialog with `!host`. Achievements still count.

The Long Game opens the challenge in a full-screen frame with its own top
strip (timer, give up) and listens for `ready`, `progress` and `done`
messages. A boss phase can pass `carry` in its outcome (Minesweeper sends
its mines and the cleared squares) to build the next phase's spec.

### Adding a game

1. Write `games/<slug>/js/challenge.js` and a test case runs it for free
   (`tests/longgame.test.js` checks every cartridge at every rank).
2. Add challenge mode to the game's `app.js` as above, and give a loss a
   sensible `progress`.
3. Import the cartridge in `games/longgame/js/catalog.js`. New cards, the
   assist relic and reward offers follow automatically.
4. Check it in a browser: `games/<slug>/#lg=<spec>` plays one challenge on
   its own (encode a spec with `encodeSpec` from `core/challenge.js`).

### One exception to "self-contained"

The Long Game uses its sibling folders (`../mines/`), so it works only in the
arcade's layout, where every game sits next to it (as on GitHub Pages).
That is an explicit exception, like Corridors' online rooms. The Long Game's
service worker precaches the sibling games' files, so a run works offline
after one visit. The games themselves stay fully self-contained.

### Run engine (pure)

`games/quest/js/`: `run.js` (map generation, node rules, health, coins),
`deck.js`, `relics.js` (data plus small effect hooks:
`onDamage`, `onSpec`, `onResult`), `enemies.js`, `worlds/<id>.js`
(story, events and bosses as data), `balance.js`. All pure, seeded,
tested. `scripts/quest/simulate.mjs` plays thousands of runs with modelled
players (per-attribute skill) to tune damage, health and prices.

### Keeping the library growing

- Add "**The Long Game cartridge**" to "Every game has" in PLAN.md once the
  contract is stable. `tests/cartridges.test.js` checks every cartridge:
  `make` is deterministic per seed, every rank is winnable (runs the
  game's solver or bot where it has one), `grade` handles wins and losses,
  `describe` is short enough for a phone.
- New games are picked partly for what they give The Long Game. Gaps today:
  **Chess puzzles** (Strategy: mate-in-N and endgame drills; a small move
  generator and mate search, positions from a public-domain puzzle set or
  generated endgames), **memory** (a pairs game), **speed arithmetic**,
  **Go 9×9 life-and-death**, **Cribbage** and **Dominoes** (Fortune).
  Each one is a full stand-alone game first, then a cartridge.
- Relics, enemies and events are data files, so new content is cheap and
  can be added without touching the engine.

## Built so far (phase 1)

- **Games** (62 games, 76 kinds of card; each rank 1–10 is tuned in its cartridge):
  - Logic: Minesweeper (Minefield), Nonograms (Hidden Picture), Sudoku (Fill
    the Grid: a real puzzle with extra givens), Code Breaker (Code Lock:
    stars from the solver's par)
  - Reflex: Snake (Snake Pit: rocks, a target, a speed)
  - Strategy: Four in a Row (Duel of Four: easy to hard, who starts),
    Checkmate (Mating Net: one to three generated mates against the clock)
  - Lore: Words (Word Ladder, stars from the shortest way; Word Wheel, find a
    share of the words)
  - Craft: Flood (Rising Tide: par plus slack moves), Pour (Potion Rack:
    stars from par; an extra tube costs a star)
  - Fortune: Fleet (Hidden Fleet: par plus spare shells), Dice (Gambler's
    Table: a short Yacht game with a score to reach)
  - Added in the second round (all in `games/<slug>/js/challenge.js`):
    Slide (Gridlock, Fifteen Tiles), Pipes (Waterworks), Logic (Logic
    Puzzle: one of the eight, by seed), Gems (Gem Vault), Clusters (Cluster
    Burst), Blocks (Stonemason), Trio (Tile Stack), Bricks (Brick Wall),
    Flap (Flight of Gates), Drift (Rock Field), Reversi (Corner Duel),
    Checkers (Checkers Duel), Peaks (Card Peaks), Mahjong (Tile Garden).
  - Added in the third round: Mancala (Seed Duel), Morris (Mill Duel), Dots
    and Boxes (Box Duel, the board grows with the rank), Corridors (Wall
    Race), Backgammon (Bear-off Race: past each other, a pip lead or deficit
    by rank), Hearts (Bleeding Hearts: one hand under a points target; the
    moon counts as clean), Spades (Trump Hand: one hand against a head
    start), Solitaire (Free Cells: a FreeCell deal, N cards home), Rally
    (Paddle Match), Pulse (Neon Run: a proven generated level, tries until
    the clock runs out), Wand (Spell Trials in the Practice Chamber).
  - Fourth round, to fill Lore and Reflex: Words gains Cipher Grid
    (Codeword), Letter Grid (Word Grid), Hidden Words (Word Search) and
    Anagrams (a new Words mode); three new games with cards from the start:
    Stacker (Tower Drop), Hex (Hex Bridge), Echo (Echo Chamber), Bluff
    (Liar's Table: liar's dice) and Warehouse (Crate Shuffle: box pushing,
    stars from pushes against the solver's par), Pairs (Matching Pairs),
    Skyguard (Night Defence), Words' Cryptogram, Switchboard, Crossing
    (Duckling Run), Merge (Merge Up), Ultimate Noughts (Nine Boards),
    Dominoes (Bone Match), Go (Territory), Gin Rummy (Knock Match), Neon
    (Neon Arena: survive a twin-stick swarm), Marble (Marble Run: a
    seeded course to roll home), Kitchen (Order Up: cook a dish to a score)
    Popper (Bubble Board: clear a bubble-shooter board), Tumble (Line
    Clear: clear a number of lines; Dig Out: clear rows of junk) and Chess
    (Odds Game: beat the computer, which starts a piece short; Endgame:
    mate a lone king with a queen, a rook or two bishops) and Twenty-One
    (Hot Streak: grow 100 chips to a target in a few hands; By the Book:
    make the textbook play hand after hand) Squeak (Crumb Run: clear a
    maze; Turn the Tables: send scared cats home) Little Links (One
    Hole and Three Holes: sink them under a stroke limit) and Hold Fast
    (Hold the Line: a run of waves picked up part way with the gold you
    would have earned; Siege: two waves ending in an ogre) and Flipside (High Score: a
    score before the balls drain; Mission: finish one table mission).
  - Not a cartridge: Contraption (a long build-and-test puzzle; its own
    `js/challenge.js` is for friend links, not The Long Game).
- **Variety**: every starting deck gets two random games on top of its five
  (`DRIFTERS`); if the deck has none of the first boss's games, one of the
  two is a game that boss asks for. Card offers put games you don't carry
  first.
- **Worlds (scenarios)**: five worlds, each with its own enemies, elites,
  events and boss (`js/world.js`, `js/library.js`, `js/foundry.js`,
  `js/frost.js`, `js/arcade.js`, assembled in `js/worlds.js`). The title's
  "Where to" pills pick the first world, or Anywhere (picked by the seed, so
  dailies and shared links agree). `run.worlds` lists a run's worlds; old
  saves without it go Vale, Library, Foundry (keep those three first in
  `WORLDS`). Each world has a `tier` (1–3): its boss is written for that act
  and scales to the act it's met in (HP ×1, 1.25, 1.7; attack ×1, 1.28,
  1.57). In act one a boss loses 7% HP for each of its games the starting
  deck lacks.
- **Journey or short run**: a journey is three acts of 10 floors in three
  different worlds, the chosen one first. Between acts you heal fully, gain
  5 max HP and take one of three rare relics. Ranks start one higher each
  act; enemy HP grows ×1.35 and ×1.8. A short run (and the daily) is one act
  with 12 floors.
- **Boss rush** (`length: 'rush'`): three bosses from three different
  worlds (the "Where to" pick first), back to back. Before each boss: a
  treasure (its key, or a relic) and a camp (`rushMap()`); between bosses
  the usual interlude. A fresh deck meets them, so rush bosses are a rank
  lower (`RUSH_RANK` 3, 4, 5) with 75% HP (`RUSH_HP`), and lose 7% HP for
  each of their games the starting deck lacks. Simulated win rates: about
  27% at skill 5, 61% at skill 6.
  - **The Frost Warden** (Frost Fair, tier 1: Fortune, Craft): Matching
    Pairs → Tower Drop → Card Peaks; win a phase and the next has a third
    more time.
  - **The Last Cabinet** (Midnight Arcade, tier 2: Reflex, Strategy): Brick
    Wall → Paddle Match → Flight of Gates; lose a phase and the next has a
    fifth less time.
  - **The Archivist** (Lantern Library: Lore, Logic): Word Ladder → Fill the
    Grid → Code Lock; time left in one phase is added to the next.
  - **The Great Gear** (Clockwork Foundry: Craft, Strategy): Rising Tide →
    Potion Rack (+1 colour per move over par, up to 2) → Duel of Four (it
    starts if you needed help with the potions).
- **A run**: a boon relic, then a 12-floor map (fights, events, shops,
  camps, elites, a treasure on floor 7, a camp before the boss). Draw three
  cards per round; played cards rest until the hand runs dry.
- **Scoring**: chips (10 + 40 × progress, +20 for a win, +10 a star) ×
  mult (card level: ×1, ×1.5, ×2.2) × weak spots (×1.5), resistances (×0.5),
  traits and relics. Losing a round costs the enemy's attack (less the more
  you got done; half if you won).
- **Traits**: Haste, Iron Will, Silence, Fog (Minefield numbers fade).
- **44 relics** (`js/relics.js`), 26 of them made from cartridges.
- **The Cartographer**: a 16×16-at-most fogged minefield, then a snake pit
  whose rocks are some of that field's mines (at most one per 16 squares;
  pits never leave a dead-end pocket, and apples prefer open squares), then a nonogram of the ground you
  cleared (checked line-solvable). Then again, a rank harder.
- **Between runs** (`js/meta.js`): renown (a point a floor, 15 a boss, 20 a
  win, +20% a heat level) unlocks seven stronger relics in a fixed order;
  locked relics never turn up. Starting decks: the Wanderer, then the Scholar
  (beat the Cartographer), the Tinker (the Archivist), the Duelist (the
  Great Gear) and the Gambler (15 Fortune wins), each with its own relic.
  The **Codex** lists every game card (played, won), relic (unknown,
  locked) and foe met, by world.
- **Heat 0–5**, each unlocked by a win; **daily run** with a share line;
  `#s=<seed>&h=<heat>` links to share a run; **Relaxed timers** setting.
- **Balance**: `node scripts/longgame/simulate.mjs [runs] [heat]` plays runs
  with modelled players. At heat 0 a player who wins rank-5 challenges about
  half the time wins about one run in five; rank 6, half; rank 7, three in four. A journey (`… journey`): rank 7 wins about one in four, rank 8 about half.
- **Striking back**: a loss hits for 1.2× the foe's attack, less 0.3× for
  how far you got. A win hits for half after one star, a quarter after two,
  nothing after three (`STRIKE_ON_WIN`), and stars are worth 15 chips each.
  A perfect Cartographer fight costs no health; one lost phase about 11.
- **Difficulty by game**: `docs/longgame-balance.md` surveys every fight by
  rank (sizes, time limits, measured win rates) and what each rank should
  feel like; `node scripts/longgame/difficulty.mjs` measures the games a
  script can play.

## Phases

1. ✅ **Prove the fun**: `core/challenge.js`, cartridges for Mines,
   Nonograms, Sudoku, Code Breaker and Snake; The Long Game with one act: a map,
   six fights, one elite, one shop, the Cartographer boss, 12 relics,
   health and coins. No story yet. Playtest.
2. **A real run**: three acts, events and checks, 40 relics, enemy
   traits, cartridges for ten more games, the simulator, heat 1–5.
3. **Worlds and story**: the Lantern Library and the Clockwork Foundry,
   unlocks and the Codex, daily run and share links, starting decks.
4. **Chess puzzles** as a new game and cartridge; the Hollow Court world.
5. **Every game has a cartridge**; heat 1–20; seasonal worlds.

## Open questions

- Name. Should say journey, challenge or keeper-of-games without a
  trademark. Candidates: The Long Game, Gamekeeper, The Long Game, Waypoint, Grand Tour.
- Does The Long Game become the front door (the hub opens to it), or stay one game
  in the list? Phase 1 keeps it in the list.
- Should achievements earned inside a The Long Game fight count for the game too?
  (Proposal: yes for skill achievements, no for daily ones.)

## High Score mode

A separate mode on the title screen (`js/highscore.js`, `js/charms.js`,
screens at the end of `app.js`, saved under `hs`), built for combos rather
than steady play:

- **Stages and targets**: 8 stages, then endless. Each has a target score
  (450 × 1.7 per stage; ×2.2 per stage after 8) and **3 plays**. A play is
  one game from your hand of 4. Reach the target and the stage is cleared;
  three plays short and the run ends. Games are played at rank 2 → 5
  (`rankFor`). Long games (duels, card games of many tricks) are left out
  (`SLOW`).
- **Scoring**: chips × mult. Progress (10 + 40 × how far you got), stars, and
  **tags**: Win, Three Stars, Fast (over half the time left), Clean (no
  hints), Streak (won the play before), Near Miss (lost at 70%+). Almanac
  tonics level a tag up for the run.
- **Cards grow**: each three-star win polishes the card (+1 mult on it for
  good); the Grindstone, Lapidary and Whetting Oil add more.
- **Charms** (5 slots, ~33 of them) score left to right: flat (Tally Stick),
  attribute sigils, growers (Snowball, Trophy Case), conditions (Third Time
  Lucky, Loyal Hound, Rainbow Ribbon, Royal Crown), deck shape (One Trick,
  Specialist, Minimalist, Card Collector), economy (Piggy Bank, Golden Goose,
  Savings Bond) and the Mirror (copies the charm to its right). Order
  matters; tap to move or sell.
- **Tonics** (2 slots): one-use boosts (Double Shot, Strong Brew, Slow Sand,
  Extra Ball, Fresh Hand), card work (Carbon Copy, Whetting Oil, Scissors),
  Windfall, and the almanacs.
- **Economy**: 4 coins a stage, +3 for a twist, +2 per spare play, interest
  of 1 per 5 coins held (max 5; 10 with the Savings Bond). The shop offers 2
  charms, 2 tonics, 2 cards (leaning to your attributes), one cut, and
  rerolls (3, then +1).
- **Twists** every third stage: The Hurry, The Hush, The Wall, The Thief,
  The Split, The Snob.
- **Start**: choose one of three tables: two attributes, two games each, two
  copies of every game (8 cards).
- `node scripts/longgame/highscore.mjs` simulates runs with modelled players:
  wins about 19% at skill 5, 49% at skill 6, 74% at skill 7.
- Charm, tonic, tag and twist ids are save keys: append only.
