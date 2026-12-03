// This game's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach, for
// achievements that fill up. secret: hidden until unlocked.
export default [
  { id: 'first-mission', title: 'On a mission', desc: 'Finish a mission.' },
  { id: 'multiball', title: 'Two at once', desc: 'Start multiball.' },
  { id: 'mult-5', title: 'Five times over', desc: 'Light the top lanes four times on one ball for a ×5 bonus.' },
  { id: 'score-100k', title: 'Six figures', desc: 'Score 100,000 in one game.' },
  { id: 'score-500k', title: 'Wizard', desc: 'Score 500,000 in one game.' },
  { id: 'all-five', title: 'Full card', desc: 'Finish all five missions in one game.' },
  { id: 'quick-25k', title: 'One ball wonder', desc: 'Score 25,000 in a one-ball game.' },
  { id: 'missions-25', title: 'Seasoned', desc: 'Finish 25 missions.', goal: 25 },
];
