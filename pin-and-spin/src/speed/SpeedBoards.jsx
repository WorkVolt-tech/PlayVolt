import React from 'react';
import { PlayerAvatar } from '../components/PlayerAvatar.jsx';
import { Peg } from '../components/Peg.jsx';
import { SPEED } from '../game/constants.js';
import { formatClock, speedRoundStatus, speedStandings } from '../game/selectors.js';

// Speed Points scoreboard. Public data only (points, places, guess counts, past answers), so the
// TV reuses it. Never shows anyone's colors during a round.
export function SpeedStandings({ game, tv = false }) {
  const finished = game.status === 'finished';
  const reviewing = game.runState === 'review' && !finished;
  const rows = speedStandings(game.players);
  return <section className={'speed-standings' + (tv ? ' speed-tv' : '')} aria-label="Speed Points standings">
    {reviewing && <SpeedRoundResult game={game} round={game.speedRounds?.[0]} />}
    <div className="panel-title"><h2>{finished ? 'FINAL STANDINGS' : 'STANDINGS'}</h2><span>FIRST TO {SPEED.target}</span></div>
    <ol className="speed-rows" style={tv ? { '--cols': speedTvColumns(rows.length) } : undefined}>{rows.map((p, i) => {
      const pts = p.speed?.points || 0;
      return <li key={p.id} className={'speed-row' + (p.id === game.me ? ' me' : '') + ((game.winners || []).includes(p.id) ? ' won' : '')}>
        <span className="speed-rank">{i + 1}</span>
        <PlayerAvatar player={p} size="sm" />
        <div className="speed-who">
          <strong>{p.name}{p.id === game.me ? ' (You)' : ''}{(game.winners || []).includes(p.id) ? ' 🏆' : ''}</strong>
          <span className="speed-bar" aria-hidden="true"><i style={{ width: Math.min(100, pts / SPEED.target * 100) + '%' }} /></span>
          {!finished && <small>{!p.active ? 'Left' : reviewing && !p.speed?.place ? 'No points this code' : speedRoundStatus(p, tv)}{p.away ? ' · Away' : ''}</small>}
        </div>
        <b className="speed-pts">{pts}<small>pts</small></b>
      </li>;
    })}</ol>
    {finished && <SpeedRoundResult game={game} round={game.speedRounds?.[0]} last />}
  </section>;
}

// The answer and points of one finished round.
export function SpeedRoundResult({ game, round, last = false }) {
  if (!round) return null;
  const name = (id) => game.players.find((p) => p.id === id)?.name || 'A player';
  return <div className="speed-result">
    <h3>{last ? `Last code (${round.round})` : `Code ${round.round}`} answer</h3>
    <div className="speed-answer">{(round.answer || []).map((c, i) => <Peg key={i} value={c} tiny />)}</div>
    {round.solves.length
      ? <ol>{round.solves.map((s) => <li key={s.playerId}><b>{s.place}.</b> <span className="speed-solver-name">{name(s.playerId)}</span> <span className="speed-solve-detail">guess {s.guesses} · sent in {formatClock(s.ms).join(':')}</span> <em>+{s.points}</em></li>)}</ol>
      : <p>Nobody cracked this one in 4 guesses. No points.</p>}
  </div>;
}

export const speedRulesLine = `First to crack it: 1st ${SPEED.points[0]} · 2nd ${SPEED.points[1]} · 3rd ${SPEED.points[2]} · 4th ${SPEED.points[3]} · then ${SPEED.others}`;

// TV: columns that keep up to 10 players on one screen (2 rows at most from 5 players).
export const speedTvColumns = (count) => (count <= 4 ? 2 : count <= 6 ? 3 : count <= 8 ? 4 : 5);
