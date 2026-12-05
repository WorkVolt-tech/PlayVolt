// Pure display decisions for the room screens, kept out of JSX so they can be tested.

/**
 * Whether the compact play view should show the selected power-up hint.
 * Always returns a boolean: a numeric doublePending of 0 must never leak into JSX
 * (React renders a bare `0`).
 */
export function powerHintVisible({compact, myTurn, powerChoice, doublePending}) {
  if (!compact) return true;
  return Boolean(myTurn && (powerChoice !== 'drop' || doublePending));
}

/** Why the host cannot start yet, or '' when Start is allowed. */
export function lobbyStartBlocker(room) {
  // Same conditions the Start button has always enforced; the server re-checks at Start.
  const present = room?.players || [];
  if (present.length < 2) return 'Waiting for at least one more player to join';
  if (room.mode === 'team' && ![4, 6, 8].includes(present.length))
    return 'Team Battle needs 4, 6 or 8 players';
  const away = present.filter(p => p.online === false);
  if (away.length) return names(away) + (away.length === 1 ? ' is' : ' are') + ' away';
  const waiting = present.filter(p => !p.ready);
  if (waiting.length) return 'Waiting for ' + names(waiting) + ' to ready up';
  return '';
}

function names(list) {
  const n = list.map(p => p.name || 'Player ' + p.seat);
  return n.length <= 2 ? n.join(' and ') : n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more';
}

/** One short status per player for the Info tab, by mode. */
export function playerStatus(game, p) {
  if (p.left) return 'Left room';
  if (p.eliminated) return 'Out';
  if (game.status === 'lobby') return p.online === false ? 'Away' : p.ready ? '✓ Ready' : 'Not ready';
  if (game.status === 'playing' && game.mode !== 'speed' && game.turnSeat === p.seat) return '▶ Playing now';
  // Local same-device games have no presence data, so show nothing.
  return p.online === false ? 'Away' : p.online === true ? 'Online' : '';
}

/** Player counts offered for a local same-device game. Team Battle needs equal teams. */
export function localPlayerCounts(mode) {
  if (mode === 'speed') return [];
  return mode === 'team' ? [4, 6, 8] : [2, 3, 4, 5, 6, 7, 8];
}
