// Single source for every player-facing mode name and rule description.
// Screens must read from here instead of writing their own rule text.
export const MODE_COPY = {
  classic: {
    name: 'Classic',
    summary: 'First to complete a straight line wins.',
    details: 'Be the first to connect 4 with 2–3 players or 3 with 4–8 players, in any direction.',
  },
  speed: {
    name: 'Speed Round',
    summary: 'No turn order. Everyone drops once per round and the fastest accepted chip lands first.',
    details: 'No turn order! Every player drops one chip as fast as possible. The first accepted drop lands first if players choose the same column. Wait until everyone has played, then race again. One minute per round; missing players are skipped.',
  },
  territory: {
    name: 'Territory',
    summary: 'Every completed line scores a point. Most points when the board fills wins.',
    details: 'Every line completed earns a point. Highest score on a full board wins.',
  },
  elimination: {
    name: 'Elimination',
    summary: 'Complete a line to knock out the previous player for failing to block. Last survivor wins.',
    details: 'Connect 3 with 4+ players or Connect 4 with 2–3. The PREVIOUS active player is eliminated for failing to block. The arena resets with a countdown; last survivor wins.',
  },
  collapse: {
    name: 'Bottom Drop',
    summary: 'When a chip reaches the second row from the top, the bottom row drops away.',
    details: 'When a newly dropped piece reaches the second row from the top, the bottom row vanishes and the rest fall down. Balanced connections determine the winner.',
  },
  chaos: {
    name: 'Chaos',
    summary: 'One Barrier and one Blast each per match. Using one takes your turn.',
    details: 'Each player has one Barrier and one Blast per match. Both take a turn. Barrier places a neutral chip; Blast removes the bottom chip of a column. The first normal drop to complete the balanced connection wins.',
  },
  power: {
    name: 'Power-Up Arcade',
    summary: 'Drop chips to earn energy, then spend it on Shield, Freeze, Bomb or Double Drop.',
    details: 'Play online with server-verified Bomb, Shield, Freeze, and Double Drop. Gain energy from chip placement, threats and blocks.',
  },
  gravity: {
    name: 'Gravity Shift',
    summary: 'Every 4 drops the board slides left, then right. New lines can form after a shift.',
    details: 'Every four valid drops, the whole board slides LEFT, then RIGHT, alternating. Chips settle downward and new connections may appear. Connections are checked before and after shifting; simultaneous connections are a draw.',
  },
  team: {
    name: 'Team Battle',
    summary: 'Gold vs Blue. Teammates’ chips count together toward a line of 4.',
    details: 'Team Gold versus Team Blue. Teammates alternate turns and may combine their own differently colored chips into one line of four. Both teammates earn the win. Needs 4, 6 or 8 players.',
  },
};

export const modeName = mode => (MODE_COPY[mode] || MODE_COPY.classic).name;
export const modeSummary = mode => (MODE_COPY[mode] || MODE_COPY.classic).summary;
export const modeDetails = mode => (MODE_COPY[mode] || MODE_COPY.classic).details;
export const balancedRuleHint = mode => mode === 'team'
  ? 'Team Battle always uses Connect 4 with teammates’ chips.'
  : 'Balanced: 2–3 starters Connect 4 · 4–8 starters Connect 3.';
