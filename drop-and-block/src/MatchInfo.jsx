import React from 'react';
import {AvatarBadge} from './looks.jsx';
import {teamOfSeat} from './rules.js';
import {SoundToggle} from './ArcadeSounds.jsx';
import {MatchScoreboard} from './MatchScoreboard.jsx';
import {SHIFT_EVERY} from './arcadeModes.js';
import {modeSummary,balancedRuleHint} from './modeCopy.js';
import {playerStatus} from './playView.js';
import {winRuleDisplay} from './winRule.js';

const icons=['','◆','●','▲','■','★','⬡','✦','✳','⬢'];
const moveVerb={blast:'used Blast on',block:'placed a Barrier in',freeze:'froze',shield:'shielded a chip in',bomb:'bombed',double:'double-dropped in'};

/**
 * The Info tab: everything a player may want to look up, in a fixed order
 * (rule → live status → players → latest → optional guides → settings).
 * The play view itself shows only the board, turn, timer and required actions.
 */
export function MatchInfo({game,winLength,speedState,arcadeSound}){
 const lobby=game.status==='lobby';
 const playing=game.status==='playing';
 const rule=winRuleDisplay({mode:game.mode,winLength,playerCount:game.players.length,lobby});
 const online=lobby||!!game.turnDeadline;
 const live=playing?liveStatus(game,speedState):[];
 const latest=[];
 if(game.lastMove){
  const who=game.players.find(p=>p.seat===game.lastMove.seat)?.name||'Player '+game.lastMove.seat;
  const earned=game.lastMove.earned>0?' · '+game.lastMove.earned+' line'+(game.lastMove.earned===1?'':'s'):'';
  latest.push(who+' '+(moveVerb[game.lastMove.kind]||'played')+' column '+(game.lastMove.column+1)+earned);
 }
 if(game.lastEvent)latest.push(game.lastEvent);
 if(game.rivalry?.lastCallout)latest.push(game.rivalry.lastCallout);
 if(game.sessionCallout&&game.status==='finished')latest.push(game.sessionCallout);
 return <div className="match-info">
  <section className="info-card info-rule">
   <h3>How to win</h3>
   <p className="info-rule-line"><strong>{rule.headline}</strong> {rule.outcome.toLowerCase()}<small>{rule.note}</small></p>
   <p>{modeSummary(game.mode)}</p>
   {lobby&&<p className="info-muted">{balancedRuleHint(game.mode)}</p>}
   {online&&<p className="info-muted">{game.mode==='speed'?'Rounds last 60 seconds; missing players are skipped.':'Turns last 60 seconds; a timed-out turn is skipped.'}</p>}
  </section>

  {live.length>0&&<section className="info-card"><h3>Right now</h3><ul className="info-list">{live.map(t=><li key={t}>{t}</li>)}</ul></section>}

  <section className="info-card">
   <h3>Players</h3>
   <ul className="info-players">{game.players.map(p=><li key={p.seat} className={(p.left||p.eliminated?'is-out':'')+(playing&&game.turnSeat===p.seat&&game.mode!=='speed'?' is-turn':'')}>
    <AvatarBadge id={p.avatarStyle||'sentinel'} small/>
    <span className={'tiny-disc seat-'+p.seat} aria-hidden="true">{icons[p.seat]}</span>
    <span className="info-player-name">{p.name}{game.mode==='team'&&<small> · Team {teamOfSeat(p.seat)===1?'Gold':'Blue'}</small>}</span>
    <span className="info-player-stat">{playerStat(game,p,speedState)}</span>
    <small className="info-player-status">{playerStatus(game,p)}{p.timedOutTurns>0?' · '+p.timedOutTurns+' missed':''}</small>
   </li>)}</ul>
  </section>

  {latest.length>0&&<section className="info-card"><h3>Latest</h3><ul className="info-list">{latest.map(t=><li key={t}>{t}</li>)}</ul></section>}

  {game.mode==='power'&&<details className="info-card info-more"><summary>Power-up guide</summary>
   <p>Drop chips to earn energy (EP), pick an unlocked power, then tap its target column. Each power uses your turn except Double Drop.</p>
   <dl className="info-powers">
    <dt>⇊ Double · 100 EP</dt><dd>Drop two chips, one at a time, on the same turn.</dd>
    <dt>❄ Freeze · 80 EP</dt><dd>Lock a column for everyone until your next turn. Chips already there stay.</dd>
    <dt>⬡ Shield · 70 EP</dt><dd>Protect your top chip in a column from one Bomb.</dd>
    <dt>✹ Bomb · 100 EP</dt><dd>Hit the top chip of a column and its row neighbours. Shatters ice.</dd>
   </dl>
  </details>}

  {!lobby&&<details className="info-card info-more"><summary>Board stats</summary><MatchScoreboard game={game}/></details>}

  {arcadeSound&&<section className="info-card info-settings"><h3>Settings</h3><SoundToggle enabled={arcadeSound.enabled} onToggle={arcadeSound.toggle}/></section>}
 </div>;
}

export function liveStatus(game,speedState){
 const out=[];
 if(game.mode==='speed')out.push('Round '+(game.roundNumber||1)+' · '+speedState.playedCount+'/'+speedState.playerCount+' played');
 if(game.mode==='elimination')out.push('Round '+(game.roundNumber||1)+' · '+game.players.filter(p=>!p.eliminated&&!p.left).length+' survivors');
 if(game.mode==='collapse')out.push('Bottom row has dropped '+(game.floorClears||0)+' time'+(game.floorClears===1?'':'s'));
 if(game.mode==='gravity'){
  const left=SHIFT_EVERY-((game.gravity?.drops||0)%SHIFT_EVERY);
  out.push('Next shift '+(game.gravity?.nextDirection?.toUpperCase()||'LEFT')+' in '+left+' drop'+(left===1?'':'s'));
 }
 if(game.mode==='power'&&game.power?.frozen)out.push('Column '+(game.power.frozen.column+1)+' is frozen until Player '+game.power.frozen.owner+'’s next turn');
 return out;
}

export function playerStat(game,p,speedState){
 if(game.mode==='territory')return (p.score||0)+' pts';
 if(game.mode==='power'&&game.power?.energy){
  const ep=game.power.energy[p.seat-1]||0;
  return <span className="info-ep"><span className="info-ep-track" aria-hidden="true"><i style={{width:ep+'%'}}/></span><b>{ep}</b> EP</span>;
 }
 if(game.mode==='chaos')return (p.chaosBlockUsed?'⬢ used':'⬢ 1')+' · '+(p.chaosBlastUsed?'✹ used':'✹ 1');
 if(game.mode==='speed'&&game.status==='playing'&&speedState.submitted.has(p.seat))return '#'+(speedState.positionBySeat.get(p.seat)||'?');
 return null;
}
