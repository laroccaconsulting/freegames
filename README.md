# Free Games

Classic games without the ads: no tracking, no accounts, and they work offline.
Each game is a static web app you can install to your home screen.

**Play:** https://laroccaconsulting.github.io/freegames/ (the games list, which
can save every game for offline use).

## Games

Main code is in `games/<folder>/app.js` (screen, input, saving) plus the files
below in `js/` (rules, kept free of the DOM and unit-tested in `tests/`).

| Game | Folder | What it is | Key files in `js/` |
|---|---|---|---|
| [The Long Game](https://laroccaconsulting.github.io/freegames/longgame/) | [`games/longgame`](games/longgame) | A roguelite where every fight is a challenge in one of the games: build a deck and relics across three acts (or a short one-act run, or a three-boss rush, or High Score: a combo mode of score targets, charms and tonics) in five worlds you can start from, 62 games so far; bosses chain games together (a minefield becomes a snake pit); heat levels, daily run ([design](docs/longgame.md), [look](docs/longgame-style.md)) | `run.js` (map, fights, scoring, shops, events, bosses, acts), `catalog.js` (the games it plays), `relics.js`, `world.js`/`library.js`/`foundry.js`/`frost.js`/`arcade.js` (one per world, listed in `worlds.js`), `highscore.js`/`charms.js` (High Score mode); each game's `js/challenge.js` is its cartridge |
| [Sudoku](https://laroccaconsulting.github.io/freegames/sudoku/) | [`games/sudoku`](games/sudoku) | Four levels, hints that teach | `sudoku.js` (generator, technique grader), `worker.js` |
| [Solitaire](https://laroccaconsulting.github.io/freegames/solitaire/) | [`games/solitaire`](games/solitaire) | Klondike, Spider & FreeCell | `engine.js` (rules), `variants.js`, `board.js` (view), `cards.js`/`art.js` |
| [Peaks](https://laroccaconsulting.github.io/freegames/peaks/) | [`games/peaks`](games/peaks) | TriPeaks, Pyramid and Golf solitaire | `peaks.js` (TriPeaks, Pyramid, Golf rules), `cards.js`/`art.js` |
| [Hearts](https://laroccaconsulting.github.io/freegames/hearts/) | [`games/hearts`](games/hearts) | Dodge the queen, or shoot the moon | `hearts.js` (rules + computer players) |
| [Gin Rummy](https://laroccaconsulting.github.io/freegames/gin/) | [`games/gin`](games/gin) | Gin against the computer: optimal meld finder, knock, gin and undercut, lay-offs; three levels | `gin.js` (rules, melds, computer) |
| [Spades](https://laroccaconsulting.github.io/freegames/spades/) | [`games/spades`](games/spades) | Bid your tricks with a partner | `spades.js` (bidding, tricks, scoring, computer) |
| [Mahjong](https://laroccaconsulting.github.io/freegames/mahjong/) | [`games/mahjong`](games/mahjong) | Every deal winnable | `mahjong.js` (layouts, winnable deals), `faces.js` (tile art) |
| [Pour](https://laroccaconsulting.github.io/freegames/sort/) | [`games/sort`](games/sort) | Water sort with a par for every level; Mono theme with patterns for grayscale screens; Advanced track (hidden layers, locks, ice, tall tubes) and Hardcore lives mode | `rules.js`, `solver.js` (A* par + dead-end check), `levels.js`, `render.js`, `worker.js` |
| [Merge](https://laroccaconsulting.github.io/freegames/merge/) | [`games/merge`](games/merge) | Slide numbered tiles; equal tiles merge into their sum. Seeded spawns, one undo, a daily | `merge.js` |
| [Switchboard](https://laroccaconsulting.github.io/freegames/switchboard/) | [`games/switchboard`](games/switchboard) | Tap a light to flip it and its neighbours; turn them all off. Par is exact (solved over GF(2)); 3×3 to 7×7, hints, a daily | `switchboard.js` |
| [Warehouse](https://laroccaconsulting.github.io/freegames/warehouse/) | [`games/warehouse`](games/warehouse) | Push every crate onto a target (never pull): levels made backwards from the solution, par = fewest pushes from a breadth-first solver; three sizes and a daily | `warehouse.js` |
| [Slide](https://laroccaconsulting.github.io/freegames/slide/) | [`games/slide`](games/slide) | Unblock the key, or order the tiles | `unblock.js`, `tiles.js` (solvers), `render.js`, `worker.js` |
| [Words](https://laroccaconsulting.github.io/freegames/words/) | [`games/words`](games/words) | Codeword, Wheel, Ladder, Grid, Search, Anagrams, Cryptogram | `dict.js` (word list), `codeword.js`, `wheel.js`, `ladder.js`, `grid.js`, `search.js`, `anagram.js`, `crypto.js` + `quotes.js` (public-domain lines) |
| [Four in a Row](https://laroccaconsulting.github.io/freegames/four/) | [`games/four`](games/four) | Line up four before the computer | `engine.js`, `bot.js` + `bot-worker.js` |
| [Ultimate Noughts](https://laroccaconsulting.github.io/freegames/ultimate/) | [`games/ultimate`](games/ultimate) | Nine noughts-and-crosses boards in one: where you play sends your rival; three levels (Hard is Monte Carlo tree search), pass and play | `ultimate.js` |
| [Go](https://laroccaconsulting.github.io/freegames/go/) | [`games/go`](games/go) | Go on 7×7 or 9×9: captures, ko, area scoring with komi; three computer levels (Monte Carlo play-outs), pass and play | `go.js` |
| [Hex](https://laroccaconsulting.github.io/freegames/hex/) | [`games/hex`](games/hex) | Join your two sides before the computer joins its: three levels (Hard checks its best moves with random play-outs), 7×7 to 11×11, pass and play | `hex.js` |
| [Reversi](https://laroccaconsulting.github.io/freegames/reversi/) | [`games/reversi`](games/reversi) | Flip, trap and take the corners | `engine.js`, `bot.js` + `bot-worker.js` |
| [Code Breaker](https://laroccaconsulting.github.io/freegames/codebreaker/) | [`games/codebreaker`](games/codebreaker) | Crack the colour code in par | `rules.js` (scoring, minimax par) |
| [Fleet](https://laroccaconsulting.github.io/freegames/fleet/) | [`games/fleet`](games/fleet) | Find and sink the hidden ships | `fleet.js` (placement, heat-map computer) |
| [Logic](https://laroccaconsulting.github.io/freegames/logic/) | [`games/logic`](games/logic) | Eight logic puzzles: Star Battle to Kakuro | `modes.js` (mode registry); per puzzle `<mode>.js` (rules/generator) + `<mode>-view.js`; `latin.js`, `number-view.js` shared |
| [Minesweeper](https://laroccaconsulting.github.io/freegames/mines/) | [`games/mines`](games/mines) | Never a guess, hints that explain | `mines.js` (no-guess generator, logic solver) |
| [Clusters](https://laroccaconsulting.github.io/freegames/clusters/) | [`games/clusters`](games/clusters) | Pop big groups for big points | `clusters.js` |
| [Nonograms](https://laroccaconsulting.github.io/freegames/nonograms/) | [`games/nonograms`](games/nonograms) | Reveal 100 hidden pictures | `nonogram.js` (line solver, generator), `pictures.js` (100 fixed pictures, append only) |
| [Pipes](https://laroccaconsulting.github.io/freegames/pipes/) | [`games/pipes`](games/pipes) | Turn tiles, connect the network | `pipes.js` |
| [Flood](https://laroccaconsulting.github.io/freegames/flood/) | [`games/flood`](games/flood) | One colour, fewest moves | `flood.js` (beam-search par), `worker.js` |
| [Trio](https://laroccaconsulting.github.io/freegames/trio/) | [`games/trio`](games/trio) | Tile match you can see through | `rules.js`, `solver.js`, `levels.js`, `render.js` |
| [Blocks](https://laroccaconsulting.github.io/freegames/blocks/) | [`games/blocks`](games/blocks) | Block puzzle with a daily bot to beat | `rules.js`, `bot.js`, `render.js` |
| [Gems](https://laroccaconsulting.github.io/freegames/gems/) | [`games/gems`](games/gems) | Match-3 puzzles, nothing random | `rules.js`, `solver.js`, `levels.js`, `render.js` |
| [Dominoes](https://laroccaconsulting.github.io/freegames/dominoes/) | [`games/dominoes`](games/dominoes) | The draw game against the computer (three levels; Hard remembers which numbers you lack), matches to 50/100/150 | `dominoes.js` |
| [Bluff](https://laroccaconsulting.github.io/freegames/bluff/) | [`games/bluff`](games/bluff) | Liar's dice against one to three computer rivals (the one is a wild skull, which a setting turns off; raise with more dice, or the same number on a higher face); three levels that weigh the odds | `bluff.js` |
| [Dice](https://laroccaconsulting.github.io/freegames/dice/) | [`games/dice`](games/dice) | Yacht and Ten Thousand | `yacht.js`, `tenk.js` |
| [Checkmate](https://laroccaconsulting.github.io/freegames/mate/) | [`games/mate`](games/mate) | Chess puzzles: mate in 1 or 2, made on your device and proven to have one answer; daily three | `chess.js` (rules, mate solver, notation), `puzzles.js` (generator), `pieces.js` (drawn pieces), `worker.js` |
| [Checkers](https://laroccaconsulting.github.io/freegames/checkers/) | [`games/checkers`](games/checkers) | Jump, crown, and outwit the computer | `engine.js`, `bot.js` + `bot-worker.js` |
| [Mancala](https://laroccaconsulting.github.io/freegames/mancala/) | [`games/mancala`](games/mancala) | Sow, capture, fill your store | `engine.js` (Kalah + computer) |
| [Corridors](https://laroccaconsulting.github.io/freegames/corridors/) | [`games/corridors`](games/corridors) | Race and wall in your rivals | `engine.js` (also bundled into `worker/`), `bot.js`, `online.js` |
| [Snake](https://laroccaconsulting.github.io/freegames/snake/) | [`games/snake`](games/snake) | Swipe, eat, grow. Or play Zen | `snake.js` |
| [Bricks](https://laroccaconsulting.github.io/freegames/bricks/) | [`games/bricks`](games/bricks) | Paddle, ball, smash every brick | `bricks.js` |
| [Rally](https://laroccaconsulting.github.io/freegames/rally/) | [`games/rally`](games/rally) | Paddle tennis vs the computer or a friend | `rally.js` |
| [Pairs](https://laroccaconsulting.github.io/freegames/pairs/) | [`games/pairs`](games/pairs) | Memory matching: 12 to 30 cards with drawn faces (shapes, not just colours), par turns, a daily board | `pairs.js`, `faces.js` |
| [Echo](https://laroccaconsulting.github.io/freegames/echo/) | [`games/echo`](games/echo) | Watch pads light up (each with a note and a shape), play the sequence back; 4, 6 or 9 pads, backwards mode, a daily sequence | `echo.js` |
| [Crossing](https://laroccaconsulting.github.io/freegames/crossing/) | [`games/crossing`](games/crossing) | Hop a duckling across five lanes of traffic and a river of logs to the nests; levels get faster | `crossing.js` |
| [Neon](https://laroccaconsulting.github.io/freegames/neon/) | [`games/neon`](games/neon) | Twin-stick arena shooter: left thumb flies, right thumb aims (or it aims for you); six kinds of enemy, swarms, gravity wells, sparks that raise the multiplier and add guns, bombs | `neon.js` |
| [Marble](https://laroccaconsulting.github.io/freegames/marble/) | [`games/marble`](games/marble) | Roll a marble down floating courses (drag or tilt): jump gaps, boost pads, ice, mud, gems, checkpoints; endless seeded courses proven finishable by a solver, par times, a daily course | `marble.js` |
| [Kitchen](https://laroccaconsulting.github.io/freegames/kitchen/) | [`games/kitchen`](games/kitchen) | Cook 12 dishes one hand skill at a time (chop on the lines, stir, pour to the mark, crack eggs, flip at golden, spread, sprinkle, knead, oven timing, place toppings, slice equal pieces); medals, a recipe book that opens tier by tier, a daily special | `kitchen.js` (recipes, scoring), `views.js` (each step's drawing and touch) |
| [Popper](https://laroccaconsulting.github.io/freegames/popper/) | [`games/popper`](games/popper) | Bubble shooter: drag to aim with a bank-shot guide, pop in threes, drop hanging clusters; misses lower the ceiling; levels, endless and a daily board; every colour also has a mark | `popper.js` |
| [Tumble](https://laroccaconsulting.github.io/freegames/tumble/) | [`games/tumble`](games/tumble) | Falling blocks: seven shapes in shuffled bags, hold, ghost and a five-piece preview; tap, drag and flick gestures or buttons; marathon, 40-line sprint, two-minute blitz, dig-out and a daily blitz | `tumble.js` |
| [Chess](https://laroccaconsulting.github.io/freegames/chess/) | [`games/chess`](games/chess) | Chess against the computer at six levels (Pawn slips, King searches hard) in a worker; every rule (castling, en passant, promotion, stalemate, repetition, fifty moves, too little to mate); tap or drag, take-backs, hints, captured pieces, saved games | `chess.js` (rules), `ai.js` (search) |
| [Twenty-One](https://laroccaconsulting.github.io/freegames/twentyone/) | [`games/twentyone`](games/twentyone) | Beat the dealer to 21 with play chips: six-deck shoe, double, split up to four hands, give up; the dealer turns cards one by one; a coach that knows the textbook play, a hint, a high-low counting trainer, stats | `twentyone.js` (rules, payouts, textbook play) |
| [Squeak](https://laroccaconsulting.github.io/freegames/squeak/) | [`games/squeak`](games/squeak) | Maze chase: a mouse eats crumbs in a generated, mirrored hedge maze with no dead ends while four cats hunt it four ways; big cheese scares them home; tunnel, treats, classic mazes and a daily maze; swipe, keys or arrow buttons | `squeak.js` (maze, cats, scoring) |
| [Little Links](https://laroccaconsulting.github.io/freegames/links/) | [`games/links`](games/links) | Mini golf: pull back to putt across twelve holes with rails, bumpers, sand, slopes, water and windmills; full, front and back rounds, a daily three, a scorecard with your best on each hole | `links.js` (holes, ball physics) |
| [Hold Fast](https://laroccaconsulting.github.io/freegames/holdfast/) | [`games/holdfast`](games/holdfast) | Tower defence: archers, cannons, frost and spark towers (three levels each, sell for 70%) beside a winding road; grunts, runners, swarmers, armoured knights, brutes and ogre bosses; six maps unlocked in turn with stars for lives kept, endless, a daily stand, early-wave bonus, 1–3× speed, saved between waves | `holdfast.js` (maps, towers, raiders, waves) |
| [Flipside](https://laroccaconsulting.github.io/freegames/flipside/) | [`games/flipside`](games/flipside) | Pinball: one table with flippers, slingshots, pop bumpers, top lanes for a ×5 bonus, drop targets, a saucer and an orbit; five missions in turn end in two-ball multiball; ball save, three-ball and one-ball games; touch halves or keys | `flipside.js` (table, ball physics, missions) |
| [Skyguard](https://laroccaconsulting.github.io/freegames/skyguard/) | [`games/skyguard`](games/skyguard) | Tap the sky to burst interceptors and keep missiles off six cities; chain bursts, splitting missiles, faster waves | `skyguard.js` |
| [Stacker](https://laroccaconsulting.github.io/freegames/stacker/) | [`games/stacker`](games/stacker) | Drop sliding blocks into a tower; perfect drops keep it wide, three in a row grow it back | `stacker.js` |
| [Flap](https://laroccaconsulting.github.io/freegames/flap/) | [`games/flap`](games/flap) | Tap to fly through the gaps | `flap.js` |
| [Drift](https://laroccaconsulting.github.io/freegames/drift/) | [`games/drift`](games/drift) | Fly, shoot, dodge the rocks | `drift.js` |
| [Pulse](https://laroccaconsulting.github.io/freegames/pulse/) | [`games/pulse`](games/pulse) | Tap to jump, hold to fly, feel the beat | `engine.js`, `levels.js`, `chunks.js`, `bot.js`/`proof.js` (beatability), `music.js` |
| [Dots and Boxes](https://laroccaconsulting.github.io/freegames/boxes/) | [`games/boxes`](games/boxes) | Close a box, go again | `boxes.js` (rules + chain-aware computer) |
| [Nine Men's Morris](https://laroccaconsulting.github.io/freegames/morris/) | [`games/morris`](games/morris) | Make mills, take pieces | `morris.js` (rules + alpha-beta) |
| [Backgammon](https://laroccaconsulting.github.io/freegames/backgammon/) | [`games/backgammon`](games/backgammon) | Race, hit and bear off against the computer | `engine.js`, `bot.js`, `board.js` |
| [Wand](https://laroccaconsulting.github.io/freegames/wand/) | [`games/wand`](games/wand) | Trace the shape, cast the spell | `recognizer.js`, `glyphs.js`, `levels.js`, `scene.js` |
| [Contraption](https://laroccaconsulting.github.io/freegames/contraption/) | [`games/contraption`](games/contraption) | Build a machine from ramps, levers, belts and gears; real physics, the Great Machine (one long machine built from your own answers, stage by stage), a daily repair, challenge links, 50 levels with sensors, wires and logic gates, a sandbox with clockwork (escape wheel and pendulum), cleated belts and trapdoors, a gallery, a level editor, and machines and levels shared by link, ink-on-paper look for daylight and e-paper screens ([requirements](docs/contraption.md)) | `physics.js` (rigid bodies, gear trains), `machine.js` (parts, rules, runs), `levels.js` (each with a proven solution), `progress.js`, `render.js`/`draw.js` |

## Docs

- [PLAN.md](PLAN.md): principles, roadmap (what's built, what's next), architecture,
  the "Every game has" checklist, and feature notes per game.
- [docs/DEVELOPING.md](docs/DEVELOPING.md): how to work on a game. Covers anatomy, the
  shared `core/` API, recipes, checking changes in a browser, gotchas and shipping.
- [CLAUDE.md](CLAUDE.md): the short rules list for AI sessions.

## Develop

No build step and no runtime dependencies. Plain HTML, CSS and ES modules.

```sh
npm run serve        # http://localhost:8080/games/sort/  (or: python3 -m http.server 8080)
npm test             # rules, hub and checklist tests (node:test)
```

## Add a game

```sh
node scripts/new-game.mjs sudoku "Sudoku"
node scripts/icons.mjs games/sudoku      # after drawing icons/icon.svg
node scripts/build-sw.mjs                # refresh offline cache lists
```

Shared code lives in `template/core/`; `node scripts/sync-core.mjs` copies it into every game.
Then add a card to `site/index.html` and a row to the table above (`tests/docs.test.js` checks).

## Deploy

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`: tests,
service-worker versions, then the hub at the root and each game at `/<folder>/`).

Corridors' optional online play is a small Cloudflare Worker in [`worker/`](worker/README.md), deployed separately with `wrangler`.
