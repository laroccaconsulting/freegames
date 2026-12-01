# The Long Game: difficulty survey

How hard each fight is at each rank, what was changed in the December 2026
survey, and how to check it again. Read with `docs/longgame.md`.

## Where ranks come from

A fight's rank is `act + floor(floor × 0.45)`, plus 1 for an elite and +1 or
+2 for a Level II or III card. So Act 1 fights run rank 1–5 (6–7 for elites
and upgraded cards), Act 3 runs 3–7 (up to 10). Bosses play at 5, 6 and 7 by
act, one rank harder each time round. **Haste** cuts time limits by 30% (it
was 40%; an Act 1 regular, the Ink Hound, has it). Relaxed timers in Settings
give 50% more time on everything.

## The aim

A player who knows the game, on a phone:

| Rank | Wins about | Feels like |
| --- | --- | --- |
| 1–2 | 90% | a warm-up |
| 4–5 | 65–75% | a real fight |
| 7–8 | 40–50% | you need the right card or relic |
| 10 | 25–30% | a stretch, meant to be lost sometimes |

Timed puzzles: the limit is about 1.5–2× a competent solve on a phone, so a
good solve earns 2–3 stars and a slow one still wins.

## Measured: games a script can play

`node scripts/longgame/difficulty.mjs [seeds] [game]` plays these with a
sensible, human-like strategy and prints the win rate by rank.

| Game | Player model | Before (r1 → r10) | After |
| --- | --- | --- | --- |
| Rising Tide | greedy, one move of lookahead, against the beam-search par | 100 100 83 70 37 13 10 3 0 0 | 98 100 85 73 78 57 45 45 30 ~30 |
| Hidden Fleet | checkerboard hunt, then follow hits up (the Medium computer) | 97 77 80 60 47 33 37 23 17 13 | 95 82 88 65 70 58 55 38 25 27 |
| Gambler's Table | the computer's own play | 97 77 77 70 67 50 67 50 37 27 | unchanged |
| Card Peaks | no lookahead, no undo | 50 23 40 33 33 60 60 33 57 53 | unchanged (see below) |

- **Rising Tide was the worst offender.** Par comes from a near-optimal beam
  search, and the slack shrank to par +0 at the top: almost no human wins
  above rank 7. Slack is now 3–4 moves throughout and the largest board is
  14×14. The Foundry boss opens with Rising Tide, so this also softens Act 3.
- **Hidden Fleet** fell off quickly from rank 4. Spare shells are now
  26 → 6 (were 26 → 2).
- **Card Peaks**: every deal can be cleared, and undo is allowed, so a
  careful player wins; rank changes only the clock. Left as it is.

## Modelled: timed puzzles

These can't be played by a script. Limits are set from typical phone solve
times (taps, scrolling and thinking included).

| Game | Before | After | Why |
| --- | --- | --- | --- |
| Minefield | 12×12 at r5 in 2:18, 16×16 at r8 in 3:33 (~0.8s a square) | 10×12 at r5 in 2:44, 14×14 at r8 in 3:49, 16×16 only at r10 (~1.25 → 0.95s a square) | a phone is slower than a mouse, and one mine ends it |
| Minefield fog | numbers vanished completely after 2.5s, on the full-size field | numbers fade to a faint grey after 3s (still readable, colours gone); fields two ranks smaller, 15% more time | the Act 1 boss was a 12×12 memory test; now 9×9, then 10×10, then 12×12 |
| Hidden Picture | 10×10 at r6 in 2:51, 15×15 at r10 in 5:24 | 6×6 at r5, 8×8 at r7–8, 10×10 only at r9–10 in 4:25 (~3 → 2.4s a square) | big nonograms need several minutes on a phone |
| Boss map (Act 1) | 10×10 in 2:50 | 8×8, at least 3:20 | the same, after a hard minefield |
| Fill the Grid | 54 expert blanks in 5:01 at r10; 44 hard in 4:09 at r8 | 46 expert in 8:00 at r10; 40 hard in 6:20 at r8 (8–10s a blank) | hard sudoku blanks take a human 8–10s each |
| Logic Puzzle | limits *fell* within each size (small 2:00 → 1:20) | small 2:30–2:10, medium 4:30–3:45, large 7:00–6:00 | a bigger rank never means less time for the same size |
| Tile Garden | limits fell within each layout (34 tiles in 1:10 at r4) | Quick 2:30–1:50, Pyramid 5:20–4:20, Turtle 9:20–8:40 | finding pairs on a small screen takes 3–4s each |
| Waterworks | 8×8 in ~2:00; wrapped boards got *less* time | ~25% more; wrapped boards 30% more | wrapping makes it harder, not easier |
| Fifteen Tiles | fully shuffled 3×3 in 2:30 | 3:20–4:00 | most people solve an 8-puzzle by feel |

## Looked at, left alone

- **Code Lock**: 7–9 guesses with 3–4 minutes; guesses, not time, are the test.
- **Snake Pit, Flight of Gates, Brick Wall, Rock Field**: skill games; limits
  give 6–7s a target, and losing is the point.
- **Duels** (Four in a Row, Corner Duel, Checkers): the computer's level sets
  the difficulty; 4–5½ minutes is enough for a whole game.
- **Word Ladder, Word Wheel, Mating Net, Gridlock, Potion Rack, Tile Stack,
  Gem Vault, Cluster Burst, Stonemason**: limits already 1.5–2× a steady
  solve. Watch Potion Rack at 10 colours and Gem Vault at 12 swaps.

## Bosses

Boss games are fixed on purpose: you learn them. Preparation makes them
attainable for a player who is weak at one (keys, drilling and practice
offers; see "Bosses" in `docs/longgame.md`). When tuning a boss, check it
both bare and with its key: bare should be a real test at that act's skill,
and with its key a player who struggles with that game should have a fair chance.

## Playtest notes

- **December 2026: "Can't beat the Cartographer."** A perfect fight (every
  phase 3 stars, full health) still cost 35 of 50 HP: 560 HP at ~100 damage
  a phase is two full cycles, and the boss struck back for 7 even on wins.
  Stars were worth 10 chips each, so a 3-star win barely beat a 1-star one.
  Now a 3-star win takes no hit (2 stars a quarter, 1 star half), stars are
  15 chips, and losses hit 1.2× less 0.3× progress. A perfect fight costs
  nothing; one lost phase about 11 HP. Simulator, short run, heat 0, skill
  5/6/7/8: 19/57/87/97% (was 8/37/69/83%); journey skill 7/8: 26/45%.

## Over time

Balance is never finished. Record playtest notes here when retuning, and
keep the curve rising: heat, and bosses that come back harder after you beat
them, should keep a skilled player challenged.

## Checking again

1. `node scripts/longgame/difficulty.mjs 60` for the measured games.
2. Dump every kind's spec by rank (each cartridge's `make` and `describe`)
   and compare limits with the timed table above.
3. Play a run with Relaxed timers off; anything you lose to the clock on a
   good solve is too tight.
