// Every game The Long Game can fight with. Each game folder ships a pure
// cartridge (`js/challenge.js`): kinds of challenge, how to make one at a
// rank, how to grade it. The games sit next to this one in the arcade, so
// the paths reach into sibling folders (see docs/longgame.md).
//
// To add a game: write its cartridge and challenge mode, then add it here.
// Card ids ('mines.field') are save keys: never rename one.

import { cartridge as mines } from '../../mines/js/challenge.js';
import { cartridge as nonograms } from '../../nonograms/js/challenge.js';
import { cartridge as sudoku } from '../../sudoku/js/challenge.js';
import { cartridge as codebreaker } from '../../codebreaker/js/challenge.js';
import { cartridge as snake } from '../../snake/js/challenge.js';
import { cartridge as flood } from '../../flood/js/challenge.js';
import { cartridge as four } from '../../four/js/challenge.js';
import { cartridge as words } from '../../words/js/challenge.js';
import { cartridge as sort } from '../../sort/js/challenge.js';
import { cartridge as fleet } from '../../fleet/js/challenge.js';
import { cartridge as dice } from '../../dice/js/challenge.js';
import { cartridge as mate } from '../../mate/js/challenge.js';
import { cartridge as slide } from '../../slide/js/challenge.js';
import { cartridge as pipes } from '../../pipes/js/challenge.js';
import { cartridge as logic } from '../../logic/js/challenge.js';
import { cartridge as gems } from '../../gems/js/challenge.js';
import { cartridge as clusters } from '../../clusters/js/challenge.js';
import { cartridge as blocks } from '../../blocks/js/challenge.js';
import { cartridge as trio } from '../../trio/js/challenge.js';
import { cartridge as bricks } from '../../bricks/js/challenge.js';
import { cartridge as flap } from '../../flap/js/challenge.js';
import { cartridge as drift } from '../../drift/js/challenge.js';
import { cartridge as reversi } from '../../reversi/js/challenge.js';
import { cartridge as checkers } from '../../checkers/js/challenge.js';
import { cartridge as peaks } from '../../peaks/js/challenge.js';
import { cartridge as mahjong } from '../../mahjong/js/challenge.js';
import { cartridge as mancala } from '../../mancala/js/challenge.js';
import { cartridge as morris } from '../../morris/js/challenge.js';
import { cartridge as boxes } from '../../boxes/js/challenge.js';
import { cartridge as corridors } from '../../corridors/js/challenge.js';
import { cartridge as backgammon } from '../../backgammon/js/challenge.js';
import { cartridge as hearts } from '../../hearts/js/challenge.js';
import { cartridge as spades } from '../../spades/js/challenge.js';
import { cartridge as solitaire } from '../../solitaire/js/challenge.js';
import { cartridge as rally } from '../../rally/js/challenge.js';
import { cartridge as pulse } from '../../pulse/js/challenge.js';
import { cartridge as wand } from '../../wand/js/challenge.js';
import { cartridge as stacker } from '../../stacker/js/challenge.js';
import { cartridge as hex } from '../../hex/js/challenge.js';
import { cartridge as echo } from '../../echo/js/challenge.js';
import { cartridge as bluff } from '../../bluff/js/challenge.js';
import { cartridge as warehouse } from '../../warehouse/js/challenge.js';
import { cartridge as pairs } from '../../pairs/js/challenge.js';
import { cartridge as skyguard } from '../../skyguard/js/challenge.js';
import { cartridge as switchboard } from '../../switchboard/js/challenge.js';
import { cartridge as crossing } from '../../crossing/js/challenge.js';
import { cartridge as merge } from '../../merge/js/challenge.js';
import { cartridge as ultimate } from '../../ultimate/js/challenge.js';
import { cartridge as dominoes } from '../../dominoes/js/challenge.js';
import { cartridge as go } from '../../go/js/challenge.js';
import { cartridge as gin } from '../../gin/js/challenge.js';
import { cartridge as neon } from '../../neon/js/challenge.js';
import { cartridge as marble } from '../../marble/js/challenge.js';
import { cartridge as kitchen } from '../../kitchen/js/challenge.js';
import { cartridge as popper } from '../../popper/js/challenge.js';
import { cartridge as tumble } from '../../tumble/js/challenge.js';
import { cartridge as chess } from '../../chess/js/challenge.js';
import { cartridge as twentyone } from '../../twentyone/js/challenge.js';
import { cartridge as squeak } from '../../squeak/js/challenge.js';
import { cartridge as links } from '../../links/js/challenge.js';
import { cartridge as holdfast } from '../../holdfast/js/challenge.js';
import { cartridge as flipside } from '../../flipside/js/challenge.js';

export const CARTRIDGES = [mines, nonograms, sudoku, codebreaker, snake, flood, four, words, sort, fleet, dice, mate, slide, pipes, logic, gems, clusters, blocks, trio, bricks, flap, drift, reversi, checkers, peaks, mahjong, mancala, morris, boxes, corridors, backgammon, hearts, spades, solitaire, rally, pulse, wand, stacker, hex, echo, bluff, warehouse, pairs, skyguard, switchboard, crossing, merge, ultimate, dominoes, go, gin, neon, marble, kitchen, popper, tumble, chess, twentyone, squeak, links, holdfast, flipside];

// Attributes: what kind of skill a card asks for. Enemies resist or fear them.
export const ATTRS = {
  logic: { name: 'Logic', short: 'LOG' },
  reflex: { name: 'Reflex', short: 'REF' },
  strategy: { name: 'Strategy', short: 'STR' },
  lore: { name: 'Lore', short: 'LOR' },
  craft: { name: 'Craft', short: 'CRF' },
  fortune: { name: 'Fortune', short: 'FOR' },
};

// One entry per challenge kind: { id, game, gameName, kind, name, attrs, blurb, def }.
export const KINDS = {};
for (const c of CARTRIDGES) {
  for (const [kind, def] of Object.entries(c.kinds)) {
    const id = `${c.slug}.${kind}`;
    KINDS[id] = { id, game: c.slug, gameName: c.name, kind, name: def.name, attrs: def.attrs, blurb: def.blurb, def };
  }
}
export const KIND_IDS = Object.keys(KINDS);

// Card levels: each one multiplies harder and plays one rank higher.
export const LEVELS = [null, { mult: 1, rank: 0, roman: 'I' }, { mult: 1.5, rank: 1, roman: 'II' }, { mult: 2.2, rank: 2, roman: 'III' }];
export const MAX_LEVEL = 3;
export const cardName = (card) => `${KINDS[card.kind].name} ${LEVELS[card.level].roman}`;
