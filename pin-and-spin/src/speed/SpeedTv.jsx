import React from 'react';
import { SpeedStandings, speedTvColumns } from './SpeedBoards.jsx';
import { TvBoard } from '../tv/TvBoard.jsx';
import { SPEED } from '../game/constants.js';
import { remainingTime, speedStandings } from '../game/selectors.js';

// The TV during Speed Points (public data only). While a code is played: everyone's revealed
// guesses as in Timed Reveal, under a one-line points strip. Between codes and at the end:
// the answer and the standings.
export function SpeedTv({ game, clock, offset }) {
  const finished = game.status === 'finished';
  const reviewing = game.runState === 'review' && !finished;
  const remaining = remainingTime(game, clock, offset);
  const nextIn = game.nextRoundAt ? Math.max(0, Date.parse(game.nextRoundAt) - clock - offset) : null;
  const winners = game.players.filter((p) => (game.winners || []).includes(p.id)).map((p) => p.name);
  const standings = speedStandings(game.players);
  return <div className="speed-tv-screen">
    <div className="speed-tv-head">
      <strong>⚡ SPEED POINTS</strong>
      {finished ? <span className="speed-tv-win">{winners.length ? winners.join(' & ') + ' wins!' : 'No winner this time'}</span>
        : <><span>CODE {game.codeNo}</span><span className="speed-tv-target">FIRST TO {SPEED.target}</span>
          {reviewing && <span className="speed-tv-clock">NEXT CODE {nextIn === null ? '' : Math.ceil(nextIn / 1000) + 's'}</span>}</>}
    </div>
    {finished || reviewing ? <SpeedStandings game={game} tv /> : <>
      <ol className="speed-strip" aria-label="Points" style={{ '--cols': speedTvColumns(standings.length) }}>{standings.map((p) =>
        <li key={p.id}><span title={p.name}>{p.name}</span><b>{p.speed?.points || 0}</b></li>)}</ol>
      <div className="speed-tv-board"><TvBoard game={game} remainingMs={remaining} /></div>
    </>}
  </div>;
}
