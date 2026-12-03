// Popper's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-clear', title: 'Pop!', desc: 'Clear a board.' },
  { id: 'drop-10', title: 'Avalanche', desc: 'Drop 10 bubbles with one shot.', goal: 10 },
  { id: 'big-15', title: 'Big burst', desc: 'Pop and drop 15 bubbles with one shot.' },
  { id: 'level-10', title: 'Level 10', desc: 'Clear level 10.', goal: 10 },
  { id: 'level-25', title: 'Level 25', desc: 'Clear level 25.', goal: 25 },
  { id: 'endless-20000', title: 'Endless', desc: 'Score 20,000 in endless play.', goal: 20000 },
  { id: 'daily', title: 'Daily board', desc: 'Clear the daily board.' },
  { id: 'pops-1000', title: 'Bubble wrap', desc: 'Pop or drop 1,000 bubbles.', goal: 1000 },
];
