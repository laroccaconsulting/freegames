// Crossing's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-home', title: 'Home safe', desc: 'Get a duckling to a nest.' },
  { id: 'level-2', title: 'Full nest', desc: 'Fill all four nests.' },
  { id: 'level-5', title: 'Rush hour', desc: 'Reach level 5.', goal: 5 },
  { id: 'clean-level', title: 'Not a feather lost', desc: 'Fill all four nests without losing a life.' },
  { id: 'homes-50', title: 'Crossing guard', desc: 'Get 50 ducklings home.', goal: 50 },
];
