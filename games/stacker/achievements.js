// Stacker's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-drop', title: 'Foundation', desc: 'Drop your first block.' },
  { id: 'tower-25', title: 'Three storeys', desc: 'Build a tower 25 blocks high.', goal: 25 },
  { id: 'tower-50', title: 'Skyline', desc: 'Build a tower 50 blocks high.', goal: 50 },
  { id: 'tower-100', title: 'Cloud scraper', desc: 'Build a tower 100 blocks high.', goal: 100 },
  { id: 'perfect-5', title: 'Plumb line', desc: 'Five perfect drops in a row.', goal: 5 },
  { id: 'perfect-10', title: 'Spirit level', desc: 'Ten perfect drops in a row.', goal: 10 },
  { id: 'regrow', title: 'Growing back', desc: 'Win width back with three perfect drops in a row.' },
  { id: 'games-25', title: 'Builder', desc: 'Play 25 towers.', goal: 25 },
];
