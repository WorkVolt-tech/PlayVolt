import React, { useState } from 'react';
import { RallyStages } from '../rally/RallyProgress.jsx';
import { speedRulesLine } from '../speed/SpeedBoards.jsx';
import { MODES } from '../game/constants.js';
import { Peg } from '../components/Peg.jsx';
import { PlayerAvatar } from '../components/PlayerAvatar.jsx';
import { play } from '../sound/sfx.js';
import { ShowOnTv } from './ShowOnTv.jsx';
import { InviteFriends } from '../social/InviteFriends.jsx';
import { PlayerNameWithWins, LeaderLine } from '../components/WinsBadge.jsx';
import { winLeaders } from '../game/selectors.js';

// Waiting room: code/invite, chosen mode, players and ready/start controls.
export function Lobby({ game, busy, act, pairTv, signedIn, onCopy, onShare, onRemove, onCustomize }) {
  const activePlayers = (game.players || []).filter((player) => player.active);
  const me = activePlayers.find((player) => player.id === game.me);
  const leaders = winLeaders(game.players);
  const host = game.hostId === game.me;
  const relay = game.mode === 'relay';
  const relayTeam = (player, index) => player.relayTeam ?? index % 2;
  const bothTeams = !relay || new Set(activePlayers.map(relayTeam)).size === 2;
  const allReady = activePlayers.length >= 2 && activePlayers.every((player) => player.ready);
  const readyCount = activePlayers.filter((player) => player.ready).length;
  const [tvOpen, setTvOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  return <>
    <h1 className="page-title">Your room</h1>
    <div className="surface lobby-code"><strong>{game.code}</strong><div className="invite-actions">
      <button className="outline-btn" onClick={() => { play('select-item'); onCopy(game.code, 'Room code copied!'); }}>▣ Copy Code</button>
      <button className="outline-btn" onClick={() => { play('select-item'); onShare(); }}>↗ Share link</button>
    </div>
    <button className="style-room-button" type="button" onClick={onCustomize}>✦ Customize my board &amp; avatar</button>
      {<button type="button" className="primary-btn full invite-friends-btn" onClick={() => { play('drawer-open'); setInviting(true); }}>
        👥 Invite friends <span>→</span></button>}
      {game.displayToken && <button type="button" className="outline-btn full tv-button" onClick={() => { play('drawer-open'); setTvOpen(true); }}>
        📺 Show on TV</button>}
    </div>
    {inviting && <InviteFriends game={game} signedIn={signedIn} onClose={() => { play('drawer-close'); setInviting(false); }} />}
    {tvOpen && <ShowOnTv game={game} pairTv={pairTv} onClose={() => { play('drawer-close'); setTvOpen(false); }} />}
    <div className="surface lobby-mode"><Peg value={MODES[game.mode].color} tiny />
      <div><strong>{MODES[game.mode].label}</strong><p>{MODES[game.mode].hint}</p></div></div>
    <div className="surface">
      <LeaderLine players={activePlayers} leaders={leaders} me={game.me} />
      <div className="panel-title"><h2>Players</h2><span>{readyCount} READY · {activePlayers.length} / {MODES[game.mode].maxPlayers}</span></div>
      {game.mode === 'classic' && <p className="classic-note">↪ Classic is a 2-player duel. For more friends, start a Reveal, Timed Reveal or Rush room.</p>}
      {['rally', 'relay'].includes(game.mode) && <RallyStages mode={game.mode} />}
      {game.mode === 'speed' && <p className="classic-note">⚡ First to 60 points wins. Points per code: {speedRulesLine}.{activePlayers.length > 3 ? ' 4+ players: 8 colors this game.' : ''}</p>}
      {!['classic', 'rally', 'relay', 'speed'].includes(game.mode) && <p className="classic-note colors-note">{activePlayers.length > 3
        ? <><Peg value={6} tiny /><Peg value={7} tiny /> {activePlayers.length >= 9 ? '9+ players: a 6-ball code with 8 colors.'
            : activePlayers.length >= 7 ? '7+ players: a 5-ball code with 8 colors.' : '4+ players: 8 colors this game (orange and pink join).'}</>
        : '4+ players: 8 colors. 7+ players: 5-ball code. 9+: 6 balls.'}</p>}
      <div className="player-list">
        {activePlayers.map((player, index) => <div className="player-item" key={player.id}>
          <PlayerAvatar player={player} />
          <div className="player-info"><div className="player-name"><PlayerNameWithWins player={player} leaders={leaders} suffix={player.id === game.me ? ' (YOU)' : ''} /></div>
            <div className="player-description">{player.id === game.hostId ? <span className="host-badge">★ HOST</span> : 'PLAYER ' + player.seat}{relay && (relayTeam(player, index) === 0 ? ' · TEAM BLUE' : ' · TEAM GOLD')}</div>
            {relay && host && <select className="relay-team-picker" aria-label={`Team for ${player.name}`}
                disabled={busy} value={player.relayTeamChoice ?? 'auto'}
                onChange={e => void act('relay_team', {
                  playerId: player.id, team: e.target.value === 'auto' ? 'auto' : Number(e.target.value),
                })}>
              <option value="auto">Auto</option>
              <option value="0">Team Blue</option>
              <option value="1">Team Gold</option>
            </select>}
          </div>
          {player.away
            ? <span className="ready-pill away">◌ AWAY</span>
            : <span className={'ready-pill' + (player.ready ? '' : ' wait')}>
                {player.ready ? '● READY' : '○ WAITING'}
              </span>}
          {host && player.id !== game.me && <button type="button" className="remove-btn" disabled={busy}
            aria-label={`Remove ${player.name}`} onClick={() => onRemove(player)}>✕</button>}
        </div>)}
        {activePlayers.length < 2 && <div className="player-item open-seat">
          <span className="open-seat-icon">＋</span>
          <div className="player-info"><div className="player-name">Waiting for a friend…</div>
            <div className="player-description">Share the code or invite link</div></div>
        </div>}
      </div>
      <div className="ready-meter" role="progressbar" aria-label="Players ready" aria-valuemin={0}
        aria-valuemax={activePlayers.length} aria-valuenow={readyCount}>
        <span style={{ width: `${activePlayers.length ? readyCount / activePlayers.length * 100 : 0}%` }} />
      </div>
      <p className="lobby-help">{activePlayers.length < 2
        ? 'Invite at least one friend with your room code to start.'
        : !bothTeams ? 'Put at least one player on each team.'
        : allReady ? 'Everybody is ready. Time to crack the code!' : 'Wait for everybody to mark themselves ready.'}</p>
      {!host && <button className="outline-btn full" disabled={busy}
          onClick={() => { play(me?.ready ? 'toggle-switch-off' : 'toggle-switch-on'); void act('ready', { ready: !me?.ready }); }}>
          {me?.ready ? 'NOT READY' : "I'M READY"}
        </button>}
      {host && <button className="primary-btn" disabled={busy || !allReady || !bothTeams}
          onClick={() => { play('click-crisp-primary'); void act('start', { maxColors: 8, maxSlots: 6, relaySynchronized: game.mode === 'relay' }); }}>Start Game<span>→</span></button>}
    </div>
  </>;
}
