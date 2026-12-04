import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { activeScreen, connection, lobbyModel, scoreModel, votingModel } from './viewStore.js';

export function Screen({ id, children }) {
  const screen = useSyncExternalStore(activeScreen.subscribe, activeScreen.getSnapshot);
  return <div id={id} className={'screen' + (screen === id ? ' active' : '')}>{children}</div>;
}
export function ConnectionStatus() {
  const status = useSyncExternalStore(connection.subscribe, connection.getSnapshot);
  return <div id="connectionStatus" className={'connection-status ' + status}><div className="pulse-dot"/><span>{status === 'online' ? 'Live' : status === 'offline' ? 'Offline' : 'Connecting...'}</span></div>;
}
const avatar = (name, color, style = {}) => ({ ...style, background: color(name).replace(/^background:\s*/, '') });
function LobbyGrid({ model, color }) {
  if (!model.players.length) return <div style={{gridColumn:'1/-1',padding:20,textAlign:'center',color:'#a0a0a0'}}>No players yet</div>;
  return model.players.map(p => <div key={p.id} className={'player-card' + (p.id === model.me ? ' current-user' : '')}>
    <div className="player-avatar" style={avatar(p.name,color)}>{p.name.charAt(0).toUpperCase()}</div>
    <div className="player-name">{p.name}</div>
    <div className="player-status">{p.is_host ? '👑 Host' : '🎮 Player'}</div>
  </div>);
}
function Scoreboard({ model }) {
  return model.map(p => <div key={p.id} className={'score-item' + (p.leading ? ' leading' : '')} id={'score-' + p.id}>
    <div className="score-value">{p.leading ? '👑 ' : ''}{p.score}</div>
    <div className="score-name">{p.name}</div>
    <div className="score-progress"><div className="score-progress-fill" style={{width:p.percent+'%'}}/></div>
  </div>);
}
function VotingStatus({ model, color }) {
  return model.map(p => <div key={p.id} className={'player-card' + (p.voted ? ' voted' : '')} style={{padding:8}}>
    <div className="player-avatar" style={avatar(p.name,color,{width:35,height:35,fontSize:'1rem'})}>{p.name.charAt(0).toUpperCase()}</div>
    <div style={{fontSize:'0.7rem',marginTop:3}}>{p.voted ? '✅' : '⏳'}</div>
  </div>);
}
function VoteOptions({ model, color, onVote }) {
  return model.map(p => <div key={p.id} className="vote-option" id={'vote-' + p.id} role="button" tabIndex={0}
    onClick={() => onVote(p.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onVote(p.id); } }}>
    <div style={avatar(p.name,color,{width:44,height:44,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.2rem',fontWeight:'bold',color:'#fff',margin:'0 auto 6px'})}>{p.name.charAt(0).toUpperCase()}</div>
    <div style={{fontWeight:700,fontSize:'0.95rem'}}>{p.name}{p.me && <> <span style={{opacity:0.6,fontSize:'0.75rem'}}>(You)</span></>}</div>
  </div>);
}
export function installReactViews() {
  const roots = new Map();
  let revision = 0;
  function paint(id, Component, props) {
    const target = document.getElementById(id);
    if (!target) return;
    if (!roots.has(id)) roots.set(id, createRoot(target));
    // Legacy animation hooks expect freshly created cards each time. A new key
    // also discards temporary selected/voted classes applied outside React.
    flushSync(() => roots.get(id).render(<Component key={++revision} {...props}/>));
  }
  window.__wtwViews = {
    showScreen(id) { flushSync(() => activeScreen.set(id)); },
    connection(online) { flushSync(() => connection.set(online ? 'online' : 'offline')); },
    lobby(state, minPlayers, color) { paint('lobbyPlayers', LobbyGrid, {model:lobbyModel(state,minPlayers),color}); },
    scores(state, goal) { paint('scoreboard', Scoreboard, {model:scoreModel(state,goal)}); },
    voting(state, color) { paint('votingStatus', VotingStatus, {model:votingModel(state),color}); },
    options(state, color, onVote) { paint('voteOptions', VoteOptions, {model:votingModel(state),color,onVote}); }
  };
  paint('lobbyPlayers', () => <div className="empty-state" style={{gridColumn:'1/-1',padding:20}}><div className="empty-state-icon">👥</div><p>Waiting for players...</p></div>, {});
}
