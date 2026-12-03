# Free Games — Plan

Free, beautiful, offline games for the things people usually play with an ad
after every round. No ads, no tracking, no accounts, no servers. Each game is a
static web app you can install to your home screen, and each one gets its own
cheap domain (or subdomain).

## Principles

1. **No ads, no trackers, no analytics, no accounts.** Nothing leaves the device.
2. **Fully offline after the first visit.** A service worker caches everything.
3. **Installable.** Web app manifest, proper icons, iOS meta tags, safe-area aware.
4. **Mobile-first, polished.** Big touch targets, drag *and* tap-to-move, smooth
   animations, light/dark themes, respects reduced motion.
5. **Zero running cost.** Static files only, deployable to any free static host.
   The one exception is Corridors' *optional* online play (see below): a tiny
   Worker on Cloudflare's free plan. The game never needs it, and it is hidden
   unless a server is configured.
6. **No build step.** Plain HTML/CSS/ES modules. Anyone can read, fork, or host it.
7. **Clean names.** Generic game names only — never a trademark (see below).

## How a game is picked

A good candidate meets all four:

| Test | Why |
|---|---|
| People put up with heavy ads for it today | The free version is a real improvement |
| Works 100% offline, no server | Free to run forever |
| No content to license or keep producing | The rules are the product |
| Evergreen search demand | People find it without marketing |

## How we stand out

"Free with no ads" earns trust but is not a reason to switch: clean clones of
Sudoku and 2048 already exist. Every game should use some of these, built once
in `template/core` so each new game gets them for free:

1. **Social without a server.** The puzzle lives in the link (`#d=2026-09-24&m=22`
   means "beat my 22 on today's puzzle"). Daily puzzles come from a date seed, so
   everyone gets the same one, with a spoiler-free result to share.
2. **Every game can be won, and we say so.** Winnable deals, no-guess boards,
   unique solutions. No luck, no dead ends.
3. **Hints that teach.** Explain why a move works, don't just make it.
4. **Built for older players.** Large print, no timers, no streak guilt, high contrast.
5. **Print it.** Print stylesheets for grid puzzles (teachers, activity coordinators).
6. **Puzzles you make yourself, shared by link.** For example, a teacher's word list becomes a word search link.
7. **No dark patterns.** No energy, no fake rewards, no nagging notifications.

### Puzzle golf

Ad-driven casual games (match-3, tile match, block and sort puzzles) run on
*hidden* randomness so they can sell boosters and revives. We remove it:

- **Nothing hidden.** Visible queues and see-through stacks: the game becomes a real puzzle.
- **A solver sets par**, the fewest moves possible, so every level is winnable
  and scoring is honest. Unlimited undo is fine because par is the challenge.
- **Help is free but marked.** Hints (💡) and extra space (🧪) are one tap away,
  never sold; results that used them can't be "Perfect".
- **Daily seed + share line**, e.g. `Pour · Daily #1 💎 / 22 moves · par 22 (par) / 🟩🟩🟩…`.

Shared pieces live in `template/core/golf.js` (seeds, dates, links, rating,
share text). Games in this family: Pour (sort puzzle), Trio (tile match), Blocks
(block puzzle), Gems (match-3 puzzle) and Slide (sliding blocks and tiles) are built.

Blocks is endless and scores points (higher is better), so its daily target
is a bot's score on the same 90 pieces: `golf.scoreRating` / `scoreSquares`.
The daily seed is re-rolled until the bot places every piece, so every daily
can be finished.

Par has to measure something a player can do better or worse. Pour counts
pours. In tile match every tile is tapped exactly once, so Trio scores the
**tray peak** (most tiles held at once). With the whole stack visible, the
solver can nearly always clear triple by triple, so par is usually 2–3: the
challenge is spotting free triples among many tiles, not deep planning.

**Visual bar:** these games should feel as rewarding as the ad-driven ones:
glow, particles, sound that climbs with combos, and a jackpot moment on a win.
The difference is that the rewards come from solving the puzzle, not from buying anything.
Themes are plug-ins (see `games/sort/js/themes.js`).

## Roadmap

### Next up

The short list for the next sessions. Details are in the waves below.

- **The Long Game** (`docs/longgame.md`): 62 games, 76 kinds of card (every game but Contraption), five worlds to start from (Vale, Library, Foundry, Frost Fair, Midnight Arcade; pick one or go anywhere), three-act journeys, a three-boss rush, High Score (a combo mode: score targets, three plays a stage, charms, tonics, tags, growing cards), renown,
  starting decks, a Codex, a painted title scene (canvas, `js/title-paint.js`),
  a snowy Christmas table, AA contrast on every screen in every look, a
  difficulty survey (`docs/longgame-balance.md`: kinder fog minefields,
  smaller nonograms, fairer Rising Tide, Fleet, sudoku and Tile Garden clocks),
  and boss preparation (keys, drilling, practice offers, the boss shown on the map).
  Next: bosses that come back harder once beaten; keep tuning from playtests.
- ~~**Christmas look**~~ ✅ done: `core/seasons.js` + `core/christmas.js`,
  the default from 24 November to 6 January in every game, the hub and the
  Long Game (see "Seasons"). Still to do: a Christmas palette for Pulse
- **Screen setting for every game (next): Daylight and
  Mono.** One device-wide choice (`freegames:display`), on the hub and in
  every game's Settings, that overrides seasons: Daylight forces a light,
  high-contrast palette with no scenery, shadows or animation (bright sun,
  tablets, e-paper); Mono is Daylight in greyscale, and games that rely on
  colour switch to shapes or patterns (Pour's Mono theme, Flood and Code
  Breaker symbols, Gems and Trio icons). Contraption's Paper look and Pour's
  Mono theme are the models; the Long Game needs a paper table
- **More games for the arcade and the Long Game** (gaps: Lore and Reflex
  first). ✅ Built: Anagrams and Cryptogram (Words), Stacker, Hex, Echo,
  Bluff (liar's dice), Warehouse (box pushing), Pairs, Skyguard,
  Switchboard (lights, exact par), Crossing, Merge (number tiles), Ultimate
  Noughts, Dominoes, Go (7×7 and 9×9), Gin Rummy, and Long Game cards for Codeword, Word Grid and Word Search.
  Still to come: Slitherlink, Nurikabe and Number Link (Logic), Tangram,
  Cribbage, Jigsaw
- **Road to 100 games** (see the section below): ✅ Neon (twin-stick arena),
  Marble (rolling courses), Kitchen (cooking by hand skills), Popper
  (bubble shooter), Tumble (falling blocks), Chess (against the computer),
  Twenty-One (with a coach), Squeak (maze chase), Little Links (mini golf), Hold Fast (tower defence), Flipside (pinball). Next: the rest of the
  "Must have" list, each with a Long Game cartridge
- New games: **Number Link**, **Slitherlink** and **Nurikabe** (Logic modes),
  box pushing and Klotski-style blocks (Slide modes), **9×9 Go**, **Cribbage**,
  **Gin Rummy**, **Dominoes**, Fill-in and the 5×5 mini crossword (Words)
- **Seasons**: spring and summer looks alongside Hallows and Christmas (see "Seasons")
- **Contraption: the Great Machine** (`docs/contraption.md` §15): the 50
  levels become the Workshop (lessons with "What you learned" cards), a
  new main campaign is one long machine built from the player's own
  answers, plus challenge links and a daily repair job from the Gallery.
  Phases 1–4 done (ten rooms, forty stages); next: drawn room finales,
  flair scoring, and phase 5 (failure explanations, signal probes)
- **Contraption, toward real machines**: the long-term plan is in
  `docs/contraption.md` §12–14 (signal layer with NAND, delay and pixels;
  chips; a mechanical clock and a digital clock as capstones; machines and
  player-made levels shared by link with no server; a Gallery and "What's
  new" for frequent updates; an agent workflow with slack and exploit gates).
  First steps: move the search tools into `scripts/contraption/`, a part
  registry, a versioned save format, and tooth-count gears
- Touch-ups: redraw the rough Nonograms pictures (Flower, Watermelon, Glasses,
  Bicycle, Rose, Saturn, Hedgehog; keep their numbers), Word Search custom lists
  shared by link, a chain-rule lesson in Dots and Boxes

### Road to 100 games

The goal is 100 games in the arcade, every one with a Long Game cartridge
(more cards than games: variants become extra kinds). Each is an original
take on a well-loved kind of game, never a copy of a named one (see
"Avoid"). Built in this push: **Neon** (twin-stick arena shooter),
**Marble** (rolling courses with jumps, ice, mud and boost pads), **Kitchen**
(cooking: twelve dishes made of hand-skill steps), **Popper** (bubble
shooter: bank shots, dropping clusters, levels, endless, daily), **Tumble**
(falling blocks: hold, ghost, gestures or buttons; marathon, sprint, blitz,
dig and daily; cards Line Clear and Dig Out), **Chess** (against the
computer at six levels, every rule; cards Odds Game and Endgame),
**Twenty-One** (play chips, coach, counting trainer; cards Hot Streak and By
the Book), **Squeak** (maze chase: a mouse, four cats with four ways of
hunting, big cheese; cards Crumb Run and Turn the Tables), **Little Links**
(mini golf: twelve holes with rails, bumpers, sand, slopes, water and
windmills; cards One Hole and Three Holes), **Hold Fast** (tower defence:
four towers with three levels, six raider kinds, six maps, endless and
daily; cards Hold the Line and Siege), **Flipside** (pinball: one table,
five missions leading to multiball; cards High Score and Mission).

Must have (the most-played kinds we still lack):
- **Pool**: eight-ball against the computer, cue aim with a guide line (Craft/Strategy)
- **Texas hold'em** against computer players, chips that carry over (Fortune/Strategy)
- **Endless runner**: jump, slide, lane-switch, coins (Reflex)
- **Fixed shooter**: rows of descending invaders, shields, a mothership (Reflex)
- **Territory claim**: cut off parts of the field while a bouncer roams (Reflex/Craft)

Strong next (fill in kinds and attributes):
- Fruit slicing (swipe, combos, avoid the bombs) · Chain shooter (a rolling chain of
  marbles toward a hole) · Piano tiles-style rhythm taps · Typing defence
  (Lore) · Darts, bowling, archery and basketball shots (one "Sports" app
  with modes, or separate) · Lunar lander · Artillery duel (wind, terrain,
  angle and power) · Top-down racer · Helix drop · Air hockey · Fishing ·
  Idle bakery (a clicker with real choices) · Platformer (generated levels)
  · Herding critters to the exit
- Puzzles: Spot the difference (generated scenes), Laser mirrors, Untangle
  (planar graphs), Colour lines (five in a row), Tangram, Jigsaw, Robot
  programming (sequence the moves), Hanoi-style towers, Rotating ring puzzles
- Cards and board: Cribbage, Crazy Eights (not that other name), Euchre, Go
  Fish, Rummy 500, Five in a Row (gomoku), Chinese checkers ("Star Hop"),
  Race-home board game (pachisi style), Shogi-lite
- Words: Hangman, the 5×5 mini crossword, Fill-in, Word chain, Spelling hive

### Wave 1 — Flagships (own domains)

| Game | Scope | Notes |
|---|---|---|
| **Solitaire** | Klondike (draw 1/3), Spider (1/2/4 suits), FreeCell | ✅ Built first — `games/solitaire/`. Card engine is reused by later card games |
| **Sudoku** | ✅ Built — `games/sudoku/`. Unique-solution generator; four levels graded by the hardest human technique needed (singles → pairs/pointing → hidden pairs, triples, X-Wing → beyond); hints name and explain the technique; notes, large print, print stylesheet, daily | No puzzle files to ship; generate on device (in a worker) |
| **Mahjong Solitaire** | ✅ Built — `games/mahjong/`. Turtle (144), Pyramid and Quick layouts; deals built backwards so every deal is winnable; winnable reshuffles; hints; daily deal | Tiles drawn as SVG in code with big corner indexes |

### Wave 2 — Quick wins (subdomains)

| Game | Notes |
|---|---|
| **Pour** (water sort) | ✅ Built — `games/sort/`. First puzzle-golf game: solver par, daily, share links, 6 themes (incl. Mono for grayscale screens), Advanced track (small tubes, hidden layers, locks, ice, tall tubes) with a Hardcore lives mode |
| **Trio** (triple tile match) | ✅ Built — `games/trio/`. X-ray through the stack, every board winnable, par = lowest tray peak |
| **Blocks** (block puzzle) | ✅ Built — `games/blocks/`. Next hand always visible, daily 90 pieces vs a bot, Zen with no game over |
| **Minesweeper** | ✅ Built — `games/mines/`. Every board solvable by logic from the start square (solver checked against real mines), hints that explain the rule used, daily board, one take-back after a mine |
| **Word Search** | ✅ Built (in Words): daily and numbered 10×10 searches of common base words in eight directions, each word hidden exactly once, filler checked against the blocklist; drag or tap both ends. Still to do: custom word lists shared by link, printable |
| **Gems** (match-3 puzzle mode) | ✅ Built — `games/gems/`. Fixed boards, no refills, clear the board in par swaps |
| **Dots and Boxes** | ✅ Built — `games/boxes/`: 3×3 to 6×6, computer at three levels (Hard plays the double-dealing handout to keep control of chains), pass-and-play, undo. Still to do: a lesson on the chain rule |
| **Corridors** (wall-race board game) | ✅ Built — `games/corridors/`. Computer at three levels, pass-and-play for 2 or 4, optional online rooms by link |
| **Number Link** | Generated boards with a unique solution, daily |
| **Four in a Row** | ✅ Built — `games/four/`. Strong computer (three levels) whose hints explain why; pass and play; optional threat overlay |
| **Slide** (sliding blocks + tiles) | ✅ Built — `games/slide/`. Unblock (parking-lot puzzle) and 3×3 / 4×4 number tiles; solver-exact par, daily, levels |
| **Pulse** (one-tap rhythm platformer) | ✅ Built — `games/pulse/`. Five hand-made levels, daily and endless generated levels, practice mode; a bot proves every level beatable without frame-perfect timing |
| ~~2048~~ | Dropped: too many clean clones already, so nothing to stand out on |

### Wave 2½ — Words without a content treadmill

Crosswords normally need a steady stream of new clues. These formats don't:
they need only a **word list**, and the generator makes endless puzzles from
a seed (daily + share line, like the puzzle-golf games).

| Game | Notes |
|---|---|
| **Words** app | ✅ Built — `games/words/`: Codeword and Word Wheel share one word list (ENABLE + a public-domain common-words list, built by `scripts/build-words.mjs`, offensive words filtered) |
| **Codeword** (cipher crossword) | ✅ Built (in Words). Criss-cross grid of common words; the solver adds given letters until only one solution fits the full word list | A real crossword grid where every letter is a number. No clues at all. Solver proves a unique solution; a few letters given to start |
| **Word Wheel** | ✅ Built (in Words): nine letters, one in the middle; targets from common words, rarer words count as bonus. Was: seven letters, make words; one word uses all seven. Not "Spelling Bee" |
| **Word Grid** | ✅ Built (in Words): trace words through a 4×4 grid (drag or tap), grids with 25+ common words, points by length. Not "Boggle" |
| **Word Ladder** | ✅ Built (in Words): par is the shortest ladder through the whole word list (BFS); hints give the next word on a shortest path |
| **Fill-in** (criss-cross) | Given the word list, fit every word into the grid |
| **Mini crossword** (5×5) | Needs clues, so later: a one-time clue bank of ~5–10k common words that we own, drafted from Open English WordNet definitions (CC BY 4.0) and edited by hand. The generator fills a new grid each day from the fixed bank |

Word lists: **ENABLE** and **12dicts** (public domain), **SCOWL** (permissive).
Filter out slurs and profanity. Avoid scraped newspaper clue sets (copyrighted)
and raw Wiktionary text (CC BY-SA: share-alike would follow the data).
Shared code goes in one word module used by all of these games.

### Wave 2¾ — More generated logic puzzles

Every one is generated on the device with a unique solution, so they are
endless without shipping puzzle files. Simon Tatham's Portable Puzzle
Collection (MIT) is a good reference for generators and rules.

- **Logic** app ✅ Built — `games/logic/`: one app for these puzzles (modes share daily, saving, results). **Star Battle** ✅ (6×6, 8×8, 10×10 two-star; regions repaired until the solver proves one answer; automatic dots, hints). **Calcudoku** ✅ (4×4 to 6×6; random Latin square cut into cages, kept when the solver proves one answer; notes, hints). **Bridges** ✅ (7×7 to 10×12; islands grown as a tree of bridges, solver with bound propagation proves one answer; drag or tap to build). **Futoshiki** ✅ and **Skyscrapers** ✅ (4×4 to 6×6; shared Latin-square solver in `js/latin.js`, clues thinned while the answer stays unique within a small search budget; shared number-pad view). **Light Up** ✅ (7×7 to 11×11; symmetric black squares, bulbs dropped until all lit, numbers thinned while a lit-square search proves one answer) and **Tents** ✅ (6×6 to 10×10; tents paired with trees, row/column counts, search with bipartite matching proves one answer). **Kakuro** ✅ (6×6 to 9×9; every white square in an across and a down run, digits repaired where two answers disagree until the sums alone pin it down, no givens)
- **Star Battle** (not "Queens"), **Calcudoku** (not "KenKen"), Kakuro ✅, Futoshiki ✅, Skyscrapers ✅
- **Bridges** (Hashi) ✅, Slitherlink, Nurikabe, Light Up ✅, Tents ✅, **Pipes** ✅ (own app, `games/pipes/`: random spanning tree scrambled, par = fewest turns, daily + four sizes, water shows what is connected)
- More for Slide: Klotski-style blocks, box pushing

### Board, dice and arcade (vs. the computer, no content)

- **Reversi** (not "Othello") ✅ Built — `games/reversi/`: three levels (Hard searches ~1 s, solves the endgame), hints that explain corners and mobility, pass and play
- **Checkers** ✅ Built — `games/checkers/`: American rules (forced captures, multi-jumps, kings, 40-move draw), three levels, hints, board flips when you play Light
- **Mancala** ✅ Built — `games/mancala/`: Kalah rules, 3–6 seeds per pit, animated sowing, three levels, hints
- **Nine Men's Morris** ✅ Built — `games/morris/` (place, move, fly; mills take pieces; alpha-beta computer at three depths; pass-and-play; 50-move draw), 9×9 Go
- **Code Breaker** (not "Mastermind") ✅ Built — `games/codebreaker/`: classic 4×6 and hard 5×8, par from a minimax solver, daily, shapes on every colour. **Fleet** (not "Battleship") ✅ Built — `games/fleet/`: battle the computer (three levels; Hard aims with a probability heat map) or the daily solo sea, sink every ship in fewer shots than the Hard computer (par)
- Dice ✅ Built — `games/dice/`: **Yacht** (the public-domain ancestor; solo, vs computer, pass and play; daily dice seeded per turn, roll and die so the computer's score on the same dice is the target) and **Ten Thousand** (vs computer or pass and play)
- Quick arcade: **Snake** ✅ Built — `games/snake/` (Classic, Wrap, Zen; three speeds; swipe/keys/arrow pad; smooth drawing between ticks), **Bricks** ✅ Built — `games/bricks/` (Breakout-style: seeded mirrored levels, tough bricks, wide/multi/slow power-ups, combos), **Rally** ✅ Built — `games/rally/` (paddle tennis: computer at three levels or two players on one phone, matches to 3/5/7/11), **Clusters** ✅ Built — `games/clusters/` (SameGame-style: (n−2)² scoring, clear bonus, playout target, daily + three sizes, undo), **Flood** ✅ Built — `games/flood/` (puzzle golf: beam-search par, daily, levels 8×8 → 18×18), **Flap** ✅ Built — `games/flap/` (one-tap flyer: seeded daily course the same for everyone, endless, medals; a bot proves courses flyable), **Drift** ✅ Built — `games/drift/` (space-rocks shooter: hold to steer and thrust, auto-fire, wrap-around field, waves, extra ships)

### Wave 3 — Bigger builds

| Game | Notes |
|---|---|
| **Chess vs. computer** | ✅ **Chess** — `games/chess/`: our own rules and alpha-beta search (no Stockfish), six levels, Long Game cards Odds Game and Endgame. Chess *puzzles* are built too: **Checkmate** ✅ — `games/mate/`: mate in 1, mate in 2 and crowded mate in 2, generated from random positions and kept only when the solver proves exactly one winning first move (no puzzle files, no licences); daily three, hints, its own drawn pieces; a Long Game cartridge (Mating Net) |
| **Jigsaw** | Public-domain art from Met / Rijksmuseum / Art Institute of Chicago open access |
| **Backgammon** | ✅ Built — `games/backgammon/`. Computer at three levels, pass-and-play, hits, doubles, bear-off, gammon/backgammon scoring |
| **Wand** | ✅ Built — `games/wand/`. Trace a glyph in the air and the spell fires; 18 glyphs, five places (a practice chamber and four sequenced puzzle rooms), spells unlocked place by place |
| **Contraption** | ✅ Built — `games/contraption/`. Chain-reaction physics puzzle on a pegboard: ramps, levers, weights, conveyors, motors, gears (three sizes, real ratios), chains and bouncers. Ten chapters of five levels (then: sensors and wires, logic gates, memory and counting, and Machines: trapdoors, cleated lifts, scoops, pendulums), each with a reference solution the tests run through the engine; stars for parts and time, score from tries; sandbox; Paper look for daylight/e-paper screens. Requirements in `docs/contraption.md` |
| **Hearts** ✅, **Spades** ✅, Dominoes, Checkers ✅ | Hearts — `games/hearts/`: vs three computer players, passing rotation, shooting the moon, game to 100. Spades — `games/spades/`: with a computer partner, bidding (nil, suggested bid), trumps, bags, game to 500. Dominoes still to do |
| **Nonograms** | ✅ Built — `games/nonograms/`: blobby seeded pictures kept only when line-by-line solving finishes them (so unique, no guessing); 5×5, 10×10, 15×15 and a daily 10×10; drag to fill or cross, finished lines cross themselves, hints name the deciding line. **Pictures**: a series of 100 hand-drawn puzzles (`js/pictures.js`, 5×5 → 15×15, the same for everyone), each checked to solve line by line; names stay hidden until solved, a gallery fills in as you go, milestone achievements at 1/10/25/50/100. Add new pictures only at the end (progress is saved by number). Never call it "Picross" (a trademark) |
| **Dice poker** (Yahtzee-style) | Must *not* be called Yahtzee |

### Avoid

- **Trademarked names or trade dress**: Tetris (very aggressive enforcement,
  including look-alikes), Wordle, Scrabble, Boggle, Yahtzee, Candy Crush, Uno,
  Bejeweled, Two Dots, Flow Free, Block Blast, 1010!, Zen Match, Blokus, Geometry Dash,
  KenKen (use "Calcudoku"), LinkedIn's Queens (the generic name is "Star Battle"),
  Connect Four (use "Four in a Row"; also avoid the blue grid with red and yellow
  discs), Rush Hour (use "Unblock"), Othello, Mastermind, Battleship, Spelling Bee.
  Build the genre under a generic name.
- **Anything needing a server**: online multiplayer, global leaderboards, cloud sync.
  Exception: Corridors' online rooms, because a two-player board game needs them.
  They run on Cloudflare's free plan, in `worker/`, and are strictly optional.
- **Content treadmills**: trivia, and crosswords that need new clues every day.
  Clue-free word puzzles and a fixed clue bank are fine (see Wave 2½).

## Architecture

```
template/              Starter app — copy this to begin a new game
  core/                Shared code, identical in every game (synced by script)
    base.css           Design tokens, light/dark themes, dialogs, toasts, buttons
    storage.js         Safe localStorage wrapper (never throws)
    settings.js        Persistent settings with change events
    ui.js              Dialogs, toasts, theme application
    sound.js           Tiny synthesized sound effects (Web Audio, no files)
    rng.js             Seeded RNG so every deal has a replayable number
    golf.js            Puzzle golf: daily seeds, share links, par rating, share text
    results.js         Slot-reel results card shared by the puzzle-golf games
    fx.js              Canvas particles: bursts, rings, fountains, floating text
    jewels.js          Glossy jewel shapes drawn in code
    pwa.js             Service worker registration + update notice
    hub.js             Back button to the games list, when opened from it; records recently played
    seasons.js         Seasonal looks: dates, themeFor, the hub's look switch; also copied to site/
    hallows.js         Autumn "Hallows" scenery (moon, castle, candles, bats, leaves); also copied to site/
    christmas.js       Winter scenery (star, snowy pines, cottage, lit fir, snow); also copied to site/
  sw.js                Offline cache; file list + version generated by script
  manifest.webmanifest
  icons/               icon.svg → PNGs generated by script
site/                  The games list (hub): index.html, arcade.js (search, categories,
                       "Jump back in", saves every game for offline), hub service worker
games/<name>/          One self-contained, deployable static site per game
scripts/
  new-game.mjs         Copy the template into games/<name> and fill in names
  sync-core.mjs        Copy template/core into every game
  build-sw.mjs         Regenerate each game's precache list + content-hash version
  icons.mjs            Render icon.svg to PNG sizes with the preinstalled Chromium
tests/                 node:test unit tests for game rules (no dependencies)
worker/                Optional Corridors online server (Cloudflare Worker + Durable Object)
```

Each `games/<name>/` folder is a complete static site. It uses only relative
paths, so it works at a domain root *or* in a subfolder.

### Making a new game

```sh
node scripts/new-game.mjs sudoku "Sudoku"
# build the game in games/sudoku/
node scripts/icons.mjs games/sudoku       # after editing icons/icon.svg
node scripts/build-sw.mjs                 # before every deploy
```

### Every game has

The template (`node scripts/new-game.mjs`) starts with all of these, and
`tests/achievements.test.js` and `tests/hub.test.js` check them for every game.

- [ ] **Themes**: auto, light and dark, plus every seasonal look (today:
      Hallows and Christmas). Colours live in CSS variables with a
      `:root[data-theme='<season>']` block (or a theme plug-in for canvas games).
      Wired with `themeFor` / `onLookChange` / `offerHallows` so the games
      list's "Theme for every game" switch applies.
- [ ] **Achievements**: `achievements.js` (at least 5; plain data: id, title,
      desc, optional goal and secret) and `makeAchievements('<slug>', …)` in
      app.js with `unlock` / `add` / `at` calls. Ids never change: they're
      save keys. The trophy button appears in the top bar by itself.
- [ ] **On the games list**: a card in `site/index.html` and its icon in `site/`.
- [ ] **Way back**: `addHubLink()`.
- [ ] **Offline and installable**: `registerServiceWorker`, manifest, icons;
      `node scripts/build-sw.mjs` run (this also refreshes `site/achievements.js`).
- [ ] **Pure rules with tests** in `tests/`.
- [ ] Daily puzzle with streak and share, where the game suits one.
- [ ] A **Long Game cartridge** (`js/challenge.js` + challenge mode), where the
      game suits a short timed challenge. See docs/longgame.md, "Adding a game".

### Release checklist (per game)

- [ ] Works offline (DevTools → Network → Offline, reload)
- [ ] Installs on Android Chrome and iOS Safari (Share → Add to Home Screen)
- [ ] Portrait and landscape on a small phone (360×640) and a tablet
- [ ] Light and dark themes; reduced-motion respected
- [ ] Progress survives closing the app mid-game
- [ ] `node scripts/build-sw.mjs` run so the cache version changed
- [ ] `node --test` passes
- [ ] Lighthouse PWA / accessibility pass

## Domains and hosting

- **Now: GitHub Pages.** `.github/workflows/pages.yml` runs the tests, refreshes the
  service-worker versions, and publishes on every push to `main`:
  - `https://laroccaconsulting.github.io/freegames/` — hub page (`site/`)
  - `https://laroccaconsulting.github.io/freegames/solitaire/` — each game in its own folder
  - One-time setup: repo **Settings → Pages → Source: GitHub Actions**.
  - Limit: Pages allows one custom domain per repo, so per-game domains wait for Cloudflare.
- **Later: Cloudflare Pages.** One Cloudflare Pages project per game, each with build
  output directory `games/<name>` and its own custom domain. No build command needed
  (optionally `node scripts/build-sw.mjs`).
- **Domains:** own domains for flagships (Solitaire, Sudoku, Mahjong) where search
  matters most; everything else as subdomains of one umbrella domain
  (`minesweeper.<brand>.org`). Each subdomain still installs as its own app,
  and it keeps renewals down (~$15/yr each adds up across a dozen games).
- Pick a short umbrella brand and put a footer link on every game to the others.

## Solitaire — feature list (v1)

- Klondike (draw 1 or 3, standard scoring), Spider (1, 2 or 4 suits, classic
  scoring), FreeCell (Microsoft-compatible deal numbers 1–32000)
- Drag and drop **and** tap-to-move (picks the best legal destination)
- Unlimited undo, hints (repeat to cycle), auto-finish, optional auto-move of safe cards
- Numbered deals: replay a deal or enter a deal number
- Stats per game and mode: played, won, win rate, streaks, best time, fewest moves, best score
- Game in progress saved automatically and resumed on next launch
- Classic bouncing-card win celebration (skipped with reduced motion)
- Settings: theme, felt colour, card back, left-handed layout, sounds, timer/score display
- Keyboard shortcuts on desktop: `Z` / `Ctrl+Z` undo, `H` hint, `N` new game
- Responsive layout that sizes cards to any screen, portrait or landscape

### Ideas for later

- "Winnable deals only" for Klondike (needs a solver running in a Web Worker)
- Daily deal with a streak
- More variants: Pyramid ✅, TriPeaks ✅ and Golf ✅ (built as the separate **Peaks** app, `games/peaks/`: tap-to-play layouts, solver-checked winnable deals, Golf par from a search), Yukon, Forty Thieves
- Manifest screenshots for a richer Android install sheet

## Pour — feature list (v1)

- Water sort: pour the top run onto a matching colour or an empty tube
- Endless levels (3 → 12 colours), generated on device from a seed; an A* solver
  (in a Web Worker) proves each level solvable and sets par = fewest pours
- Daily puzzle (same for everyone), streaks, share line + link with your score as a challenge
- Unlimited undo, restart, hints from the solver (💡), one free extra tube (🧪)
- Dead-end warning: after every move the worker solves ahead; if the puzzle can no
  longer be finished, a notice under the top bar says so (with Undo) without pressing Hint
- Canvas renderer: liquid stays level as tubes tip, pour stream, splashes, bubbles,
  stoppers, combo chimes that climb, win marquee + jackpot fountain, slot-reel results
- Themes as plug-ins: Neon, Aurora, Sunny, Calm (colour-blind safe, symbols on),
  Mono (grayscale and e-paper screens: shades plus a pattern per liquid, patterns on)
- Colour symbols, patterns (stripes, dots, checks… on any theme), reduced motion, effects off, keyboard play, screen-reader announcements

### Pour — Advanced and Hardcore (v2)

Classic levels stop getting harder once they reach 10–12 colours: two spare
tubes is plenty of room. Advanced is a separate track (its own level count,
`advanced` save key) so Classic levels, links and progress stay as they were.

- One spare tube plus a small one (3, 2 or 1 units). One spare alone is almost
  never solvable from a random deal, so the small tube sets the tightness
- Bands of ten: small tubes (1–10), hidden layers (11–20: lower units show "?"
  until they reach the top, and do not pour with the colour above them),
  locked tubes (21–30: open once a tube of the key colour is finished), frozen
  tubes (31–40: thaw after N pours), taller tubes of 5–6 (41–50), then a
  seeded mix. A card explains each twist the first time it appears
- Each level is the hardest of four solvable deals (most solver nodes
  expanded); the next level is built ahead in a second worker
- Rules take a layout `{ size, kinds }`; hidden units are stored as `~colour`.
  Undo replays from the start so hidden units hide again. Par is still the
  proven minimum (the solver sees hidden units, the rules are the same)
- Hardcore (a switch, Advanced only): no undo, hints or extra tube. A dead
  end, a position that can't be finished within the pour limit (par + 15%,
  at least 2), or a restart costs a life and starts the puzzle again. Score is
  lives used; first life = Flawless
- Par can't be beaten in Pour (it is the true minimum), so the old "Birdie"
  achievement became "Ten perfect" (same id)

## Trio — feature list (v1)

- Triple tile match: tap free tiles into a 7-slot tray; three of a kind clear
- Symmetric pyramid boards, generated from a seed; types dealt along a clearing
  order so every board is winnable; a solver sets par (lowest tray peak)
- X-ray (hold) shows through the stack; nothing is hidden
- Undo, restart, hints (💡), daily board, streaks, challenge links, slot-reel results
- Queued taps (tapped tiles go see-through at once, so fast play never drops a tap)
- Themes: Jewels (tiles drawn in code), Orchard and Garden (emoji), Calm (shape + colour)

## Blocks — feature list (v1)

- 8×8 board, hand of three, full rows and columns clear; streak and multi-line bonuses
- The next hand is always shown, so you can plan
- Daily: 90 pieces in the same order for everyone; beat the bot's score
- Classic (endless, best score) and Zen (no game over: the fullest lines clear
  themselves when stuck; undo and hints)
- Drag with a ghost and a preview of the lines that will clear; tap-to-place and keyboard too
- Clears ripple out from the piece with particles, shake and callouts; jackpot on a win
- Themes: Neon, Wood, Glass, Calm

## Gems — feature list (v1)

- Match-3 with nothing random: fixed boards, no refills; clear every gem
- Boards are built backwards from empty (each step un-clears a line and
  un-does a swap), so every board is solvable; a solver sets par (fewest swaps),
  often finding cascades shorter than the construction
- Swipe or tap to swap; cascades pop, fall with gravity and chain with rising chimes
- Undo, restart, hints, daily board, streaks, challenge links, slot-reel results
- Themes: Jewels (drawn), Sweets and Ocean (emoji), Calm (flat shapes)

### Ideas for later

- Ball-sort look (one ball per move) as a rules variant
- Harder shapes: 5-unit tubes, a single spare tube
- More themes (seasonal); theme packs anyone can contribute as a single object

## Corridors — feature list (v1)

- The wall-race board game under a generic name: 9×9 board, walls two squares long,
  jumps and diagonal side-steps; 2 players (10 walls each) or 4 (5 each)
- One pure rules engine (`js/engine.js`) shared by the UI, the bot and the online server
- Computer opponent in a Web Worker: Easy (wanders), Medium (one move deep),
  Hard (alpha-beta, iterative deepening, ~1 s); pick who goes first
- Pass-and-play for 2 or 4; undo; hints that explain themselves
  ("a wall here makes Red's route 3 steps longer"); steps-to-go shown for everyone
- Tap a groove to preview a wall, tap again to place it (a mouse click places at once);
  arrow keys move
- Online (optional, `worker/`): make a room, share the link; seats are kept by a random
  token in localStorage so refreshes reconnect; extra visitors watch; rematch
- Board turns so your pawn is always at the bottom in online games

### Ideas for later

- Bot seats in online rooms; move timers via DO alarms; a lobby of open rooms; replays

## Pulse — feature list (v1)

- The one-tap rhythm platformer under a generic name. Tap to jump, hold to keep jumping;
  cube, ship (hold to fly), ball (tap to flip) and wave (hold to zig, release to zag)
- Spikes, blocks, slabs, jump pads and orbs (yellow, pink, blue gravity), mode, gravity
  and speed portals, three coins per hand-made level
- Pure, deterministic physics at a fixed 240 Hz tick (`js/engine.js`), shared by the
  game, the bot and the tests
- A depth-first bot (`js/bot.js`) proves every level beatable, and *fair*: it finds a
  run where every press and release still works when made a little early or late
  (copies of the player with the mistimed input must survive too), so no jump needs
  frame-perfect timing. Hand-made levels give every input a 50 ms window (tested,
  with every coin); generated levels at least 33 ms
- Input is timestamped and applied at the tick it happened, not at the next frame,
  so timing is the same at 30, 60 or 120 fps
- Levels are built from chunks (`js/chunks.js`): five hand-made levels (Easy → Insane),
  a daily level (same for everyone, share line + challenge link with your attempts),
  and endless generated levels at four difficulties, shareable by link. Generated
  levels are re-rolled until the bot proves them fair (in a Web Worker; which
  re-roll worked is remembered)
- Practice mode: checkpoints drop by themselves (only once you have survived past
  them) or by hand; calm practice music; optional hitboxes
- "Watch a run": the bot plays the level for you, so you can see how it is done
- Music synthesized per level from a seed (tempo, key, chords, patterns) with Web
  Audio; the background, ground and orbs pulse on the beat
- Attempt counter in the level, progress bar with best, death explosion and restart,
  level-complete fireworks, colour changes between sections, parallax background
- Icon kit: six faces and twelve colours, drawn in code (our own designs, not the
  original's trade dress)

### Ideas for later

- A level editor with levels shared by link (the builder format is already compact)
- Slopes, saws, dash orbs, mini/mirror portals, a UFO mode
- Beat-synced level layouts (obstacles placed on the music's beats)

## The arcade (hub) — feature list

- One page lists every game; install it and the whole arcade is on your home screen
- **Every game works offline after one visit to the hub.** The hub registers each
  game's own service worker (`site/arcade.js`), so each game caches itself right
  away and keeps itself up to date, exactly as if it had been opened. A status line
  says when all games are saved. With Data Saver on, it asks first
- Search (`/` to focus, Enter opens the first match), category chips (Puzzles, Board,
  Cards, Arcade), and a "Jump back in" row of recently played games
- Phones get a launcher layout: three games to a row, one-line chips
- `tests/hub.test.js` fails if a game folder is missing from the list

## Four in a Row — feature list (v1)

- 7×6 (and 9×7) board; drop discs, first to line up four wins
- Pure rules engine (`js/engine.js`); saved games are rebuilt from the move list
- Computer in a Web Worker (`js/bot.js`): negamax with alpha-beta, a Zobrist
  transposition table, iterative deepening, centre-first ordering, and an
  evaluation that knows the odd/even threat rule. Easy (sometimes plays by feel),
  Medium (5 moves deep), Hard (about a second of search)
- Hints that teach: "wins", "blocks", "makes two threats at once", "you can force a
  win in N moves", and which columns to avoid because a disc there lets the
  opponent win on top of it
- Optional "Show threats" overlay: every empty space that would complete four
- Pass and play; who goes first (or take turns); undo; stats per level with streaks
- Discs: black and white stones by default, coral and gold as an option; Hallows theme

## Slide — feature list (v1)

- **Unblock**: 6×6 sliding blocks; get the gold block out through the gap.
  Levels are generated on the device: random layouts, then hill-climbing (change one
  block, keep it if the puzzle didn't get easier), then start the player exactly
  *par* moves from a solution. The whole position graph is searched, so par is exact
- **Tiles**: 3×3 and 4×4 number tiles; tap a tile in line with the gap to slide a
  row of them. Scrambled by a seeded random walk; IDA* (Manhattan distance plus
  linear conflicts) proves the exact par
- Daily Unblock puzzle (par 18), levels that ramp up to par 22, share line and
  challenge links (`#d=`, `#u=`, `#t=4-12`)
- Drag blocks, or tap a block to see where it can go; keyboard play too
- Hints from the solver, results marked as helped; generated puzzles cached

### Ideas for later

- Klotski-style blocks (2×2 key piece), box pushing, picture tiles from public-domain art
- Unblock par above 22 needs a faster generator (bitboards) or pre-made packs
## Wand — feature list (v1)

First-person spellcasting. The wand is anchored below the bottom edge of the
screen and its tip follows your finger, so dragging *is* waving the wand. Let
go and the shape you drew is matched against the spellbook; on a hit the
scrawl is replaced by the clean glyph, which flares and flies at whatever you
drew over.

- **18 glyphs, one stroke each** (`js/glyphs.js`), built from maths rather than
  image files. The shape follows the meaning, so they are guessable: wind a
  spiral inwards to pull (Attraho) and outwards to push (Repello); a circle
  clockwise for light (Clario) and the same circle unwound to put it out
  (Tenebro); a lightning zigzag to burn, a wave for water, a pentagram to
  freeze, a key-turn to unlock, a figure eight to mend, an eye to reveal.
- **Nothing from any book or film.** The names are our own dog-Latin and the
  shapes are our own drawings. Only the *idea* — a wand gesture per spell — is
  shared with the theme-park wands, and that is not ownable.
- **The recognizer** (`js/recognizer.js`) is in the spirit of the $1 unistroke
  recognizer with three changes for spells: direction matters (no rotation onto
  an indicative angle, only a ±18° tilt allowance), scaling is uniform so a
  straight slash stays straight, and closed loops may be started anywhere.
  Tested at 0 miscasts over 1080 simulated shaky strokes; near-misses fizzle
  and name the glyph you were close to, rather than firing the wrong spell.
- **Aim by drawing over things.** The target is scored against the whole stroke
  and each object's own size, so sweeping across a darting pixie catches it.
- **Rooms that answer back** (`js/scene.js`): candles, braziers, crates,
  locked chests, a cracked urn, a pixie, a lantern on a rope, an owl in a
  cage, a station clock, floating candles, a chandelier, an alarm bell, a
  chained book, a snapper that bites. Pure rules, no DOM, unit-tested —
  including a walkthrough test per journey that fails if a level ever becomes
  unsolvable.
- **Spells are building blocks, not buttons.** The crate is too heavy to lift
  until Minuito shrinks it; the chest needs Reserato and *then* Levo; the vine
  only grows in soil Unda has watered; a mended urn dropped from a height
  breaks again; the rope can be cut or burned. Ten trials track the
  combinations, and each has more than one solution.
- **Five places, four of them puzzles** (`js/levels.js`). Each is plain data:
  the room, the things in it, the spells you bring, and an ordered list of
  steps. A journey is strictly sequential — the next step is not shown until
  this one is done — so a place unfolds instead of listing itself:
  - **The Practice Chamber** — the sandbox. Every glyph, ten trials, any order.
  - **The Hidden Platform** — a station before dawn. Light the lamp so you can
    see the wall, reveal the archway in it, turn its lock, lift it open, shrink
    your too-heavy trunk, float it, shove it through, let the owl out, thicken
    time round the station clock, and call the train.
  - **The Banquet Hall** — a long hall laid for four hundred, in the dark.
    Wake the hearth, set three candles floating (they will not take a flame
    sitting on the table), light them, light the chandelier, fill a goblet —
    and with five lights burning, the ceiling turns into a snowing winter sky.
  - **The Shut Stacks** — the restricted library, alarm already ringing.
    Silence the bell before anything else, light the reading lamp, unlock and
    lift the grille, cut the chain, float the book down to the desk, and read
    the ink that is not there until you reveal it.
  - **The Cold Glasshouse** — first frost, a pane gone. Mend the glass, thaw
    the bed, water it, stop the snapper that bites at your wand arm, grow the
    climber up in three waterings, and open the roof vent.
- **Two hooks keep the rules generic.** `block` gives a level a *reason* a
  spell cannot work ("the bricks are a wall of shadow", "not with that bell
  going"), which is how the game teaches; `onCast` lets a level author an
  outcome the generic rules know nothing of. `js/scene.js` knows nothing about
  any particular place.
- **Spells unlock with the places.** Each journey brings its own kit, and only
  those glyphs are matched against, so a spell you have not been given simply
  does not take. Journeys open in order; between them they teach all eighteen.
- **Steps latch.** Once a step is finished it stays finished, so dropping the
  mended urn or letting the snapper go can never lock you out of a puzzle you
  have already solved.
- **Aiming is forgiving on purpose.** Of everything a stroke covered, the game
  prefers a target the spell can actually do something to, so a slash over the
  hanging lantern cuts its rope while a light spell lights the lantern. Long
  thin things (the rope) are hit anywhere along their length. A dashed ring
  marks what you are aimed at while you are still drawing.
- Spellbook with every glyph drawing itself so the direction to trace is
  obvious; tap one to trace it on screen as a ghost.
- Two looks, both night: **Hallows** lights the chamber with candle gold,
  **Classic** with cold blue witch-light. Left- or right-handed wand, sounds,
  effects and reduced-motion respected.
- Eight achievements, including casting all eighteen glyphs, finishing every
  trial, and one secret for mending the urn and then breaking it again.

### Ideas for later

- More places: a moving staircase, a potions cellar, a boathouse on a frozen
  lake, a clock tower. A level is ~40 lines of data plus a backdrop.
- More glyphs: shield, summon, swap places, silence, duplicate, mirror.
- Two-stroke glyphs for higher tiers, and combination casting (Gelo then Secato
  shatters instead of cutting).
- A wand you choose (length, wood, core) that changes the tip's light and sound.
- Rooms shared by link, built from a compact level format.
- A hint that draws the next glyph for you after a long enough stall.

## Hallows — the autumn theme

A wizarding, spooky autumn look shared by the hub and every game. All art is
drawn in code (no fonts, images or licensed material), and nothing from any
book or film is used: no names, crests, house colours, lightning bolts or logos.

- `core/hallows.js` draws the scenery behind the game: starry sky, harvest
  moon, a castle with lit windows on a hill of pines, floating candles, bats
  and falling leaves. Paused with Effects off; bats and leaves hidden with reduced motion.
- `base.css` `:root[data-theme='hallows']`: midnight-plum surfaces, candle-gold
  accent, parchment text, serif display font (Luminari → Palatino → Georgia).
- Canvas games: a `hallows` theme plug-in. Shapes in `core/jewels.js`: hat,
  pumpkin, bat, potion, moon, star, crystal orb, maple leaf, owl, cauldron,
  candle, key. New `leaves` particle style in `core/fx.js`. Minor-key chimes.
- Pulse: its canvas covers the page, so it draws its own night instead
  (`drawNight` in `js/render.js`): stars, a harvest moon, and pines and castles
  scrolling along the horizon, with night palettes in place of the level colours.
  Theme picker in Settings (Neon / Hallows).
- Solitaire: parchment faces and a crescent-moon card back. Corridors:
  flagstone board, candlelight walls. Both get it as a fourth theme option.
- **One switch for every game:** the hub's "Theme for every game" (Hallows /
  Classic) is saved in localStorage (`freegames:look`) and read by each game
  through `themeFor` in `core/hallows.js`. The newest choice wins: the hub
  switch applies to every game, and picking a theme inside a game afterwards
  overrides it for that game only. Classic keeps each game's own non-Hallows
  theme. It works while the games share the hub's site; a game on its own
  domain just uses its own setting.
- **Seasonal default:** with no choice anywhere, games show Hallows from
  1 September to 7 November (`isHallowsSeason`). Players who picked another
  theme in a game (and never used the hub switch) get a one-time toast.

### Seasons

`core/seasons.js` holds every seasonal look: `SEASONS` (id, name, dates,
base palette), `seasonFor(date)`, `themeFor`, `readLook` / `saveLook` /
`onLookChange` (the hub switch, `freegames:look`). `hallows.js` re-exports
them for older imports. `applyTheme` sets `data-theme` to the season's base
palette and `data-season` to the season, and draws its scenery.

- **Hallows** (1 September – 7 November): its own `hallows` palette.
- **Christmas** (24 November – 6 January): rides on each game's dark palette
  under core holly-red and gold tokens (`:root[data-season='christmas'][data-theme]`
  in `base.css`). `core/christmas.js` draws a winter night: star, snowy pines,
  a lit cottage, a decorated fir and falling snow (night-tinted, so toolbar
  labels stay readable). Canvas games (Pour, Tile Stack, Gems, Blocks) get a
  `christmas` plug-in; `core/jewels.js` adds tree, bell, gift, bauble, cane,
  snowflake, stocking and holly; `core/fx.js` adds a `snow` particle style.
  The Long Game gets snowfall over the table, holly on its ribbons, and
  snow, a lit fir and a wreath in the title scene. Pulse stays Neon for now.
- The hub's "Theme for every game" lists Christmas, Hallows and Classic, and
  each game's picker lists both seasons. The in-season toast is keyed per
  season per year.

Adding a season: an entry in `SEASONS`, a token block (or its own palette),
a scenery module like `christmas.js`, the picker option in each game, and a
plug-in for the canvas games.

## Achievements

- `core/achievements.js`: `makeAchievements(slug, defs)` gives `unlock(id)`,
  `add(id, n)` (counts toward `goal`), `at(id, value)` (best value toward
  `goal`) and `open()`. Unlocks show one toast (several at once are grouped)
  and fill a trophy button in the top bar, which lists the game's
  achievements with progress bars and links to all of them.
- Saved in localStorage under one key, `freegames:achievements`
  (`{ slug: { done: { id: time }, count: { id: n } } }`), so the games list,
  on the same site, can read every game's progress.
- The games list: a "🏆 Achievements n/total" link and an `#achievements`
  view (`site/trophies.js`) with the latest unlocks and every game's list.
  Definitions come from `site/achievements.js`, generated from each game's
  `achievements.js` by `scripts/build-sw.mjs` (so it works offline); a test
  fails if it's out of date.
- Typical set per game: first win or solve, harder levels, counts (10, 50),
  the daily (finish, 7- and 30-day streaks), and one or two secret ones.

---

## Sister project: `freeutilities` (separate repo, not started)

Same principles and template, for ad-supported utilities. Candidates, roughly by priority:

- **QR code scanner / generator** — app-store QR apps are notoriously ad/tracker heavy
- **PDF tools** (merge, split, rotate, compress) — on-device, files never uploaded
- **Guitar tuner + metronome** — Web Audio
- **White noise / sleep sounds** — synthesized, no audio licensing
- **Interval / workout / pomodoro timers**, board-game scorekeeper, dice roller
- **Recipe keeper** — clean offline recipe box, no life stories
