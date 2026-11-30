# Quest: the roguelite that plays every game

Status: concept, not started. Working title "Quest" (folder `games/quest/`);
the final name is open (see "Open questions").

## The idea in one paragraph

A run is a journey through a world. Every fight is a short challenge in one
of our games: clear this minefield in 90 seconds, crack the code in five
guesses, mate in two, reach length 25 in the snake pit. How well you play
becomes damage, multiplied by the relics, cards and blessings you have
picked up on the way. Lose a fight and you lose health; lose all of it and
the run ends. Bosses are multi-phase gauntlets across several games, and
they are hard on purpose. Between runs you unlock new games, relics and
worlds. The library keeps growing behind it: every new game ships with a
**cartridge** that lets Quest use it, so each new game makes every run richer.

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
- **Haste**: time limit halved, damage doubled.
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
  spoiler-free share line (`Quest · Daily #41 · Act 3 · 🟩🟩🟨🟥 · heat 4`).
- **Seeded runs by link**: "beat my run" with no server.
- **Unlocks between runs**: new cards (games), relics, worlds, starting
  decks ("The Scholar": Logic-heavy; "The Gambler": Fortune). Unlocks come
  from play, never from grinding a currency.
- **Codex**: every relic, enemy and game card you have met.
- **Skill profile**: an on-device rating per attribute (from your results),
  used to suggest starting decks and to show your growth. It never makes
  the fixed bosses easier.

### Principles still hold

No ads, accounts, servers or dark patterns. No energy, no daily-login
rewards, no streak guilt. Fully offline. Timers are the point of Quest,
but the stand-alone games stay timer-free, and a **Gentle** setting swaps
time limits for move limits so older players can still play every run.

## Architecture: games as a library

### The cartridge contract

Each game that joins Quest adds one pure file, `games/<slug>/js/challenge.js`
(no DOM, tested in Node):

```js
export const cartridge = {
  slug: 'mines',
  name: 'Minesweeper',
  kinds: {
    field: {
      title: 'Minefield',
      attrs: ['logic'],
      mods: ['fog', 'haste', 'silence', 'start-size'],   // traits it supports
      // rank 1..10: difficulty that rises steadily, proven winnable
      make(rank, seed, mods) { return { size, mines, start, limitSec, ... }; },
      // what the player must beat, shown before the fight
      describe(spec) { return 'Clear 16×16 · 40 mines · 4:00'; },
      // turn what happened into a normalised grade
      grade(spec, outcome) { return { won, stars, margin }; },
    },
  },
};
```

The game's own `app.js` then accepts a challenge link
(`../mines/#q=<spec>`): it hides its top bar and saving, applies the spec
and the mods, and reports the outcome when done. A shared helper in
`template/core/challenge.js` (synced into every game) does the plumbing:

```js
import { challengeHost } from './core/challenge.js';
const host = challengeHost();          // null when not inside Quest
if (host) startChallenge(host.spec);   // ...later:
host.finish({ won: true, timeMs, moves, flags });   // posts to Quest
```

Quest opens the challenge in a full-screen frame over its own screen and
listens for the result. Everything stays on one origin, so saving,
themes and offline caching keep working.

Why a frame rather than importing each game's view: every game keeps its
own polished screen and input with no rewrite, and adding a game to Quest
is a small, separate change. Quest imports only the pure `challenge.js`
files (to plan, preview and grade), never a game's UI.

### One exception to "self-contained"

Quest uses its sibling folders (`../mines/`), so it works only in the
arcade's layout, where every game sits next to it (as on GitHub Pages).
That is an explicit exception, like Corridors' online rooms. Quest's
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

- Add "**Quest cartridge**" to "Every game has" in PLAN.md once the
  contract is stable. `tests/cartridges.test.js` checks every cartridge:
  `make` is deterministic per seed, every rank is winnable (runs the
  game's solver or bot where it has one), `grade` handles wins and losses,
  `describe` is short enough for a phone.
- New games are picked partly for what they give Quest. Gaps today:
  **Chess puzzles** (Strategy: mate-in-N and endgame drills; a small move
  generator and mate search, positions from a public-domain puzzle set or
  generated endgames), **memory** (a pairs game), **speed arithmetic**,
  **Go 9×9 life-and-death**, **Cribbage** and **Dominoes** (Fortune).
  Each one is a full stand-alone game first, then a cartridge.
- Relics, enemies and events are data files, so new content is cheap and
  can be added without touching the engine.

## Phases

1. **Prove the fun** (one PR): `core/challenge.js`, cartridges for Mines,
   Nonograms, Sudoku, Code Breaker and Snake; Quest with one act: a map,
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
  trademark. Candidates: Quest, Gamekeeper, The Long Game, Waypoint, Grand Tour.
- Does Quest become the front door (the hub opens to it), or stay one game
  in the list? Phase 1 keeps it in the list.
- Should achievements earned inside a Quest fight count for the game too?
  (Proposal: yes for skill achievements, no for daily ones.)
