import React,{useEffect,useState} from 'react';
import {clockText} from './turnClockMath.js';
import {remainingTurnMs} from './roomTiming.js';

// Server timestamps are authoritative. We compute a relative countdown so
// device clock drift does not let a phone or TV control when a turn expires.
export function TurnClock({game,inline=false}) {
 const estimate=()=>{const ms=remainingTurnMs(game);return ms===null?null:Math.ceil(ms/1000);};
 const [remaining,setRemaining]=useState(estimate);
 useEffect(()=>{
  const began=performance.now();
  const tick=()=>{
   const ms=remainingTurnMs(game);
   const elapsed=Number.isFinite(game.clockReceivedAt)?0:performance.now()-began;
   setRemaining(ms===null?null:Math.max(0,Math.ceil((ms-elapsed)/1000)));
  };
  tick();
  if(game.status!=='playing')return undefined;
  const timer=window.setInterval(tick,200);
  return ()=>window.clearInterval(timer);
 },[game.turnDeadline,game.serverNow,game.clockReceivedAt,game.clockLatencyMs,game.status]);
 if(game.status!=='playing'||remaining===null)return null;
 const urgent=remaining<=10;
 if(inline)return <span className={'turn-inline-clock'+(urgent?' clock-urgent':'')} role="timer"
   aria-label={'Turn time remaining '+clockText(remaining)}>{clockText(remaining)}</span>;
 const current=game.players.find(p=>p.seat===game.turnSeat);
 const isSpeed=game.mode==='speed';
 return <div className={'turn-clock'+(urgent?' clock-urgent':'')} role="timer" aria-label="Turn time remaining">
  <span><span className="clock-dot"/> {isSpeed?'All players · Round '+(game.roundNumber||1):current?.name||'Current player'} · {isSpeed?'Round timer':'Turn timer'}</span>
  <strong>{clockText(remaining)}</strong>
  <span className="clock-rules">{game.turnSkips>0?game.turnSkips+(isSpeed?' missed drop':' missed turn')+(game.turnSkips===1?'':'s')+' · ':''}{isSpeed?'All players get one drop · Missing players skip at zero':'Timeout skips the turn'}</span>
 </div>;
}
