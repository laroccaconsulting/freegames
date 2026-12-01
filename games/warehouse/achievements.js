// Warehouse's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first', title: 'Stocked', desc: 'Push every crate home.' },
  { id: 'par', title: 'No wasted shove', desc: 'Finish a level in par pushes.' },
  { id: 'large', title: 'Big shipment', desc: 'Finish a Large level.' },
  { id: 'daily', title: 'Morning shift', desc: 'Finish the daily level.' },
  { id: 'solved-10', title: 'Warehouse hand', desc: 'Finish 10 levels.', goal: 10 },
  { id: 'solved-50', title: 'Foreman', desc: 'Finish 50 levels.', goal: 50 },
];
