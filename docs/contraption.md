# Contraption — requirements

A physics puzzle game in the spirit of a chain-reaction machine. Each level
gives you an item (a ball, a crate, an egg…), a place it has to reach, and a
small box of parts. You snap the parts onto a pegboard, press Run, and watch
real physics carry (or fail to carry) the item home.

Folder: `games/contraption/`. Name is a plain English word; no other game's
names, characters, art or levels are used.

## 1. Goals

1. **Real physics, simple machines.** Levers transform force and speed about a
   fulcrum, gears change speed and torque by their ratio, chains keep the
   direction, belts carry flat things and let round things roll back.
   Nothing is faked per level: one engine, the same rules everywhere.
2. **Looks great in daylight.** Designed first for reflective, grayscale
   screens (e-paper and "live paper" displays, phones in the sun): black ink
   on white paper, thick strokes, no information carried by colour alone,
   patterns instead of hues, no glow, no blur, no low-contrast greys.
3. **Teach, then combine.** Each chapter introduces one part with levels
   that teach it alone, then levels that need it with the earlier parts.
   The last chapter needs trajectory, force transfer and timing together.
4. **Replayable.** Score from machine time, parts used and tries; three
   stars per level; best results kept; a sandbox.
5. **Every level is winnable, and we prove it.** Each level ships with a
   reference solution, and a test runs it through the engine and checks it
   wins (`tests/contraption.test.js`).
6. The house rules (PLAN.md): offline, installable, no ads/tracking/servers,
   no build step, themes incl. Hallows, achievements, hub card.

## 2. Screens and flow

```
Title ──► Chapters ──► Level card ──► Build ⇄ Run ──► Results ──► next level
  │           │                         ▲      │
  │           └─ Sandbox (unlocked      │      └─ Fail (item lost) ─┐
  │              after chapter 1)       └────────── back to Build ◄─┘
  └─ Continue (straight to the next unsolved level), Parts guide, Settings
```

### 2.1 Title
- Large wordmark "Contraption" drawn in ink, with a small live machine
  running behind it (ball down a ramp, onto a lever, gears turning) that
  loops. It is a real simulation using the same engine.
- Buttons: **Continue** (next unsolved level; "Start" on first visit),
  **Levels**, **Sandbox** (locked until chapter 1 is done), **Parts**
  (guide), **Settings**; trophy button and the way back to the games list.
- Total stars shown (e.g. ★ 41 / 90).

### 2.2 Chapters and levels
- One card per chapter: name, the part it introduces (drawn), its levels as
  numbered tiles with 0–3 stars, and a lock until the previous chapter's
  last level is solved. Within a chapter levels unlock in order
  (the next one opens when the one before it is solved).
- Tile shows the best stars; a small flag marks "flawless" (solved first try).

### 2.3 Level card
- Shown when a level opens: number, name, one-line goal ("Get the ball into
  the cup"), the parts on offer with counts, the targets for stars (parts and
  time), and the best result so far.
- If the level introduces a new part, the card shows the part's explainer
  first (what it does, one sentence of the physics: "A lever trades distance
  for force: the long side moves farther and faster, the short side pushes
  harder").

### 2.4 Build mode
- The board: the level's pegboard (dots at every peg), walls, no-build zones,
  danger zones, the item at its start, the goal, any fixed parts.
- **Tray** along the bottom (side in landscape): one button per part type on
  offer, showing its drawing and how many are left. Parts not yet unlocked
  are not shown.
- **Place**: tap a part in the tray, then tap a peg (or drag from the tray
  onto the board). It snaps to the nearest valid peg; an invalid spot shows
  a dashed outline and a reason ("No building here", "Hits a wall").
- **Select**: tap a placed part. Handles appear:
  - Ramp, conveyor: a handle on each end, snapping to pegs.
  - Lever: a handle on each end; dragging sets that side's length (half-cell
    steps) and the angle (15° steps). The fulcrum stays on its peg.
  - Gear: size toggle (small / large).
  - Motor: direction (clockwise / counter-clockwise) and start delay
    (0–5 s, half-second steps).
  - Chain: tap the first gear, then the second.
  - All: Move (drag the body), Delete, and "fixed" parts show a lock.
- **Stacking**: parts on the same peg turn together (an axle). A motor on a
  gear's peg drives it; a gear on a conveyor drum drives the belt; a lever on
  a driven axle becomes a crank arm.
- **Live readouts**: in a driven train every axle shows its speed relative to
  the motor ("½×", "2×") and the torque factor; a jammed train (gears in a
  loop that disagree) is marked "Jammed".
- Toolbar: **Run**, **Undo**, **Clear** (asks first), **Hint**, level menu
  (restart, level card, levels, settings).
- The last run's item path is drawn as a dotted line (toggle in settings), so
  the player can correct the trajectory.
- Zoom and pan: pinch / wheel to zoom, two-finger or empty-space drag to pan;
  double-tap to fit. Board fits the screen by default.

### 2.5 Run mode
- Everything starts at once (motors honour their delays). Items, levers,
  weights and gears move under the engine at a fixed step (1/120 s).
- HUD: run clock, Stop (back to build, machine unchanged), speed (½×, 1×, 2×).
- **Win**: every item to be delivered has been inside the goal for 0.6 s.
- **Fail** (a "try"): an item touches a danger zone, breaks (fragile items hit
  harder than they can take), leaves the board, or nothing is delivered by
  the level's time limit. The item is marked with a burst; after a beat the
  game returns to build mode with the machine as it was and the tries count
  +1.

### 2.6 Results
- Stars earned, machine time, parts used, tries, score, and whether each was a
  new best. Buttons: Next, Replay, Levels. Chapter complete adds the next
  part's unlock card.

### 2.7 Sandbox
- A large empty board with a ball dropper and a movable goal; every unlocked
  part, unlimited. Items can be added from the tray (ball, crate, weight).
  The machine is saved.

### 2.8 Parts guide
- Every unlocked part with its drawing, what it does, the physics in one or
  two sentences, and a tip. Locked parts show a silhouette.

### 2.9 Settings
- Theme: **Paper** (default, black on white), **Ink** (white on black),
  **Auto**, **Hallows** (seasonal). Sounds. Show last path. Show ratios.
  Reduced motion respected (no camera easing, no particles).

## 3. Parts

| Part | Unlock | Snap | Physics |
|---|---|---|---|
| Ramp | Ch 1 | two pegs (any angle, up to 9 cells) | static plank; items slide or roll |
| Lever | Ch 2 | fulcrum on a peg; arms 0.5–6 cells each, 15° steps (handles or inspector steppers) | rigid bar on the fulcrum; holds its set angle until something moving touches it (engine 2), then turns freely; light, so what lands on it decides the tip |
| Weight | Ch 2 | a peg (sits there until Run) | heavy iron block (dynamic) for counterweights and drops |
| Conveyor | Ch 3 | two drums on pegs (up to 10 cells, any angle) | belt surface moves at drum ω × r; idle unless driven |
| Motor | Ch 3 | a peg (stacks with a drum, gear or lever) | torque falls linearly from stall torque (40) to zero at top speed (1.5 turns/s), solved inside the contact solver; direction; delay |
| Gear (small r=1, medium r=2, large r=3) | Ch 4 | a peg; meshes with a gear whose centre is exactly r₁+r₂ away | ratio −r₁/r₂ (direction flips); behind the board, items pass in front |
| Chain | Ch 5 | between two gears | ratio +r₁/r₂ (same direction), any distance |
| Bouncer | Ch 6 | two pegs | springy pad, restitution 0.9 |

Items (level supplied): **ball** (rolls, rubber), **crate** (flat, rides belts,
tips), **egg** (fragile ball: breaks above an impact speed), **can** (tall,
tips over easily), **steel ball** (heavy).

Level pieces: walls (solid, hatched), cup or zone goal, no-build zones
(light diagonal stripes; parts may not overlap, items fly through),
danger zones (black with white spikes: touching fails), movers (kinematic
platforms, gates and sweepers on a fixed cycle, solid or dangerous),
fixed parts (pre-placed parts the player cannot move).

## 4. Physics engine (`js/physics.js`, pure, no DOM)

- Units: one grid cell = 1 unit; y points down; gravity 40 units/s².
- Fixed step 1/120 s, 10 velocity iterations, warm-started sequential
  impulses with Coulomb friction, restitution with a threshold, Baumgarte
  position correction with slop. Deterministic for a given machine.
- Shapes: rounded convex polygons (circle = 1 vertex + radius, capsule = 2
  vertices + radius, boxes and walls = polygons). Contacts: circle–circle,
  polygon–circle, polygon–polygon (SAT, reference/incident edge clipping, up
  to two points, vertex–vertex regions by segment distance).
- Body kinds: static, kinematic (scripted path), dynamic, and **rotor**.
- **Trains** (the simple-machine core): every axle belongs to a train with a
  single degree of freedom θ. Each axle turns at k·θ̇, where k is found by
  walking gear meshes (k₂ = −k₁·r₁/r₂) and chains/belts (k₂ = k₁·r₁/r₂). A
  loop that disagrees jams the train. A contact impulse J at point p on a
  rotor of ratio k adds k·(p − pivot)×J to the train's generalised momentum;
  a belt adds k·r·(J·t). The train's inertia is Σ k²·I. Motors add torque
  k_m·τ(ω), gravity adds k·(c − pivot)×mg per rotor. So a motor geared down
  lifts what it could not lift directly, and a lever's long arm throws fast.
- Surface velocity on belts drives friction, so a crate on a sloped belt is
  carried (μ > tan θ) while a ball rolls back (rolling needs no friction).
- Fragile items record the largest normal impact speed; above the limit they
  break.
- Events per step: item in goal, item in danger, item out of bounds, broken.

## 5. Levels (`js/levels.js`)

Six chapters of five levels. Each level: size (default 24×16), items, goal,
walls, no-build, danger, movers, fixed parts, parts on offer, star targets
(parts, seconds), time limit, hint, and the reference solution (used by the
test and by the second hint step).

1. **Slopes** (ramp): Downhill, Zigzag, Mind the gap, Over the wall, The long way round.
2. **Levers** (lever, weight): Seesaw, Tipping point, Catapult, Shove, Hammer and anvil.
3. **Belts** (conveyor, motor): Carry it, Which way?, Uphill, Relay, Slide.
4. **Gears** (gear): Remote drive, Heavy haul (direct drive stalls, 2:1 works),
   Gear up (only 3:1 is fast enough), Crank, One motor two belts.
5. **Chains** (chain, motor delay): Long reach, Same way round, Wait for it,
   Crank at a distance, Clockwork.
6. **Timing** (bouncer, movers): Bounce, Ricochet, Sweeper, Going up, The grand machine.

Design note: with only straight ramps, a rolling ball jumps at most about
1.4× the height it fell, and sharp ramp joins absorb most of its speed, so
jumps are short and long throws come from levers, fast belts and bouncers.
Levels were tuned with a search over placements so each has many working
machines, not one knife-edge answer.

## 6. Scoring and progress

- **Stars**: ★ solved; ★★ solved with no more than the target parts;
  ★★★ also within the target time. A hint's ghost part caps the level at ★★.
- **Score** = 1000 + 150 × (parts left in the box) + 40 × (seconds under the
  time limit, to 0.1 s) − 50 × (tries before the win), minimum 100.
- Saved per level: best stars, best score, best time, fewest parts, flawless
  flag, and the player's last machine (so returning to a level restores it).
- Progress, settings and machines live in localStorage under
  `contraption:*`. Nothing leaves the device.

## 7. Achievements (append-only ids)

First run, first solve, flawless (solve a level first try), each chapter
complete, all three stars on a chapter, 30 levels solved, 50 tries (secret:
"Persistence"), a lever throw over 20 cells, a jammed train (secret), a
machine with 15 parts in sandbox, no hints for a whole chapter.

## 8. Visual style (daylight / e-paper)

- Palette tokens only (`ink`, `paper`, `mid`, `faint`), redefined per theme.
  Paper: ink #111, paper #fff, mid #6b6b6b, faint #d8d8d8.
- Stroke 2.5 px at default zoom (scales with zoom, never under 1.5 px).
- Every part distinguished by shape and pattern: walls = 45° hatch,
  no-build = sparse light stripes with dashed edge, danger = solid ink with
  paper spikes, goal = bold dashed outline with a flag, ball = paper with an
  ink seam (rotation visible), crate = planks and a brace, weight = solid ink
  with "kg" in paper, gears = paper teeth, spoked hub; chain = dotted band.
- Front layer (collides) is drawn with heavier ink than the back layer
  (gears, chains, motors), which is lighter so the play path reads first.
- Motion is legible without colour: belts show moving chevrons, motors a
  turning arrow, levers a fulcrum triangle.
- Text and touch targets: at least 44 px targets, 15 px+ text, high contrast.

## 9. Sound
Web Audio only: click on place, ratchet on gear mesh, thud on impacts
(rate-limited, louder for harder hits), motor hum while running, win chime,
fail buzz.

## 10. Non-functional
- 60 fps on a mid phone with ~40 bodies; physics runs at 120 Hz fixed with
  the renderer interpolating nothing (simple and crisp).
- Works at 360×640 portrait up to 2560 wide; the board fits the screen and
  can be zoomed.
- Offline via service worker; installable; no external requests.

## 11. Build plan (work breakdown)

1. Engine: shapes, collision, solver, trains, motors, belts, events + tests.
2. Machine model: parts → bodies/trains, placement rules, validity + tests.
3. Levels with reference solutions; test that each one wins.
4. Renderer: ink style, themes, all parts and level pieces.
5. App: title, chapters, level card, build UI (tray, handles, inspector),
   run HUD, results, sandbox, parts guide, settings, saving.
6. Achievements, sounds, hub card + icon, README/PLAN, offline lists.
7. Headless checks at 390×780 and 1200×900 (tablet), deploy.

## 12. Long-term direction: from puzzles to real machines

Where this goes: the toolkit becomes good enough that players **build
working things** (a clock, a counter, a display, a calculator) from a
small set of parts on a solid engine, and **share them by link**. The
game keeps growing in small, frequent updates: new parts, new chapters, and
featured machines that people made.

The bar is "very few pieces, very deep": every new part has to combine
with the others in ways that are hard to predict. The model is a universal
gate (NAND), not a crate of special-purpose gadgets.

### 12.1 Two ways to compute, both kept

1. **Mechanical logic, from the physics alone.** Marbles, levers, gates,
   ratchets and cams, the way the Digi-Comp toys worked. This is the most
   impressive to watch, but it is slow and fragile, so it needs the engine
   work in 12.4. It lives in puzzle chapters and in show-off sandbox builds.
2. **A signal layer that bridges to the physics.** Parts that sense the
   physical world, discrete wires and gates that compute, and parts that act
   back on the physics. This is how big builds (clocks, displays) stay
   practical. Signals are exact (on/off), so they are also fully
   deterministic.

Both run in the same machine. A ball crossing a beam can start a counter,
and the counter can open a gate that lets the next ball through.

### 12.2 The signal toolkit (planned parts, smallest useful set)

| Part | Kind | What it does |
|---|---|---|
| Wire | link | Carries on/off from an output to inputs. Drawn behind the board, like chains |
| Plate | sensor | On while something presses it (a mass threshold) |
| Beam | sensor | On while something blocks a line between two pegs |
| Switch | actuator | Gates a motor: the motor runs only while its input is on |
| Piston | actuator | Pushes out while on (a kinematic slider with a force limit) |
| NAND | logic | The one universal gate. NOT, AND, OR, XOR and latches are recipes, not parts |
| Delay | logic | Passes its input on after n ticks (0.1 to 5 s). With a NAND this makes an oscillator, which is the heartbeat of a clock |
| Pixel | display and state | A cell that shows black or white. "Set" and "clear" inputs make it a one-bit memory and an output. Black/white is exactly right for e-paper |
| Chip | hierarchy | Wraps a selection into one part with named pins; can be placed many times. Big builds stay readable, and a chip is shared like a machine |

Convenience gates (NOT/AND/OR) can unlock later as shortcuts for NAND
recipes the player has already built in a teaching level, so the core
stays tiny.

**Signal rules (fixed now, so they never break shared machines):**
- Signals update once per physics step (1/120 s), after the physics.
- Every gate has a one-tick delay, so loops are well defined: no glitches,
  no order dependence, and a NOT wired to itself oscillates at a known rate.
- Sensors read the state after the step; actuators apply on the next step.
- The whole state is integers and booleans, with no floats, so it is
  bit-for-bit the same on every device.

### 12.3 Capstone: "build a clock"

There are two clocks, as the final challenges of two late chapters:
- **Mechanical clock.** A pendulum, an escapement (ratchet and pawl) and a
  gear train geared 60:1 and 12:1 to the hands. This needs gears defined
  by **tooth count** (10, 12, 15, 20, 24, 30, 36, 40, 45, 60…), so that
  ratios such as 60:1 = 3·4·5 exist. Today's sizes 1/2/3 only give powers
  of 2 and 3. Pitch radius = teeth / 10, so the existing S/M/L gears are
  exactly 10/20/30 teeth and old saves map across with no change.
- **Digital clock.** A delay oscillator, then counters (pixels used as
  flip-flops), then a 7-segment decoder chip, then a 4-digit pixel
  display. This is the showcase for chips and pixels.

Both are verified by tests the same way levels are: "the minute hand turns
once per 60 turns of the seconds axle", "the display reads 00:01 after
60 s".

### 12.4 Engine work this needs (in order)

1. **A part registry.** Each part type becomes one module with its schema,
   placement rules, physics bodies, signal pins, drawing and inspector
   controls. New parts are then one file each, instead of edits across
   `machine.js`, `draw.js` and `app.js`. Do this before adding any new part.
2. **Versioned machines.** Every saved or shared machine records the
   format version and the engine version. The physics only changes
   behind a version bump, and there are migrations for old formats.
3. **Determinism guard.** A corpus of "golden machines" (every level
   solution plus featured community builds) runs in the tests. Any engine
   change that alters a result fails CI unless it is a deliberate version
   bump. Float physics can differ slightly between browsers (Math.sin/cos),
   so a shared machine's result is always re-checked on the viewer's
   device, never trusted from the link.
4. **Scale.** A spatial-grid broadphase, sleeping for bodies at rest, and
   boards up to about 96×64 with a scrolling camera and a minimap.
   Fast-forward runs headless in a worker. Target: a 300-part clock at
   60 fps on a mid phone.
5. **Mechanical vocabulary.** Tooth-count gears, ratchet and pawl,
   pendulum bob (a weight bolted to a lever), cam, rack and pinion,
   springs, rope and pulley. Each one is added only when a level needs it.

### 12.5 Sharing without a server

No accounts and no servers still holds (PLAN.md principles):
- **A machine in a link.** Parts are packed into bytes (type id, pegs,
  settings), compressed with the browser's CompressionStream and encoded
  as base64url in the fragment: `contraption/#m=…`. A 300-part clock
  should fit in about 2 KB. Opening a link loads the machine (or the
  player-made level) read-only in the sandbox, with "Run" and "Copy to
  my sandbox".
- **Export and import a file** for builds that are too big for a link.
- **Level editor.** Players make their own levels (walls, goal, items,
  parts on offer), and the editor requires a working solution before it
  makes a link, just as our levels do.
- **Featured machines ship with the game.** Players submit a link through
  a GitHub issue. A maintainer (or the agent workflow below) checks that it
  runs, and it lands in an in-game "Gallery" with credit. This is how
  "people share very impressive machines" works with no server, and it
  feeds the regular updates.

### 12.6 Frequent updates, visibly

- A "What's new" card on the title screen after each update (new parts,
  levels, gallery entries), driven by a changelog file in the game folder.
  The service worker already offers "Reload" when a new version is ready.
- Content arrives in small drops: a chapter of 5 levels, one new part with
  its teaching levels, or a handful of gallery machines. Ids stay
  append-only, so progress always carries over.
- A weekly challenge picked by date from a list that ships ahead of time,
  so it works offline: a fixed level with a par in parts and time.
- Later chapters in order: Signals (sensors, wires, switch), Logic
  (NAND to everything), Memory (pixels as bits, counters), Displays
  (chips, 7-segment), Clocks (both capstones), then open-ended "build a…"
  briefs.

## 13. The agent workflow for levels and machines

Chapters 1–6 were tuned with throwaway search scripts. Bigger levels and
machines need that turned into repo tooling with gates that tests enforce,
so that agents (or contributors) can work on many levels in parallel
without lowering quality.

**Tools (`scripts/contraption/`, plain Node, no dependencies). Built:
`sim`, `search`, `centre`, `check`; still to come: `shot` levels and the
builder DSL.**
- `check`: every gate below for one level or all; exits non-zero on a failure.
- `centre`: among a family's winners, the machine with the most slack. Use
  it to choose a level's reference solution.
- `sim`: run a level with a machine headless. Prints the outcome, the
  time, the failure reason and a sampled trace of each item.
- `search`: try a family of placements (written as a JS expression) and
  report the winners, a tally of why the others failed, and the
  solution's **slack** (the share of nearby placements that also win).
- `exploit`: brute-force cheap machines (nothing, one part of each type
  at every peg) and report any that win. A level must not fall to these.
- `shot`: a PNG of a level, a machine, or a moment in a run, through
  `scripts/shot.mjs` with `?level=…&machine=…&t=…`, for visual review.
- `build`: a small builder DSL so machines can be written as code
  (`gear(10, at(4,5))`, `chip('counter4', at(20,8))`). Agents assemble
  big contraptions from tested sub-assemblies and emit ordinary machine
  data.

**Gates every level must pass (in `tests/contraption.test.js`):**
- The reference solution wins within the star targets (true today).
- An empty machine fails (true today).
- Slack (built): at least 25% of the solution's one-step neighbours also
  win (pegs ±1, lever arms ±½, angles ±15°, delays ±½ s where the
  solution waits). Drive pegs (gears, motors, chains) are not nudged: one
  peg off there unhooks the drive, a visible mistake rather than fine
  tuning. A level can lower it with `minSlack`, with a comment saying why.
- No exploit wins (built): no empty machine, and on levels whose parts
  target is above one, no single part of any offered type at any peg.
- Sub-assemblies have their own unit tests (the oscillator period, the
  counter rolling over, a 60:1 train ratio) before a capstone uses them.

**Loop for one level or machine (one agent each, in parallel):**
1. Brief: the concept it teaches, the parts on offer, the target
   difficulty and slack.
2. Draft the geometry, then `search` for solutions and read the failure
   tally to see what the physics actually allows.
3. Reshape until slack and exploit checks pass. Prefer changing the
   level over hunting for knife-edge answers.
4. `shot` the build and the key moments of a run, and check them at
   390×780 and on a 4:3 tablet.
5. Add the level with its solution, run the tests, then open a PR whose
   description has the screenshots and numbers.

A reviewer pass (a second agent) replays the gates, plays the level, and
judges fairness and fun before merge.

## 14. Next steps toward this (in order)

1. ✅ Search and simulate scripts in `scripts/contraption/`; slack and
   exploit gates in the tests; chapter 2 re-tuned (Tipping point now opens
   the chapter, Seesaw comes with its lever built and a stop for the ball).
2. ✅ Part registry (`js/parts/`, one module per part; `parts/index.js`
   lists what a module provides), versioned save format (`js/format.js`,
   with migrations from the first release's bare arrays), and the
   golden-machine corpus (`tests/contraption-golden.json`, written by
   `scripts/contraption/golden.mjs --write` after a deliberate `ENGINE` bump).
3. ✅ Tooth-count gears (10, 15, 20, 25, 30, 40; old S/M/L saves load as
   10/20/30) on two layers: gears mesh within a layer, and a peg holds one
   gear per layer, so compound trains multiply (10→30, 10→40, 15→25 is
   1:20; a test checks it). Chains name the layer at each end. Sandbox is
   48×32; boards too big to touch comfortably start zoomed on the item,
   pan with one finger, and show a tappable minimap.
4. ✅ Machine links (`#m=…`, deflated base64url, about 160 characters for a
   level solution; a 300-part build stays under 4 KB) and save/open file.
   A loaded solution counts as a hint on its level. Still to do: the level
   editor.
5. ✅ "What's new" (`js/changes.js`, shown once to returning players, and
   in Settings) and the Gallery (`js/gallery.js`, each entry tested to
   still work; first entry: a 1:20 compound train). Players send links
   through a prefilled GitHub issue.
6. ✅ (first half) The signal layer: plate, beam and wire, with chapter 7
   "Signals" (Step on it, Break the beam, Chain reaction). There is no
   separate switch part: a wired motor runs only while a wire into it is
   on, and a level can make a fixed motor wait (`switched: true`, drawn with
   a socket). Sensors read the world after each step; motors act on the next
   step.
7. ✅ (first half) Logic: NAND (any number of wires in; one wire is NOT),
   delay (¼–5 s) and pixel (lamp, or toggle: flips on each rising edge, so
   one bit of memory). Gates answer one step late, so loops are well
   defined; at power-up the logic settles with sensors off so the switch-on
   is not counted as an event. Tests cover an oscillator, a binary
   up-counter (toggles chained through NOTs: they flip on falling edges)
   and an SR latch that holds after its set is released. Levels can now
   have a signal goal (a fixed lamp blinks N times, or stays lit N s).
   Chapter 8 "Logic": Upside down, Heartbeat, Remember. The Gallery has a
   4-bit binary counter on the Workbench (an item-free board). Chapter 9
   "Memory": Count to two, Count to three (signal goals can require the
   lamp to stay dark until a time, so lighting on the wrong count fails).
7. ✅ Chips (`js/parts/chip.js`): Make a chip (sandbox menu) wraps the
   logic parts in a box; wires crossing it become input pins (left) and
   output pins (right). The definition travels inside the part (saves and
   links carry it) and a library keeps up to 30 for the tray. At run time a
   chip is unpacked into its gates, so it behaves exactly like them (tested
   with a wrapped NOT and a wrapped 2-bit counter).
   Managing chips (`js/chips.js`): Unwrap on a selected chip puts its gates
   and wires back on the board, at the spots they were wrapped from (`at`
   in the definition) or, for chips without that, in columns by depth from
   the inputs, packed tighter if space is short, on free pegs nearby. Wires
   to its pins move to the gates behind them. Keep saves a chip from the
   board (a Gallery one) to My chips; the My chips sheet places, renames
   (names stay unique) and deletes. Make a chip and the Chip tile are in
   the sandbox once logic is open, and in every Gallery machine. Tested:
   every chip in every Gallery machine unwraps and the machine still
   passes its check.
8. ✅ Digital clock (`js/clock.js`, in the Gallery): a NAND-and-delay
   heartbeat, four counter chips (toggles in a ripple chain; a NAND spots
   10 or 6 and drives every bit's new clear pin) and four 7-segment decoder
   chips (21 NANDs each: one per digit pattern, one per segment) lighting
   3×5 pixel digits; 138 parts. The test reads the display after every
   beat for two minutes, rollovers included. A beat is 121/120 s: whole
   steps cannot make exactly one second.
9. ✅ Level editor (`js/editor.js` model, tested; "Make a level" on the
   title screen once chapter 1 is done): walls, no-build and spike zones by
   dragging, cup and items by tapping, an eraser, undo; Level settings for
   name, goal and parts on offer. "Try it" plays the draft; the first win
   stores the solution and sets the targets (its parts; its time + 20%),
   and any edit un-solves it. Solved levels share as #lv= links; on opening,
   the maker's solution is re-run and a level whose solution fails here is
   flagged.
10. ✅ Pendulum clock (Gallery): a 5¾-cell rod on a free peg, set going by
   a ball resting on its tip, swings through a beam about once a second
   (beams now see levers as well as items); the beam drives the same
   counter and display chips as the digital clock. Tested: right reading
   after every swing for 75 s, within 3% of real time. A geared
   escapement clock is still open: it needs toothed contact shapes the
   engine does not have yet.
11. ✅ Every chapter has five levels. New: Ride along (Signals: a beam is
   only on while the crate is in it, so stretch it along the belt), One,
   not both (Logic: exclusive or from four NANDs), Keep it going, Set and
   reset and Count to four (Memory: a toggle drives a motor; a toggle's
   clear pin; three toggles count to four). Signal goals can now ask the
   lamp to light, then go dark and stay dark (`darkHold`).
12. ✅ A fresh look: each board is a sheet of paper on a cutting-mat grid
   with a hard ink shadow; buttons, cards and tiles have solid ink shadows.
13. ✅ Editor, part two: a Lamp tool (the goal becomes a lamp: stay lit,
   blink N times, or light then go dark, with an optional "dark until";
   items are all helpers), movers (drag for a slider between two points,
   tap for a spinning arm; a settings dialog picks platform, gate, block
   or arm, period or speed, waits, start offset and spikes; at most four),
   and Machine (the ordinary build tools with every part; Done makes them
   the level's fixed parts, and a fixed motor can be set to wait for a
   signal). Level settings has a time limit. All of it is in level links;
   lists from a link are capped to what the editor makes.
14. ✅ Clockwork: a real anchor escapement. Teeth are rotor bodies (one
   convex triangle each) on the escape wheel's axle, so they touch the
   pendulum's two pallets (rotors on another train) through the ordinary
   contact solver; masks keep teeth and pallets touching only each other.
   The geometry (`js/escapement.js`) puts the pendulum's peg 3 pegs above
   the wheel with pallets at ±45° from the top, so each pallet moves
   radially in and out of the teeth; tooth depth, pallet depth, lift and
   width came from a random search scored on a steady swing and one tooth
   per swing, then checked for slack. The wheel's drive is a gentle
   spring (a motor with low stall torque and light damping); a pendulum
   train is never held and starts with a small push. A 4-cell rod beats
   about once a second (59.5 s a turn: about 1% fast), and the swing
   settles rather than dying away (checked for 30 minutes with the full
   train). New parts: Escape wheel, Pendulum, Dial (a hand showing its
   peg's turn); in the sandbox from the Memory chapter. Gallery:
   Clockwork, with gears 15:25, 10:30, 10:40, 10:30 (60:1) to the minute
   hand and a 1:1 chain plus 10:40, 10:30 (12:1) to the hour hand. Two
   layers of gears cannot hold six stages in a row: a big gear always
   fouls the next peg's small one, hence the chain.
15. ✅ Going up. Cleats (an option on the conveyor): kinematic ribs that
   ride the belt loop, placed each step from the drum's turn, so they
   push items with the belt (they do not load the motor). Geared down
   2:1 or 3:1 they carry balls up slopes to 70°; a smooth belt cannot
   (a ball rolls back). A notched lift wheel was tried first and dropped:
   wherever the feed meets the paddles, a paddle can pin a waiting ball
   against the mouth and stall the train. One belt cannot make a closed
   marble loop (the ball tips off over the top to the far side, and the
   way back would cross the belt), so the showpieces are chains.
   Trapdoor: a flap on a latched train (jammed until a signal reaches its
   hinge, then free for good); it may carry an item from the start.
   Gallery: Trapdoor catapult, Escalator, The long way round (zigzag,
   beam and toggle starting the escalator, beam opening the trapdoor,
   steel on a catapult, crate into a high cup; 12.5 s). Each was built by
   running the physics and putting shelves and cups where things land;
   the Gallery test runs every machine on its own board. Gallery
   machines open fitted to the screen, however small.
16. ✅ Endless loops. The Scoop (a cleated belt's option): a fixed trough
   round the a-end drum from the return side round to the carrying side,
   like a bucket elevator's boot, so the way back passes under the belt.
   Shaped as a spiral (2.4 at the mouth, 1.6 round the drum) with a funnel
   lip: a ball waiting its turn sits out of the cleats' reach, which is
   what made two balls jam; a return ramp that touches the belt wedges the
   ball, so it must stop short. Gallery: Marble machine, two balls (three
   jam the scoop: that is the one-at-a-time gate's job) and a 4-bit lap
   counter; tested for 3 minutes, checked for 10 (124 laps).
17. ✅ The Gate: two kinematic pins one ball apart that pop up through a
   track. No signal: front up, back down. Signal: front down, back up. So
   one ball per signal, however long it lasts; once opened it stays open
   0.4 s, so a ball flashing through a beam is enough (a shorter pulse let
   the pins half-move and deadlocked the queue). The back pin sits a
   little upstream of where two queued balls touch (gap 1.0, balls 0.8):
   a pin rising exactly at the contact wedges both balls up. Parts that
   follow a signal every step use a `follow(run, part, on)` hook. The
   Marble machine now runs five balls: the beam at the top both releases
   the next ball and counts the lap, so only one ball is ever in the
   scoop; checked for 10 minutes.
18. ✅ Chapter 10, Machines: Hold that thought (trapdoor and beam; a
   mover guards the throw for three seconds, so dropping at once fails),
   Up the down slope (cleats and gearing: a smooth belt and a direct
   motor both fail), Back under (the scoop), Metronome (5 blinks in 3.5 s:
   a 3-cell rod wins, the standard 4 fails) and The long way round (the
   Gallery chain, built by the player; a mover guards against dropping
   the steel at once). The gate has no level: one pass of balls through a
   scoop does not crowd it (that takes minutes of looping), so it stays a
   sandbox and Gallery part. "Stopped short" now waits until every item
   is still, helpers included.
19. ✅ Curve (an arc between two pegs, bend in half cells; built from 12
   straight pieces, a convex outline for the placement rules; a quarter-
   pipe turns a straight drop into a roll about three times faster
   across than a straight ramp) and Pusher (a Scotch yoke: a kinematic
   paddle placed from its peg's turn, like cleats, so it never stalls;
   it only reaches what is within its stroke). Gallery: Kick and curve.
20. ✅ Spring (a kinematic plunger: out at 10/15/21 cells a second by power,
   holds, re-cocks; fires on each rising signal, or unwired at its delay;
   power 3 throws a ball about 9 cells up) and Winch (a kinematic bucket
   whose rope length follows its peg's turn; at the top it tips over its
   pouring lip, like a skip, onto a built-in chute beside its path: tipped
   about the rope instead, the ball went back down the far side). Rope
   with real tension (a pulley and a counterweight) still needs a
   constraint the engine does not have. Gallery: Winch.
21. ✅ Polish: the view follows the action on boards bigger than the
   screen (the item still to deliver, else the fastest; only when it
   leaves the middle 40%, eased; dragging stops it), and Replay re-runs
   the machine at half speed without counting (deterministic, so it is the
   same run). Performance: physics runs 125–980 times faster than real time
   here for every Gallery machine; drawing at a 6x CPU slowdown gives
   18–27 frames a second (Clockwork, with its gear teeth and dial ticks,
   is the slowest) while machine time keeps up with real time.
22. ✅ The Gallery pipeline: each showpiece is a module in js/machines/
   (board, parts, note, and a check: seconds, watch(run, s) each step,
   verify(run, s) → null or why not), listed in machines/index.js and
   appended to the Gallery. kit.js has the common pieces (an item resting
   on a ramp, a heartbeat, a counter-and-decoder digit, edge counting).
   scripts/contraption/bench.mjs runs one headless (placement, outcome,
   item paths, where things land, signal timelines); gallery-shot.mjs
   screenshots one in the real game. The test runs every check. First
   batch: Lap counter, Gearbox, Pendulum wave, Traffic lights, Ball
   dispenser, Spring shot, Belt relay, Alarm clock. Dropped for now: a
   weight sorter (the counterweight sits in the path of the balls that
   should roll across the balance). Second batch: Race timer (a toggle
   set and cleared by two beams gates a tenth-second heartbeat; the
   heartbeat's half beat is the delay plus two gate steps, so 4/120 s
   gives 0.05), Adder (a full-adder chip of 15 NANDs, each input through a
   two-NOT buffer because a chip input feeds one gate), Breakfast machine
   (three proven stages chained) and Cuckoo clock (the arm on the slow
   shaft must be balanced: a 3-cell arm out to one side weighs twenty
   times the escape spring's torque and jams the escapement).
   The Gallery became a screen with shelves (categories) and cards with a
   drawing of each machine, framed on its parts. Third batch: Binary clock,
   Egg drop (a downhill cleated belt: any 7-cell track would land the egg
   at three times its breaking speed), Stepping escalator (a toggle
   cleared by its own delay stretches each beam flash into a 0.3 s motor
   pulse), Pinball and Juggler (a beam just above a spring fires it at the
   falling ball; with power 2 each kick gives back what the fall took).
   Not built: a ball counter (the dispenser's queue holds four balls) and
   a spring volley (springs fire straight, so nothing reverses the ball's
   sideways motion). A seesaw cascade needed a game change, since anything
   resting on a lever woke it: a lever can now be **latched**, held until
   something hits it at more than 1.5 cells a second (`LATCH` in
   machine.js; a resting or settling item never does). A latched lever,
   like a trapdoor, may start with an item on it, and draws a solid catch
   in its fulcrum while it holds. Seesaw cascade: four latched seesaws,
   each tipping onto a stop so its ball rolls off onto the next.
8. More mechanical parts as levels call for them: ratchet, pendulum,
   cam, springs, rope and pulley.

## 15. The Great Machine: hook, connection and replay (plan)

A fresh review (fun 6/10, replayability 4/10, education 7/10) found the
puzzles reward one exact answer (38 of 50 levels give exactly the parts the
answer needs), levels are isolated rooms, a shared link spoils the level it
holds, and failures say *that* something failed but not *why*. The fix keeps
every existing level and turns the game into three connected places:

- **The Workshop** (the 50 levels as they are, renamed from Levels): short
  lessons, one idea each, with stars. Each lesson ends with a "What you
  learned" card naming the principle (inclined plane, mechanical
  advantage, gear ratio, NAND…). Lessons unlock parts, as now.
- **The Great Machine** (the main game): one long machine through ten
  rooms (kitchen, workshop, clock tower…) that ends by doing something
  silly and visible. Each stage is a gap in it, needing parts from a
  Workshop chapter ("Needs gears: learn them in the Workshop"), with spare
  parts and any answer that works. The player's own answers are installed
  in the machine. Stages hand off through a fixed hopper and gate (parts
  that exist), so each stage starts the same however the last one ended.
  Finishing a room runs the whole room end to end with the camera on the
  ball; the full machine runs all ten. Scoring adds flair (parts used,
  air time, a long chain), so a showy answer is celebrated, not punished.
- **The Gallery** (as now) plus **Repair job of the day**: a verified
  Gallery machine with one to three parts taken out by a seed from the
  date; its own `verify` checks the repair. Daily play with no new content
  and no server.

Hooks that tie them together:

- **Challenge links**: sharing a solution sends a challenge, not a spoiler.
  The link opens straight into watching the sender's machine run, then
  "Your turn" with their parts hidden and their numbers as the bar; the
  result compares the two and offers "Send it back".
- **The first minute**: the game opens on a machine mid-run; the first
  lesson is a repair (a long chain reaction stopped at one gap).
- **Failure that teaches**: where it went wrong, one line of physics,
  and an empty board's run is not a try. Signals can be probed in a run.

Phases (each shipped on its own):

1. ✅ Quick wins: achievement targets (50 levels, 150 stars), the goal and
   star targets above the board on a tall screen, an empty run is not a
   try, "What you learned" cards (`js/lessons.js`).
2. ✅ Hooks: challenge links (`js/challenge.js`; the run is shown with the
   parts hidden, the bar sits in the goal strip, the result compares and
   offers Send it back), Daily repair (`js/repair.js`: 15 Gallery machines
   that deliver, a stride through them by date, each job checked broken
   and fixable by running it), and a first repair before level 1
   (`js/prologue.js`: four latched seesaws, one missing ramp).
3. ✅ Great Machine prototype (`js/great.js`): room 1, The workshop floor,
   four 16×12 stages (Stairs, Over the wall, Catch and tip, Back under).
   Built as a column, not a strip: on a phone the stages stack down the
   page joined by pipes, and the ball falls from each exit into the next.
   Every stage starts the same way (the ball rolling off a fixed ramp at
   the top left), so instead of hoppers the room run simply runs each
   installed stage in turn in its own card, and the page follows the ball;
   fair and deterministic with no engine change. A won stage stores the
   winning machine as `installed:<id>`. Stage cards say which Workshop
   chapter teaches a part the player has not met. Play-test before going on.
4. ✅ Rooms 2–10 (each opening when the last is finished, built to §16);
   each stage names the Levels chapter for parts the player has not met.
   Still to do: flair scoring. Room finales are ink drawings
   (`js/finales.js`) with one moving part each, animated when the room
   finishes; faint until the room is built.
5. Education depth: failure explanations, signal probes, stepping-stone
   Memory lessons, "Try this" experiments on Gallery machines.

## 16. Difficulty: how the Great Machine ramps

Sources, and what each one says that we use:

- **Flow** (Csikszentmihalyi; Jenova Chen, *Flow in Games*, 2006, and
  "Flow in Games (and Everything Else)", CACM 2007): challenge above skill
  makes anxiety, below it boredom; players need some control over the
  challenge to stay in their own flow zone.
- **Four-step stage design** (Koichi Hayashida on *Super Mario 3D World*,
  after kishōtenketsu; Game Maker's Toolkit, 2015): each stage takes one
  idea through introduction, development, a twist, and a conclusion.
- **Choice, novelty and suspense** (Lomas, Koedinger et al., "Is
  Difficulty Overrated?", CHI 2017, 20,000+ sessions): moderate difficulty
  motivates when players choose it, but when difficulty is assigned the
  easiest is most motivating; moderate novelty works best. Their advice:
  early play should minimise difficulty and offer moderate novelty.
- **Smooth curves** (Sarkar and Cooper, "Transforming Game Difficulty
  Curves using Function Composition", CHI 2019, about 400 players of the
  puzzle game *Paradox*): players stayed longer on a smoothly rising
  curve than on one held at easy.
- **Pacing** (Valve on *Portal*): each chamber teaches one key aspect of a
  mechanic while still challenging; playtesters tired of many complex
  chambers in a row. Schell's *Art of Game Design* describes the same need
  as tension and release.
- **Open-ended solutions** (Zachtronics, *SpaceChem* and *Opus Magnum*):
  a first working solution is easy; the lasting fun is improving it and
  comparing with others.
- Background: Linehan et al., "Learning curves: analysing pace and
  challenge in four successful puzzle games" (CHI PLAY 2014: *Portal*,
  *Portal 2*, *Braid*, *Lemmings*) measured pace with behaviour-analysis
  metrics; its full text was not reachable when this was written, so no
  claim here rests on it.

The rules that follow (the tests check the ones marked ✓):

1. ✓ **One new idea per room**, named in `idea`, and the introduce stage
   uses only it and ideas from earlier rooms. The idea may be offered or
   built in for the player to work with (a fixed motor to lay a belt from,
   a fixed NAND to wire into), which keeps the first answer to one part.
2. ✓ **Four beats per room, in order**: introduce (the idea alone, easy),
   develop (the idea pushed further), twist (the idea used an unexpected
   way), payoff (a showier stage that is not harder: a victory lap).
3. ✓ **Sawtooth, not a straight climb**: a room's introduce stage needs no
   more parts than the last room's payoff; difficulty rises within a room
   and relaxes at the start of the next.
4. ✓ **Spare parts and any answer**: every stage offers more parts than
   its reference needs, so the first working machine comes easily (flow,
   Zachtronics); stars and challenge links are the optional, chosen
   difficulty (Lomas: chosen difficulty motivates).
5. **Gentle start**: room 1 is ramps only and every stage has a one- or
   two-part answer (Lomas: minimise early difficulty).
6. **Novelty in moderation**: a new part arrives at most once per room,
   and a stage that needs a part the player has not met says which Levels
   chapter teaches it.
7. **Verified by search before it ships**: a stage must fail empty and
   have several distinct answers found by `scripts`-style search (the
   reference is only one of them).

Room 1, The workshop floor (ramps): Stairs (introduce), Over the wall
(develop), Back under (twist: the ball turns round), Switchback (payoff:
the longest path, one or two ramps).

Room 2, The seesaw shop (levers), opens when room 1 is finished: Catch and
tip (introduce), Two tips (develop: the search found twelve answers that
need both levers, so the stage asks for what it says), Turnaround (twist:
no ramps, a lever sends the ball backwards), Cascade (payoff: one lever
drops the ball onto two latched seesaws with balls waiting; over 200
one-lever answers, so it is a victory lap). A latched lever as a bridge
was tried for the twist and dropped: a ball rolling onto a lever's end
counts as a hit, so a latch only holds what starts the run resting on it.

Room 3, The conveyor line (belts and motors, one idea since a belt needs
a motor), opens when room 2 is finished: Carry it (introduce: the motor
is fixed in place so the answer is one part, keeping the sawtooth; a level
smooth belt over spikes), Lift (develop: 206 answers, every one cleated,
so the stage teaches cleats), Backwards (twist: 56 answers, all with the
motor reversed), Escalator (payoff: the lift and chutes are built, the
player adds the motor; either drum works, turning the right way).

Room 4, The gear room (gears): Remote drive (introduce: one gear links a
fixed motor to the belt), Gear up (develop: the motor is fixed 3 cells
below the drum, so the pair must add to 30 teeth; only 20 on the motor
and 10 on the drum throws far enough, 1:1 and 1:2 fall short), Same way
round (twist: an idler between two fixed gears), Gear train (payoff: one
gear on the motor sets a whole train spinning). Gears mesh only at exact
spacings, so gear stages have few, exact answers by nature; rule 7's
"several answers" is relaxed for them, and the spare gear is still there
to experiment with.

Room 5, The chain shop (chains): Long reach (introduce: one chain from a
corner motor to the belt), Two belts (develop: one chain alone leaves the
ball stuck on the other belt), Flip it (twist: the motor turns the wrong
way and a chain keeps direction, so a chain alone fails; a meshed gear
reverses it, then a chain carries it), Chain lift (payoff: one chain from
the corner motor drives the cleated lift).

Room 6, The bounce house (bouncers): a bounce gives back about 85% of the
speed, so a ball rises to roughly 70% of its drop; walls and shelves are
set below that. Spring (introduce: 40 one-bouncer answers over a low
wall), Double bounce (develop: over a post, then under a roof; each
bouncer alone fails), Up and over (twist: bouncers lift, two quick
bounces step the ball up to a shelf; each alone fails), Bounce house
(payoff: two fixed pads hop the ball home; the winning ball touches all
three pads).

Room 7, The signal box (beams, plates and wires: one idea, sensing): a
motor that waits runs only while its signal is on, and here the ball
itself must be delivered, so the stages lean on one-shot trapdoors and on
things that stay put. Trapdoor (introduce: one wire from a fixed beam to
a trapdoor's hinge; the flap blocked against any wall in its swing, so the
goal is an open pocket whose right side the hanging flap and a low wall
close), Switch it on (develop: beam and wire start a waiting belt; any
nudge sets the ball rolling, 195 beam placements work), Hand-off (twist:
the ball cannot hold a switch, so it opens a trapdoor that drops a crate
on a plate, and the crate holds the belt on; each wire alone fails),
Relay (payoff: two waiting belts, the first already wired; one wire wakes
the second as the ball arrives).

Room 8, The logic lab (NAND and delay): logic is about signals, so these
stages have lamp goals (`signalGoal`) rather than a cup; the ball is the
input, coming home to a pocket watched by a vertical beam (a plate
flickers as the ball settles, and the flicker counted as blinks). Upside
down (introduce: NOT, one wire from the beam into a NAND already wired to
the lamp), Heartbeat (develop: a NAND fed back through a delay blinks;
without the loop it blinks once), Blink when home (twist: the clock ticks
from the start; the beam holds it still until the ball is home, and a
second NAND turns the held-on output dark), Light show (payoff: all built
but the start wire). An AND stage was tried and dropped: balls that come
to rest only ever switch inputs on, so AND and the later input alone light
at the same moment, and nothing tells them apart.

Room 9, The memory room (toggle pixels): the ball now passes two sensors,
a vertical beam just after the way in (on 0.66 to 0.82 s) and the home
beam (on from 1.05 s). Remember (introduce: no pocket, so only the flash
can light the toggle), Set and reset (develop: the flash sets it, home
clears it through the toggle's second pin), Lights out (twist: memory then
NOT; a NAND alone relights when the flash ends), Night shift (payoff: the
toggle keeps a waiting belt running for the ball; a plain wire from the
beam also works, slowly, at 6.3 s against 3 s). Counting was tried and
dropped: two events from two different sensors make "count to two" the
same as "the second sensor", and one ball passes each sensor once.

Room 10, The grand hall (curves and springs): Bend (introduce: 227 curve
answers over spikes and a post), Up on the shelf (develop: keep the
ball's height to land in a cup on a shelf; 72 answers), Spring (twist: a
spring waiting a second throws the ball out of a pit, over a tall wall;
the plunger catches the ball just as it arrives), Curtain call (payoff:
that spring is built in, and one of 426 curves catches the ball as it
comes down). With every room built, "Run the whole machine" plays all ten
rooms from top to bottom; finishing it earns the achievement The Great
Machine.

Phase 4 is done: ten rooms, forty stages.

### 15.1 One machine, not forty puzzles (room 1 first)

Play-testing found the rooms did not fit together: every stage had its own
ball at the top left, exits did not line up with entries, the pipes were
decoration, and the lamp rooms had no exit at all. Room 1 is the trial of
the fix (`linked: true`):

- **Exit over entry.** Stages zig-zag down the room like a marble run:
  `mirrorStage` draws a stage right to left (entry ramp, walls, goal, parts
  and reference all mirrored), so each exit cup sits within a cell of the
  next stage's way in. Over the wall is mirrored, under a new id
  (`gm-floor-2r`; its old installs do not fit the new board), and still
  has 89 one-ramp answers. A test checks every linked room.
- **Pipes where the ball goes.** Each pipe is a tube drawn from the exit
  cup above to the way in below (`exitX`, `entryX`), and the last one runs
  to the room's finale.
- **One ball.** Running the room, every stage waits empty; when a stage
  delivers, its ball drops out of the cup, runs down the pipe, and only
  then appears at the next stage's way in. Each stage still starts the
  same way, so puzzles stay fair and the run is the same every time.

If this reads as one machine in play, rooms 2–10 follow: re-lay their
stages to zig-zag, re-verify each, give the lamp rooms a real exit (the
logic decides when a trapdoor or gate lets the ball through), and chain
the last exit of each room into the first entry of the next.
### 15.2 Harder, and linked all the way (rooms 2–10)

Play-testing found the Great Machine too easy: almost every stage was one
or two parts added to a machine already built, goals named the answer,
and difficulty reset to one part in every room. The research behind §16
was misapplied: "keep early play easy" (Lomas) is about the first minutes,
not every room, and a curve that never rises loses players (Sarkar and
Cooper). The fixes, room by room, with each room also linked (§15.1):

- **A rising floor.** The fewest parts an answer needs, by room: the first
  stage 1,1,2,2,2,2,2,2,2,2; the develop and twist stages
  1,2,2,3,3,3,3,3,4,4; the finale at least the first stage's. Still a
  sawtooth (each room starts easier than it ended), around a rising line.
- **You build the machine.** Parts I had built in are now the player's.
- **Every part counts.** Take any one part out of the reference answer
  and it fails (tested), so no stage is solved by a part that does
  nothing.
- **Few answers, not hundreds.** `scripts/contraption/stage-lab.mjs`
  reports, for a stage, empty, reference, whether every part is needed,
  and single-part answers from a sweep; stages past the first have none.
- **Goals say what, not how;** the how is in the hint.
- **Linking is automatic.** Stages are written entering at the top left;
  in a linked room `linkRooms` mirrors a stage when the ball arrives from
  the right, and a linked room's last exit feeds the next one's first way
  in (tested). Rooms not yet rebuilt keep their old boards and ids.

Room 2, The seesaw shop (new ids `gm2-seesaw-*`): Catch and tip (1 lever),
Two tips (2), Turnaround (2: the ball lands on a no-build patch, so it is
caught high and turned down under the shelf; the search found only a
couple of two-lever answers and no single ones), Cascade (3: you set two
latched seesaws under balls hanging in the air; spikes on the second
seesaw's stop mean it cannot be skipped).
Room 3, The conveyor line (`gm2-belts-*`): Carry it (belt and motor, no
motor set up), Lift (2), Backwards (the cup is up on a ledge under the way
in, with no building above the cup's height: an unpowered belt is only a
ramp and cannot lift; the search found 8 answers, each a short cleated belt
flicking the ball up), Escalator (the player builds the cleated lift and
its motor; the top ramp was not needed, the lift throws the ball on).
Room 4, The gear room (`gm2-gears-*`): Remote drive (2: both gears),
Gear up (3: the belt too; no building low on either side of the motor's
column, or an unpowered belt rolls the ball far enough), Same way round
(3: all three gears), Gear train (3: rebuilt so the cup is at the far
side; a cleated belt climbing to the right, so it does nothing unless
driven, and a train of three gears up to a motor in the corner).
Room 5, The chain shop (`gm2-chains-*`): the player fits the gears the
chains run on. Long reach (2: motor gear and chain), Two belts (4: two
gears, two chains), Flip it (3: motor gear, reversing gear, chain), Chain
lift (3: both gears and the chain).
Room 6, The bounce house (`gm2-bounce-*`): bounces are hard by precision
rather than part count, so this room's develop and twist minimum is 2
(the test table notes it): a sampler found about 10 winning pairs in
3,300 valid placements for Up and over, and 3 in 3,000 for The pit. Double
bounce (2, now the first stage), Up and over (2), The pit (2: a no-build
pit where the ball falls, so a ramp aims it onto a bouncer; mixes rooms 1
and 6), Bounce house (3: the player builds all three pads, and can only
build in three narrow gaps, made with `onlyBuildIn`; a low roof was tried
and made it unsolvable). Forcing three bouncers by layout was tried and
dropped: two well-placed pads always found a way.
Room 7, The signal box (`gm2-signals-*`): Trapdoor (2: the pocket moved
to the far end, with a built-in ramp to it; a beam across the pocket,
wired to the hinge, lets the ball through), Switch it on (3: the belt
too; the waiting motor stays fixed, since a motor the player places with
no wire into it simply runs), Hand-off (3: the plate too; the idle belt
has cleats, or a plate used as a deflector rolled the ball along it),
Relay (2: the second beam and its wire; its second belt has cleats). A
"ride back" finale (a waiting belt carrying the ball back left, with a beam
along the whole ride) was tried and dropped: an unpowered belt is a ramp,
and every layout that blocked ramp answers also blocked the real one.
Room 8, The logic lab (`gm2-logic-*`): the lamp stages get an exit. A
built-in chute rolls the ball into a pocket at the far side, which is the
exit (`exitAt`), with a beam there seeing it home (on from about 1.8 s);
the logic sits up top, clear of the chute. Upside down (2: both wires),
Heartbeat (4), Blink when home (4), Light show (3: the clock's loop and
the start wire).
Room 9, The memory room (`gm2-memory-*`): the same chute and far pocket
as room 8. Remember (3: toggle and two wires to a fixed lamp), Set and
reset (4: toggle, set, clear and lamp wires), Lights out (5: toggle,
NAND, three wires; no beam in the pocket, so the home signal cannot be
inverted instead), Night shift (3: toggle and two wires; the time limit is
5 s, since a plain pulse wire also gets there, at 6.3 s).Room 10, The grand finale (`gm2-grand-*`): a pit with a spiked floor and
the cup over a wall on the far side. Spring and catch (2: a delayed spring
and a curve; no building in the top corner, where a sideways spring could
blast the ball straight over), Signal spring (4: beam, wire, spring and
curve; the spring has no delay, so it must be triggered), Grand lift (5:
cleated lift, two gears, chain and curve; no-build patches around the
ball's fall stop a single curve from flicking it under the wall), Curtain
call (2: the beam and wire are fixed, you place the spring and curve).
