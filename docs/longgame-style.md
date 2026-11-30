# The Long Game: look and feel

The Long Game should feel like sitting down at a game table, not like
reading a web page. This is the style every screen follows. When adding a
screen, a world or an enemy, start here.

## The idea: a storybook played on a table

A run is a tabletop adventure: a dark wood table at night lit by a
candle, with parchment, playing cards, wax seals and gold leaf on it. The
words read like an old storybook. Nothing looks like a form, a list or a
settings page during play.

Touchstones: illuminated manuscripts and tarot (frames, drop capitals,
gold), classic deck-builders (a hand of cards, chips × mult tallies),
board games (a map you trace with a pawn, tokens, coins).

## Layout: one table, three bands

Every screen in a run uses the same frame, so the player always knows
where to look.

```
┌───────────────────────────────┐
│ HUD   ♥ health bar   ◉ coins  ▤ deck │  always the same, always on top
│       relics in a row               │
├───────────────────────────────┤
│                               │
│        THE SCENE              │  what's happening: the map, a foe,
│        (one focus)            │  a shop counter, a campfire
│                               │
├───────────────────────────────┤
│  “Choose a card to play”      │  the prompt: one line, what to do now
│  [        PLAY        ]       │  the action: one big button, or none
└───────────────────────────────┘
```

- **The scene never scrolls** on a phone (the map and long lists inside a
  scene may). If it doesn't fit, it's doing too much.
- **The prompt always says what to do next**, in a few words, as an
  instruction: “Choose your path”, “Pick a card, then play it”,
  “Take a relic, or move on”.
- **One primary action** per moment. Secondary actions are smaller and
  sit beside it, never above it.
- The title screen is the one exception: no HUD numbers, no dock. It is a
  painted night scene of the whole journey (`js/title-paint.js`, painted on a canvas: the Foundry's
  chimneys, the Library's lantern-lit dome, the Vale's tower, a gold road
  through all three, fog and fireflies), the logotype in gold with a slow
  light sweep, a fan of game cards drifting under it, and the menu on a
  carved panel with one glowing main action.

## Colour

Tokens live at the top of `games/longgame/app.css`; every theme
redefines the same ones.

| Token | Role | Night (dark) |
|---|---|---|
| `--table` | the table, behind everything | deep ink-brown |
| `--parch` | parchment: panels, the map, card faces | warm cream |
| `--ink` | text on parchment | dark brown-black |
| `--gold` | trim, titles, coins, selected | old gold |
| `--blood` | health, damage, danger | crimson |
| `--chip` | chips in a tally | lapis blue |
| `--mult` | mult in a tally | crimson red |
| `--good` | heals, wins | verdigris green |

Attributes have fixed colours, used on card frames: Logic lapis, Reflex
ember, Strategy violet, Lore teal, Craft brass, Fortune rose.

The **light** theme is the same table by day (lighter oak, brighter
parchment); **dark** is night; seasonal looks recolour the same
tokens: Hallows in plum and candle gold; Christmas (`data-season='christmas'`)
in pine green and holly red, with snowfall over the table (`.table::before`),
holly on ribbons and `.ts-xmas` decorations in the title scene. Never introduce a colour outside the tokens.

## Type

- **Cinzel** (bundled, OFL) for titles, names, numbers and buttons:
  inscriptional capitals. Never for running text.
- **EB Garamond** (bundled, OFL) for story text, descriptions and prompts.
  Italic for flavour lines (what an enemy says, a relic's legend).
- Numbers that matter (damage, health, coins) are big, in Cinzel, with a
  dark outline so they read on any background.

## Components

- **Plaque**: a parchment panel with a gold double border and a ribbon
  title. Used for shops, camps, events, rewards.
- **Card**: a playing card. A frame in the card's attribute colour, the
  game's icon as its picture, the name in Cinzel, level as gold pips
  (I–III). The rules line (size, time) sits at the bottom like a card's
  text box. Selected cards lift and glow gold.
- **Foe card**: a tarot card: an illuminated portrait (`js/portraits.js`)
  in a gold frame, the name on a banner, the health bar under it like a
  candle burning down, and the attack as a sword token in the corner.
  Elites have a red frame, bosses a crowned double frame.
- **Seal**: a wax-seal circle for map nodes and traits.
- **Button**: chunky, with a bevel and a pressed state. Gold-edged for the
  primary action, parchment for secondary.

## Motion and sound

Every result is shown, not stated:

- A round's tally counts up chip by chip, then the mult, then the damage
  number flies to the foe, which shakes while its bar drains.
- Taking damage flashes the health bar red and shakes the table a little.
- New cards and relics drop in; coins tick up.
- Everything honours reduced motion: the same steps, no movement.

## Words

Short, warm and a little old-fashioned, like a storybook narrator, never
like software. “The Ink Hound circles you” rather than “Enemy: Ink Hound”.
Instructions stay plain.

## Help for new players

The first time each screen appears, one short tip points at the thing
that matters (`tip()` in `app.js`), then never again. The full rules are
in How to play.
