// Bluff's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-win', title: 'Last cup standing', desc: 'Win a table.' },
  { id: 'caught', title: 'Caught you', desc: 'Call a bluff that was a bluff.' },
  { id: 'honest', title: 'Honest face', desc: 'Have a true bid of yours called.' },
  { id: 'exact', title: 'On the nose', desc: 'Get called on a bid that was there exactly.' },
  { id: 'beat-hard', title: 'Poker face', desc: 'Win against Hard rivals.' },
  { id: 'full-table', title: 'Full table', desc: 'Win a table of four.' },
  { id: 'flawless', title: 'Never lifted', desc: 'Win without losing a die.' },
  { id: 'wins-10', title: 'Regular', desc: 'Win 10 tables.', goal: 10 },
];
