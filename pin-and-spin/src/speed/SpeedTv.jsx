import React from 'react';
import { SpeedStandings } from './SpeedBoards.jsx';
import { formatClock, remainingTime } from '../game/selectors.js';

// The TV during Speed Points: round, clock and the standings (public data only).
export function SpeedTv({ game, clock, offset }) {
  const finished = game.status === 'finished';
  const remaining = remainingTime(game, clock, offset);
  const nextIn = game.nextRoundAt ? Math.max(0, Date.parse(game.nextRoundAt) - clock - offset) : null;
  const winners = game.players.filter((p) => (game.winners || []).includes(p.id)).map((p) => p.name);
  return <div className="speed-tv-screen">
    <div className="speed-tv-head">
      <strong>⚡ SPEED POINTS</strong>
      {finished ? <span className="speed-tv-win">{winners.length ? winners.join(' & ') + ' wins!' : 'No winner this time'}</span>
        : <><span>ROUND {game.round}</span>
          <span className="speed-tv-clock">{game.runState === 'review' ? `NEXT ROUND ${nextIn === null ? '' : Math.ceil(nextIn / 1000) + 's'}` : remaining !== null ? formatClock(remaining).join(':') : ''}</span></>}
    </div>
    <SpeedStandings game={game} tv />
  </div>;
}
