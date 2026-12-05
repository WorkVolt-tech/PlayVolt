import React from 'react';
import {Board} from './App.jsx';
import {TurnClock} from './TurnClock.jsx';
import {MatchSpotlight} from './MatchSpotlight.jsx';
import {SpeedStartSignal,useSpeedStartSignal} from './SpeedStartSignal.jsx';
import {useEliminationReset} from './EliminationReset.jsx';
import {useArcadeMatchSounds} from './ArcadeSounds.jsx';
import {speedRoundState} from './speedRound.js';
import {isNoContest} from './hostControls.js';
import {teamOfSeat} from './rules.js';
import {liveStatus} from './MatchInfo.jsx';
import {modeName} from './modeCopy.js';

const moveVerb={blast:'used Blast on',block:'placed a Barrier in',freeze:'froze',shield:'shielded a chip in',bomb:'bombed',double:'double-dropped in'};

/**
 * TV spectator view of a running or finished match. Fixed layout for a
 * television: one header line, one status bar, the largest possible board,
 * one event line. Players and the room code live in the sidebar.
 * Read-only: no controls, rules text, statistics or settings here.
 */
export function TvMatch({game,soundEnabled=false}){
 const speedSignal=useSpeedStartSignal(game);
 const eliminationReset=useEliminationReset(game);
 useArcadeMatchSounds(game,speedSignal,soundEnabled);
 const speedState=speedRoundState(game,null);
 const winLength=game.winLength===3?3:4;
 const isSpeed=game.mode==='speed';
 const playing=game.status==='playing';
 const turnPlayer=game.players.find(p=>p.seat===game.turnSeat);

 let status;
 if(game.status==='finished')status=<MatchSpotlight game={game}/>;
 else if(game.status==='cancelled')status=<div className="tv-turn-bar">{isNoContest(game)?'No Contest · no winner or trophies':'Room closed by the host'}</div>;
 else if(eliminationReset.active)status=<div className="tv-turn-bar is-alert">Arena reset · next round in {eliminationReset.seconds}…</div>;
 else if(isSpeed&&speedSignal.phase!=='active')status=<SpeedStartSignal signal={speedSignal} round={game.roundNumber||1}/>;
 else if(isSpeed)status=<div className="tv-turn-bar"><span className="tv-turn-kicker">⚡ Round {game.roundNumber||1}</span>
   <strong>{speedState.playedCount}/{speedState.playerCount} dropped</strong><TurnClock game={game} inline/></div>;
 else status=<div className={'tv-turn-bar turn-seat-'+game.turnSeat}><span className="tv-turn-kicker">▶ Now playing</span>
   <strong>{turnPlayer?.name||'Player '+game.turnSeat}{game.mode==='team'&&turnPlayer?<small> · Team {teamOfSeat(turnPlayer.seat)===1?'Gold':'Blue'}</small>:null}</strong>
   {game.power?.doublePending?<span className="tv-turn-note">Double Drop {3-game.power.doublePending}/2</span>:null}
   <TurnClock game={game} inline/></div>;

 const ticker=[];
 // The status bar already shows speed-round progress; don't repeat it.
 if(playing&&!eliminationReset.active&&!isSpeed)ticker.push(...liveStatus(game,speedState));
 const event=game.lastEvent&&!eliminationReset.active?game.lastEvent:game.rivalry?.lastCallout||lastMoveText(game);
 if(event&&game.status!=='finished')ticker.unshift(event);

 return <div className="tv-match">
  <div className="tv-match-head"><strong>{modeName(game.mode)}</strong><span>Match {game.matchNumber||1}</span><span>Connect {winLength}{game.mode==='territory'?' to score':game.mode==='elimination'?' to eliminate':' to win'}</span></div>
  {status}
  <Board board={game.board} width={game.width} height={game.height} turn={game.turnSeat} me={null}
   onDrop={()=>{}} disabled readOnly teamMode={game.mode==='team'} players={game.players}
   boardTheme={game.hostBoardTheme} lastMove={game.lastMove} winnerSeat={game.winnerSeat}
   status={game.status} mode={game.mode} matchNumber={game.matchNumber||1} moveCount={game.moveCount||0}
   floorClears={game.floorClears||0} speedOrder={game.speedOrder||[]} speedPreviousOrder={game.speedPreviousOrder||[]}
   soundEnabled={soundEnabled} winLength={winLength} eliminationReset={eliminationReset} eliminationGame={game}
   power={game.mode==='power'?game.power:null}/>
  {ticker.length>0&&<div className="tv-ticker" role="status">{ticker.slice(0,2).map(t=><span key={t}>{t}</span>)}</div>}
 </div>;
}

function lastMoveText(game){
 if(!game.lastMove)return '';
 const who=game.players.find(p=>p.seat===game.lastMove.seat)?.name||'Player '+game.lastMove.seat;
 return who+' '+(moveVerb[game.lastMove.kind]||'played')+' column '+(game.lastMove.column+1);
}
