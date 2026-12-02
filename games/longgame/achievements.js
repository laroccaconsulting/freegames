// This game's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach, for
// achievements that fill up. secret: hidden until unlocked.
export default [
  { id: 'first-round', title: 'Opening move', desc: 'Win a round in a fight.' },
  { id: 'first-fight', title: 'First blood', desc: 'Win a fight.' },
  { id: 'elite', title: 'Giant killer', desc: 'Beat an elite.' },
  { id: 'boss', title: 'The maps come home', desc: 'Beat the Cartographer.' },
  { id: 'heat-1', title: 'Feeling the heat', desc: 'Win a run at heat 1 or higher.' },
  { id: 'heat-3', title: 'Glowing coals', desc: 'Win a run at heat 3 or higher.' },
  { id: 'heat-5', title: 'White hot', desc: 'Win a run at heat 5.' },
  { id: 'big-hit', title: 'Overkill', desc: 'Deal 400 damage in one round.' },
  { id: 'collector', title: 'Magpie', desc: 'Hold 8 relics in one run.' },
  { id: 'polymath', title: 'Polymath', desc: 'Win a round with five different games in one run.' },
  { id: 'daily', title: 'Same road for everyone', desc: 'Finish a daily run.' },
  { id: 'runs-10', title: 'The long game', desc: 'Play 10 runs.', goal: 10 },
  { id: 'untouched', title: 'Not a scratch', desc: 'Beat the boss without being hit in that fight.', secret: true },
  { id: 'archivist', title: 'Overdue', desc: 'Beat the Archivist.' },
  { id: 'great-gear', title: 'Gears stop turning', desc: 'Beat the Great Gear.' },
  { id: 'journey', title: 'The whole journey', desc: 'Win a journey: all three acts.' },
  { id: 'frost-warden', title: 'The thaw', desc: 'Beat the Frost Warden.' },
  { id: 'last-cabinet', title: 'Game over', desc: 'Beat the Last Cabinet.' },
  { id: 'rush', title: 'Back to back', desc: 'Win a boss rush.' },
  { id: 'hs-stage-4', title: 'Warming up', desc: 'Clear stage 4 in High Score.' },
  { id: 'hs-win', title: 'High score', desc: 'Clear all eight stages in High Score.' },
  { id: 'hs-big', title: 'Five digits', desc: 'Score 10,000 in a single High Score play.' },
  { id: 'hs-full', title: 'Charm bracelet', desc: 'Fill all five charm slots in High Score.' },
];
