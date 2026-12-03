// Neon's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'survive-60', title: 'One minute', desc: 'Last a minute in one game.', goal: 60 },
  { id: 'mult-10', title: 'Charged', desc: 'Reach a ×10 multiplier.', goal: 10 },
  { id: 'mult-20', title: 'Overcharged', desc: 'Reach the ×20 multiplier.', goal: 20 },
  { id: 'streams-4', title: 'Four guns', desc: 'Collect enough sparks for a fourth gun.' },
  { id: 'well', title: 'Plug the hole', desc: 'Destroy a gravity well.' },
  { id: 'no-bomb-90', title: 'Steady hands', desc: 'Last 90 seconds without a bomb.', goal: 90 },
  { id: 'score-50000', title: 'Bright', desc: 'Score 50,000 in one game.', goal: 50000 },
  { id: 'score-250000', title: 'Blinding', desc: 'Score 250,000 in one game.', goal: 250000 },
  { id: 'kills-1000', title: 'Thousand lights', desc: 'Destroy 1,000 enemies.', goal: 1000 },
];
