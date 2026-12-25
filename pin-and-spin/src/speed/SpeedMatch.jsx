import React, { useEffect, useState } from 'react';
import { MatchRoomBar } from '../screens/MatchHeader.jsx';
import { ShowOnTv } from '../screens/ShowOnTv.jsx';
import { ManagePlayers } from '../screens/ManagePlayers.jsx';
import { GuessPanel } from '../screens/GuessPanel.jsx';
import { SpeedStandings, speedRulesLine } from './SpeedBoards.jsx';
import { SPEED } from '../game/constants.js';
import { canSubmitGuess, formatClock, myGuesses, nextAttempt, ordinal, placeColor, remainingTime } from '../game/selectors.js';
import { play } from '../sound/sfx.js';
import { useAdminView, usePeek } from '../admin.js';

const winnerLine = (game) => {
  const names = game.players.filter((p) => (game.winners || []).includes(p.id)).map((p) => (p.id === game.me ? 'You' : p.name));
  return !names.length ? 'No winner this time' : names.length > 1 ? `🏆 ${names.join(' & ')} share the win!`
    : names[0] === 'You' ? '🏆 You win!' : `🏆 ${names[0]} wins!`;
};

// Speed Points (migration 036): race everyone on the same code, round after round, to 60 points.
export function SpeedMatch({ state, onShare, onRemove, onLeave, onCustomize }) {
  const { game, busy, clock, offset, draft, setDraft, selected, setSelected, resetDraft, act, pairTv } = state;
  const [tvOpen, setTvOpen] = useState(false), [managing, setManaging] = useState(false), [view, setView] = useState('play');
  const host = game.me === game.hostId, finished = game.status === 'finished';
  const reviewing = game.runState === 'review' && !finished;
  const me = game.players.find((p) => p.id === game.me);
  const remaining = remainingTime(game, clock, offset);
  const nextIn = game.nextRoundAt ? Math.max(0, Date.parse(game.nextRoundAt) - clock - offset) : null;
  const canSubmit = canSubmitGuess(game, { busy, remainingMs: remaining });
  // Admin view (🔑, admins list only): this round's code shown faintly in the empty rows.
  const adminOn = useAdminView();
  const peek = usePeek(adminOn && !finished && game.runState === 'racing' && view === 'play',
    { code: game.code, puzzle: game.puzzle, round: game.round }, `${game.puzzle}:${game.round}`);
  // A new round brings you back to your board.
  useEffect(() => { setView('play'); }, [game.round]);
  function color(c) { if (!canSubmit) return; const n = placeColor(draft, selected, c); setDraft(n.draft); setSelected(n.selected); play('pop-bubble'); }
  const notice = game.runState === 'solved'
    ? `✓ Solved! ${ordinal(me?.speed?.place || 1)} place · +${me?.speed?.roundPoints || 0} points. Waiting for the others…`
    : game.runState === 'out' ? 'Out of guesses for this code. Waiting for the round to end…'
    : remaining === 0 ? 'Time’s up. Updating results…'
    : speedRulesLine;
  return <div className="speed-match">
    <MatchRoomBar game={game} onShare={onShare} onLeave={onLeave} onPlayers={host ? () => setManaging(true) : null} onTv={() => setTvOpen(true)} />
    {tvOpen && <ShowOnTv game={game} pairTv={pairTv} onClose={() => setTvOpen(false)} />}
    {managing && <ManagePlayers game={game} busy={busy} onRemove={onRemove} onClose={() => setManaging(false)} />}
    <header className="speed-heading">
      <h1>⚡ SPEED POINTS</h1>
      {!finished && <div className="speed-line">
        <strong>ROUND {game.round}</strong>
        <span className="speed-mine">{me?.speed?.points || 0} / {SPEED.target} pts</span>
        <span role="timer">{reviewing ? `NEXT ${nextIn === null ? '' : Math.ceil(nextIn / 1000) + 's'}` : remaining !== null ? formatClock(remaining).join(':') : '--:--'}</span>
      </div>}
    </header>
    {finished && <div className="speed-final">
      <h2>{winnerLine(game)}</h2>
      {host ? <button className="primary-btn full" disabled={busy} onClick={() => void act('replay')}>PLAY AGAIN →</button>
        : <p>Waiting for the host to start a rematch…</p>}
    </div>}
    {finished || reviewing
      ? <SpeedStandings game={game} />
      : <>
        <div className="view-tabs" role="tablist" aria-label="Speed Points views">
          <button className={'view-tab' + (view === 'play' ? ' active' : '')} role="tab" aria-selected={view === 'play'} onClick={() => setView('play')}>MY BOARD</button>
          <button className={'view-tab' + (view === 'race' ? ' active' : '')} role="tab" aria-selected={view === 'race'} onClick={() => setView('race')}>STANDINGS</button>
        </div>
        {view === 'race' ? <SpeedStandings game={game} /> : <>
          <p className="speed-notice" role="status">{notice}</p>
          <button className="link-btn" onClick={onCustomize}>✦ Customize my board</button>
          <GuessPanel mine={myGuesses(game)} limit={SPEED.guesses} attempt={nextAttempt(game)} canSubmit={canSubmit}
            draft={draft} selected={selected} onSelect={setSelected} onColor={color} onClear={resetDraft}
            colorCount={game.colors === 8 ? 8 : 6} appearance={me?.appearance} peek={peek}
            onSubmit={() => { if (canSubmit && !draft.includes(null)) { play('message-sent-swish'); void act('guess', { colors: [...draft], puzzle: game.puzzle, round: game.round, attempt: nextAttempt(game) }); } }} />
          <p className="rally-private">🔒 Only you see your guesses. Everyone sees the answer when the round ends.</p>
        </>}
      </>}
  </div>;
}
