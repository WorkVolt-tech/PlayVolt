import React, { useState } from 'react';
import { CodeBoard } from '../components/CodeBoard.jsx';
import { PegRow } from '../components/Peg.jsx';
import { PlayerAvatar } from '../components/PlayerAvatar.jsx';
import { cosmeticStyle, normalizeCosmetics } from '../cosmetics.js';
import { formatClock } from '../game/selectors.js';

export const relayTeamName = (id) => id === 0 ? 'Team Blue' : 'Team Gold';

function GuessProgress({ count }) {
  return <>
    <div className="relay-guess-progress" aria-hidden="true">
      {Array.from({length:6}, (_, index) => <span key={index} className={index < count ? 'used' : ''} />)}
    </div>
    <span>{count}/6 guesses</span>
  </>;
}

export function RelayScoreboard({ teams }) {
  return <div className="relay-scoreboard" aria-label="Team progress">
    {teams.map(team => <article className={'surface relay-lane relay-team-' + team.id} key={team.id}>
      <h3>{relayTeamName(team.id)}</h3>
      <p>{team.completed} {team.completed === 1 ? 'point' : 'points'}</p>
      <GuessProgress count={team.guessCount} />
    </article>)}
  </div>;
}

export function RelayHistory({ game }) {
  const [stage, setStage] = useState(null);
  const rounds = game.relayResults.filter(round => game.status !== 'finished' || round.stage !== game.stage);
  if (!rounds.length) return null;
  const result = rounds.find(round => round.stage === stage) ?? rounds.at(-1);
  return <details className="relay-history">
    <summary>Past puzzle results</summary>
    {rounds.length > 1 && <label>View puzzle <select value={result.stage} onChange={event => setStage(Number(event.target.value))}>
      {rounds.map(round => <option key={round.stage} value={round.stage}>{round.stage}</option>)}
    </select></label>}
    <RelayBoards game={game} result={result} />
  </details>;
}

export function RelayBoards({ game, clock, offset, tv = false, result }) {
  const finished = game.status === 'finished';
  const shared = Array.isArray(game.relayResults);
  const outcome = result ?? game.relayResults?.find(round => round.stage === game.stage);
  const reviewTime = game.relayReviewAt ? Math.max(0, Date.parse(game.relayReviewAt) - clock - offset) : null;
  const winners = game.teams.filter(team => team.members.some(id => game.winners.includes(id)));
  return <section className={'relay-boards' + (tv ? ' relay-tv' : '')}>
    <h2>{finished && !result ? (winners.length === 2 ? 'Both teams tie!' :
      winners.length ? relayTeamName(winners[0].id) + ' wins!' : 'No winner this time') : outcome ? `Puzzle ${outcome.stage} result` : 'Rally Relay'}</h2>
    {outcome && <div className="relay-outcome" role="status">
      <strong>{outcome.winner == null ? 'No point awarded' : relayTeamName(outcome.winner) + ' earns a point'}</strong>
      <div className="relay-answer"><span>Code</span><PegRow colors={outcome.answer} tiny /></div>
      {!result && reviewTime !== null && <span>Next puzzle in {Math.ceil(reviewTime / 1000)}s</span>}
    </div>}
    <div className="relay-grid">
      {game.teams.map(team => {
        const next = game.players.find(player => player.id === team.turnId);
        const members = game.players.filter(player => team.members.includes(player.id));
        const style = normalizeCosmetics((next || members[0])?.appearance);
        const timeLeft = team.deadline ? Math.max(0, Date.parse(team.deadline) - clock - offset) : null;
        const time = timeLeft === null ? null : formatClock(timeLeft).join(':');
        const guesses = outcome?.teams.find(entry => entry.id === team.id)?.guesses ?? team.guesses;
        const ending = team.state === 'racing' && timeLeft === 0;
        return <article className={'surface relay-lane relay-team-' + team.id} key={team.id}>
          <header><h3>{relayTeamName(team.id)}</h3>{!finished && team.state === 'racing' && <strong>{time}</strong>}</header>
          <div className="relay-roster relay-avatar-roster">{members.map(player => <span key={player.id}><PlayerAvatar player={player} size="sm" /> {player.name}</span>)}</div>
          <p>{result ? `Puzzle ${result.stage}` : `Stage ${team.stage}/4${shared ? '' : ` · ${team.completed}/4 solved`}`}
            {shared && !result && ` · ${team.completed} ${team.completed === 1 ? 'point' : 'points'}`}</p>
          <p className="relay-turn">{outcome ? `${guesses.length}/6 guesses on this puzzle` :
            finished ? team.totalGuesses + ' guesses' :
            ending ? 'Time’s up · updating results' : next ? 'Up next: ' + next.name :
              shared ? 'Waiting for puzzle result' : 'Run ended'}</p>
          {(outcome || !team.cluesHidden) ? <div className={'relay-styled-board board-theme-' + style.board} style={cosmeticStyle(style)}>
            <CodeBoard mine={guesses} limit={6} attempt={0} draft={Array(outcome?.answer.length ?? team.slots).fill(null)} shape={style.piece} pinShape={style.pin} />
          </div> : <div className="relay-live-progress"><GuessProgress count={team.guessCount} /><small>Live clues on team phones and the TV</small></div>}
        </article>;
      })}
    </div>
  </section>;
}
