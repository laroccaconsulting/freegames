// Little Links' achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'ace', title: 'Hole in one', desc: 'Sink a hole with your first putt.' },
  { id: 'birdie', title: 'Birdie', desc: 'Finish a hole one under par.' },
  { id: 'round', title: 'Full round', desc: 'Play all twelve holes.' },
  { id: 'under-par', title: 'Under par', desc: 'Finish all twelve holes under par.' },
  { id: 'dry', title: 'Dry feet', desc: 'Play all twelve holes without going in the water.' },
  { id: 'daily', title: 'Daily round', desc: 'Finish the daily three holes.' },
  { id: 'aces-5', title: 'Ace collector', desc: 'Make five holes in one.', goal: 5 },
  { id: 'rounds-10', title: 'Regular', desc: 'Finish ten rounds of any length.', goal: 10 },
];
