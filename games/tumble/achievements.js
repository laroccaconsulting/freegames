// Tumble's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'four', title: 'Four at once', desc: 'Clear four lines with one shape.' },
  { id: 'spin', title: 'Twist', desc: 'Turn a T into a tight spot and clear a line with it.' },
  { id: 'perfect', title: 'Spotless', desc: 'Clear the whole well.' },
  { id: 'level-10', title: 'Level 10', desc: 'Reach level 10 in a marathon.', goal: 10 },
  { id: 'marathon-150', title: 'Long haul', desc: 'Clear 150 lines in one marathon.', goal: 150 },
  { id: 'sprint-180', title: 'Sprinter', desc: 'Clear 40 lines in under three minutes.' },
  { id: 'sprint-90', title: 'Flat out', desc: 'Clear 40 lines in under 90 seconds.' },
  { id: 'blitz-20000', title: 'Blitz', desc: 'Score 20,000 in a two-minute blitz.', goal: 20000 },
  { id: 'dig', title: 'Digger', desc: 'Clear every junk row in a dig.' },
  { id: 'daily', title: 'Daily drop', desc: 'Play the daily game to the end.' },
  { id: 'lines-1000', title: 'A thousand lines', desc: 'Clear 1,000 lines in all.', goal: 1000 },
];
