import React, {useState} from 'react';
import {MatchRoomBar} from '../screens/MatchHeader.jsx';
import {ShowOnTv} from '../screens/ShowOnTv.jsx';
import {ManagePlayers} from '../screens/ManagePlayers.jsx';
import {GuessPanel} from '../screens/GuessPanel.jsx';
import {RelayBoards, RelayScoreboard, RelayHistory, relayTeamName} from './RelayBoards.jsx';
import {RallyProgress, RallyHistory} from './RallyProgress.jsx';
import {canSubmitGuess, myGuesses, nextAttempt, placeColor, remainingTime, formatClock} from '../game/selectors.js';
import {useAdminView, usePeek} from '../admin.js';
import {play} from '../sound/sfx.js';

export function RallyMatch({state,onShare,onRemove,onLeave,onCustomize}) {
 const {game,busy,clock,offset,draft,setDraft,selected,setSelected,resetDraft,act,pairTv}=state;
 const [tvOpen,setTvOpen]=useState(false),[managing,setManaging]=useState(false),[view,setView]=useState('play');
 const relay=game.mode==='relay', turn=game.players.find(p=>p.id===game.turnId);
 const host=game.me===game.hostId, finished=game.status==='finished';
 const synchronized=relay && Array.isArray(game.relayResults);
 const reviewing=synchronized && Boolean(game.relayReviewAt);
 const adminOn=useAdminView();
 const peek=usePeek(adminOn && relay && !finished && game.runState==='racing' && view==='play',
   {code:game.code,puzzle:game.puzzle,stage:game.stage},game.stage);
 const remaining=remainingTime(game,clock,offset);
 const relayStatus = game.runState !== 'racing' ? (synchronized ? 'Your team is out of guesses for this puzzle. Waiting for the result…' : 'Your run ended. Watch Race Progress for the result.')
   : remaining === 0 ? 'Time’s up. Updating results…'
   : game.me === game.turnId ? 'Your turn to submit'
   : (turn?.name || 'Your teammate') + ' submits next. You can help with the clues below.';
 const canSubmit=canSubmitGuess(game,{busy,remainingMs:remaining});
 const appearance=game.players.find(p=>p.id===game.me)?.appearance;
 function color(c){if(!canSubmit)return;const n=placeColor(draft,selected,c);setDraft(n.draft);setSelected(n.selected);play('pop-bubble');}
 return <div className="rally-match">
   <MatchRoomBar game={game} onShare={onShare} onLeave={onLeave} onPlayers={host?()=>setManaging(true):null} onTv={()=>setTvOpen(true)}/>
   {tvOpen&&<ShowOnTv game={game} pairTv={pairTv} onClose={()=>setTvOpen(false)}/>}
   {managing&&<ManagePlayers game={game} busy={busy} onRemove={onRemove} onClose={()=>setManaging(false)}/>}
   <header className="rally-heading"><p className="eyebrow">{synchronized ? 'FOUR PUZZLES · ONE POINT PER SOLVE' : 'FOUR CODES. ONE FINISH LINE.'}</p><h1>⚑ {relay?'RALLY RELAY':'CODE RALLY'}</h1>
     {!finished && !reviewing && <div className="rally-stage-line"><strong>STAGE {game.stage} OF 4</strong><span role="timer">{game.runState==='racing'&&remaining!==null?formatClock(remaining).join(':'):(synchronized?'WAITING':'RUN ENDED')}</span></div>}
   </header>
   {synchronized && !reviewing && !finished && view==='play' && <RelayScoreboard teams={game.teams} />}
   {!finished&&!reviewing&&<div className="view-tabs" role="tablist" aria-label="Rally views">
     <button className={'view-tab'+(view==='play'?' active':'')} role="tab" aria-selected={view==='play'} onClick={()=>setView('play')}>{relay?'TEAM BOARD':'MY BOARD'}</button>
     <button className={'view-tab'+(view==='race'?' active':'')} role="tab" aria-selected={view==='race'} onClick={()=>setView('race')}>RACE PROGRESS</button>
   </div>}
   {synchronized && !reviewing && !finished && <RelayHistory game={game} />}
   {finished||reviewing||view==='race'?(relay?<RelayBoards game={game} clock={clock} offset={offset}/>:<RallyProgress game={game} clock={clock} offset={offset}/>):<>
     <div className="rally-stage-notice" role="status">{relay?relayTeamName(game.team)+' · '+relayStatus:game.runState==='out'?'Your run has ended. Watch the race to see who wins.':`Stage ${game.stage}: solve this ${game.slots}-ball code to advance.`}</div>
     <button className="link-btn" onClick={onCustomize}>✦ Customize my board</button>
     <GuessPanel mine={myGuesses(game)} limit={6} attempt={nextAttempt(game)} canSubmit={canSubmit} draft={draft} selected={selected} onSelect={setSelected} onColor={color} onClear={resetDraft} appearance={appearance} peek={peek}
       onSubmit={()=>{if(canSubmit&&!draft.includes(null)){play('message-sent-swish');void act('guess',{colors:[...draft],puzzle:game.puzzle,stage:game.stage,attempt:nextAttempt(game)});}}}/>
     <p className="rally-private">{relay?'Both teams solve the same puzzles. Your team and the shared TV can see your guesses as you play.':'🔒 Your guesses stay private during the race.'}</p>
   </>}
   {synchronized && finished && <RelayHistory game={game} />}
   {finished&&<>{host&&<button className="primary-btn full" disabled={busy} onClick={()=>void act('replay')}>PLAY AGAIN →</button>}{!relay&&<RallyHistory game={game}/>}</>}
 </div>;
}
