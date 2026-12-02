// Go's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-win', title: 'First territory', desc: 'Beat the computer.' },
  { id: 'beat-medium', title: 'Shodan dreams', desc: 'Beat the Medium computer.' },
  { id: 'beat-hard', title: 'Living group', desc: 'Beat the Hard computer.' },
  { id: 'big-win', title: 'Landslide', desc: 'Win by 20 points or more.' },
  { id: 'wins-10', title: 'Ten games won', desc: 'Win 10 games against the computer.', goal: 10 },
  { id: 'friend', title: 'Hand talk', desc: 'Finish a game against a friend.' },
];
