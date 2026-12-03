// Chess's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-win', title: 'Checkmate', desc: 'Beat the computer at any level.' },
  { id: 'beat-3', title: 'Bishop beaten', desc: 'Beat the computer at Bishop.' },
  { id: 'beat-4', title: 'Rook beaten', desc: 'Beat the computer at Rook.' },
  { id: 'beat-5', title: 'Queen beaten', desc: 'Beat the computer at Queen.' },
  { id: 'beat-6', title: 'King beaten', desc: 'Beat the computer at King, its strongest.' },
  { id: 'win-black', title: 'From behind', desc: 'Win a game playing Black.' },
  { id: 'clean', title: 'No going back', desc: 'Beat Bishop or stronger with no take-backs and no hints.' },
  { id: 'quick', title: 'Short and sharp', desc: 'Checkmate in 25 moves or fewer.' },
  { id: 'en-passant', title: 'In passing', desc: 'Capture a pawn en passant.' },
  { id: 'promote', title: 'Crowned', desc: 'Turn a pawn into a queen.' },
  { id: 'games-25', title: 'Regular', desc: 'Finish 25 games.', goal: 25 },
];
