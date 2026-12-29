import React,{useEffect,useRef,useState} from 'react';
import {availableDefenses,packageAllowed,TICK_SECONDS,type Defense,type DefensePackage,type OffenseFormation,type Replay} from '../shared/simulation';
import {simulatePlay,availableAttacks,canPlay,playPackage,playFormation,chosenFormation,type Attack} from '../shared/specialTeams';
import {PackagePicker} from './PackagePicker';
import {FormationPicker} from './FormationPicker';
import {settle,yardsToGo,penaltyOptions,settlePenalty,opponent,type Settlement,type Match} from '../shared/football';
import {runClock} from '../shared/gameClock';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {routeTrails,useRouteToggle} from './routeOverlay';
import {stagedPlay} from './stageReplay';
import {useCloseUp} from './matchLook';
import {samplePresentationFrame,presentationEnd,initialPresentationFrame,touchbackReadyField} from './playback';
import {usePlayContinuity} from './usePlayContinuity';
import {Field} from './Field';
import {PlaybookPicker} from './PlaybookPicker';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
import {practiceCopy,outcomeCopy,eventCopy,penaltyAnnouncement,timeoutLine,periodLabel,finalLine,packageLine,formationLine} from './practiceCopy';
const initial=exhibitionStart();
/** Owner request 2026-12-23: plays are called by the coach AI unless the coach following the game picks one. */
export const AUTOPLAY_SECONDS=8,PLAY_CLOCK_SECONDS=20;
/** Same seeding as the server's AI calls (scrimmageSeries/registeredMatchController). */
export function aiSeed(m:Match){return (Math.imul(m.playNumber+1,0x9e3779b9)^m.seconds^Math.round(m.ball*100))>>>0;}
export function aiCalls(m:Match){const attacks=availableAttacks(m),seed=aiSeed(m);
 return {offense:attacks.length?chooseCoachAttack(m,seed,{},attacks):attacks[0],defense:chooseCoachDefense(m,seed^0x444546)};}
export function Practice({lang,onBack}:{lang:'en'|'fr';onBack:()=>void}){
 const t=practiceCopy[lang];
 // The coach's own calls for one down (play number); otherwise the AI's calls are used.
 const [coach,setCoach]=useState<{play:number;offense?:Attack;defense?:Defense;defensePackage?:DefensePackage;offenseFormation?:OffenseFormation}>({play:-1});
 // Step 117: QB audibles, on unless the coach turns them off (kept across downs).
 const [audiblesOff,setAudiblesOff]=useState(false);
 const [autoplay,setAutoplay]=useState(true);const autoplayRef=useRef(autoplay);autoplayRef.current=autoplay;
 const [current,setCurrent]=useState<Match>(initial);
 const [played,setRun]=useState<{replay:Replay;settlement:Settlement;before:Match;decision?:'accept'|'decline';defensePackage:DefensePackage;offenseFormation:OffenseFormation}|null>(null);
 const run=stagedPlay(played);
 const [tick,setTick]=useState(0),[playing,setPlaying]=useState(false),[full,setFull]=useState(false),[error,setError]=useState(false);
 const leadRef=useRef(0);
 const [remaining,setRemaining]=useState(20);const deadline=useRef<number|null>(null),snapping=useRef(false);
 // Continuous action (presentation only): pre-snap shift before the replay, reset after it.
 const replayEnded=Boolean(run&&tick>=presentationEnd(run.replay.frames,run.replay.endReason)+leadRef.current);
 // Step 74: only a penalty with a real choice waits — a pre-snap foul (false start, offside, delay of game) is enforced
 // at once, so the field walks to the new spot (it used to stay frozen at the old line of scrimmage).
 const pendingPenalty=Boolean(run&&run.replay.result.kind==='penalty'&&!run.decision&&penaltyOptions(run.before,run.replay.result)?.declined);
 const flow=usePlayContinuity({replayKey:run?.replay??null,frames:run?.replay.frames,events:run?.replay.events,motion:run?.replay.motion,after:run?.settlement,completed:replayEnded,hold:pendingPenalty});
 leadRef.current=flow.lead;
 const last=presentationEnd(run?.replay.frames,run?.replay.endReason)+flow.lead;
 useEffect(()=>{
  if(!playing||!run)return;
  let previous:number|undefined,request=0;
  const animate=(now:number)=>{
   const delta=previous===undefined?0:Math.min(100,now-previous);previous=now;
   setTick(v=>Math.min(last,v+delta/(TICK_SECONDS*1000)));
   request=requestAnimationFrame(animate);
  };
  request=requestAnimationFrame(animate);return()=>cancelAnimationFrame(request);
 },[playing,run,last]);
 useEffect(()=>{if(playing&&tick>=last)setPlaying(false);},[playing,tick,last]);
 function snap(delayOfGame=false){
  if(pending||snapping.current||run&&!done)return;
  snapping.current=true;deadline.current=null;
  try{const previous=run?.settlement.match;const before=previous&&canPlay(previous)?previous:previous?exhibitionStart():current;
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];const choices=availableAttacks(before),ai=aiCalls(before),mine:{offense?:Attack;defense?:Defense;defensePackage?:DefensePackage;offenseFormation?:OffenseFormation;audiblesOff?:boolean}=coach.play===before.playNumber?coach:{};
   const attack=mine.offense&&choices.includes(mine.offense)?mine.offense:ai.offense,defense=mine.defense&&availableDefenses(before).includes(mine.defense)?mine.defense:ai.defense;
   // Step 102: the coach's personnel package (defense), when he picked one; otherwise the situational package.
   const pkg=mine.defensePackage&&packageAllowed(before)?mine.defensePackage:undefined;
   // Step 115: the coach's formation (offense), or Auto's situational one.
   const form=chosenFormation(before,mine.offenseFormation);
   const replay=simulatePlay(before,attack,defense,seed,{...(delayOfGame?{delayOfGame:true}:{}),...(pkg?{defensePackage:pkg}:{}),...(form?{offenseFormation:form}:{}),audibles:!audiblesOff});
   setCurrent(before);setRun({replay,settlement:runClock(before,settle(before,replay.result),replay),before,defensePackage:playPackage(before,attack,pkg,form),offenseFormation:playFormation(before,attack,form)});setTick(0);setPlaying(true);setError(false);
  }catch{setError(true);setPlaying(false);}finally{snapping.current=false;}
 }
 const done=Boolean(run&&tick>=last);
 const nextSpot=touchbackReadyField(run?.settlement,done);
 const replayTick=tick-flow.lead;
 const sampled=run?samplePresentationFrame(run.replay.frames,replayTick,run.replay.events):null;
 const frame=run?(flow.shiftFrame(tick)??(done?flow.reset??nextSpot?.frame:null)??sampled!):initialPresentationFrame(current);
 // Step 97: the route overlay shows only while the replay itself is on screen (not the walk back to the huddle).
 const [routesOn,toggleRoutes]=useRouteToggle(),[closeUp,toggleCloseUp]=useCloseUp();
 const routes=routesOn&&run&&frame===sampled?routeTrails(run.replay.frames,replayTick):undefined;
 flow.show(frame);
 const penalty=run?.replay.result.kind==='penalty'?run.replay.result:null;
 const options=done&&run&&penalty&&!run.decision?penaltyOptions(run.before,penalty):null;
 const pending=Boolean(options?.declined);
 function decide(decision:'accept'|'decline'){
  setRun(v=>{
   if(!v||v.decision||v.replay.result.kind!=='penalty')return v;
   return {...v,decision,settlement:settlePenalty(v.before,v.replay.result,opponent(v.replay.result.foul.team),decision)};
  });
 }
 const describe=(s:Settlement)=>{
  const m=s.match,team=m.possession==='home'?t.home:t.away;
  const yard=m.ball<=50?t.home:t.away;
  return outcomeCopy[lang][s.outcome]+' · '+t.home+' '+m.score.home+' – '+m.score.away+' '+t.away+(m.phase==='scrimmage'?' · '+team+' · '+t.down+' '+m.down+' / '+Math.ceil(yardsToGo(m))+' · '+yard+' '+Math.round(Math.min(m.ball,100-m.ball))+' '+t.yard:'');
 };
 const display=done&&run&&!pending?run.settlement.match:current;
 const seriesEnded=Boolean(done&&run&&!pending&&!canPlay(run.settlement.match));
 const lastEvent=flow.preSnapEvent(tick)??run?.replay.events.filter(e=>e.tick<=replayTick).at(-1);
 const shownFoul=run?.replay.events.filter(e=>e.tick<=replayTick&&e.foul).at(-1)?.foul;
 const locked=Boolean(run&&!done)||pending;
 const choices=availableAttacks(seriesEnded?initial:display);
 const board=seriesEnded?initial:display,ai=aiCalls(board),mine:{offense?:Attack;defense?:Defense;defensePackage?:DefensePackage;offenseFormation?:OffenseFormation}=coach.play===board.playNumber?coach:{};
 const selected=mine.offense&&choices.includes(mine.offense)?mine.offense:ai.offense;
 const defenses=availableDefenses(board),selectedDefense=mine.defense&&defenses.includes(mine.defense)?mine.defense:ai.defense;
 // Picking a play gives the coach at least the full play clock to finish his call.
 // Browsing the playbook counts too: a coach looking at plays is about to make his call.
 const engage=()=>{if(deadline.current!==null){deadline.current=Math.max(deadline.current,Date.now()+PLAY_CLOCK_SECONDS*1000);setRemaining(Math.ceil((deadline.current-Date.now())/1000));}};
 const pickPackage=(v:DefensePackage|undefined)=>{setCoach(c=>({...(c.play===board.playNumber?c:{}),play:board.playNumber,defensePackage:v}));engage();};
 const pickFormation=(v:OffenseFormation|undefined)=>{setCoach(c=>({...(c.play===board.playNumber?c:{}),play:board.playNumber,offenseFormation:v}));engage();};
 const pick=(side:'offense'|'defense',v:string)=>{setCoach(c=>({...(c.play===board.playNumber?c:{}),play:board.playNumber,[side]:v}));engage();};
 // Local practice uses a real 20-second choice window. It is not game-clock time.
 const snapRef=useRef(snap);snapRef.current=snap;
 useEffect(()=>{
  if(locked||seriesEnded){deadline.current=null;return;}
  // Autoplay: the AI's call (or the coach's, if he picked one) snaps when the short window runs out. Autoplay off: the
  // coach calls it under the real play clock, and letting it expire is delay of game (Step 74).
  const span=autoplay?AUTOPLAY_SECONDS:PLAY_CLOCK_SECONDS;
  deadline.current=Date.now()+span*1000;setRemaining(span);
  const timer=setInterval(()=>{if(deadline.current===null)return;const left=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setRemaining(left);if(left===0){deadline.current=null;snapRef.current(!autoplayRef.current);}},200);
  return()=>{clearInterval(timer);deadline.current=null;};
 },[locked,seriesEnded,display.playNumber,autoplay]);
 return <div className="practice">
  <div className="practice-heading"><button onClick={onBack}>{t.back}</button><strong>{t.title}</strong><span className="field-views"><button onClick={()=>{if(full)setFull(false);if(!full||!closeUp)toggleCloseUp();}} aria-pressed={closeUp&&!full}>{lang==='fr'?'Gros plan':'Close-up'}</button><button onClick={toggleRoutes} aria-pressed={routesOn}>{t.routes}</button><button onClick={()=>setFull(v=>!v)} aria-pressed={full}>{full?t.follow:t.full}</button></span></div>
  <div className="practice-score"><span>{t.home} <b>{display.score.home}</b></span><span>{periodLabel(display)} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {t.away}</span></div>
  <div className="practice-status practice-down"><span>{t.down} {display.down} · {t.toGo} {Math.ceil(yardsToGo(display))}{formationLine(lang,display,run&&!done?run.offenseFormation:display===board?mine.offenseFormation:undefined)}{packageLine(lang,display,run&&!done?run.defensePackage:display===board?mine.defensePackage:undefined)}</span><span>{t.ball} {Math.round(display.ball)} {t.yard}</span></div>
  {/* Owner report 2026-12-21: once the play is over (and no penalty decision is pending) the line of scrimmage and the
      first-down line move to the new spot with the ball, during the huddle — not at the next snap. */}
  <Field frame={frame} match={nextSpot?.match??(run?(done&&!pendingPenalty?run.settlement.match:run.before):current)} full={full} label={t.field} routes={routes} close={closeUp}/>
  {/* Step 98: the side panel. Invisible in portrait (display:contents); in landscape it sits beside the field and only
      the play picker scrolls, so Run play stays on screen. */}
  <div className="practice-side">
  {shownFoul&&<div role="status" style={{background:'#f5d34d',color:'#191919',borderRadius:6,padding:'6px 10px',fontWeight:700,fontSize:13,lineHeight:1.3}}>{penaltyAnnouncement(lang,shownFoul)}</div>}
  <div className="practice-event" role="status">{pending?(lang==='en'?'Awaiting penalty decision':'Décision sur la pénalité en attente'):done&&run?outcomeCopy[lang][run.settlement.outcome]+' · '+eventCopy[lang][run.replay.endReason]+timeoutLine(lang,run.settlement,t.home,t.away):lastEvent?eventCopy[lang][lastEvent.kind]:t.ready}</div>
  {pending&&options?.declined&&penalty&&<section aria-label={lang==='en'?'Penalty decision':'Décision sur la pénalité'} style={{display:'grid',gap:6}}>
   <strong>{penalty.foul.team==='home'?t.away:t.home} — {lang==='en'?'Penalty decision':'Décision sur la pénalité'}</strong>
   <button className="primary" style={{whiteSpace:'normal',textAlign:'left'}} onClick={()=>decide('accept')}>{lang==='en'?'Accept penalty':'Accepter la pénalité'}<small style={{display:'block'}}>{describe(options.accepted)}</small></button>
   <button style={{whiteSpace:'normal',textAlign:'left'}} onClick={()=>decide('decline')}>{lang==='en'?'Decline penalty':'Refuser la pénalité'}<small style={{display:'block'}}>{describe(options.declined)}</small></button>
  </section>}
  {done&&run?.decision&&<small role="status">{run.decision==='accept'?(lang==='en'?'Penalty accepted':'Pénalité acceptée'):(lang==='en'?'Penalty declined':'Pénalité refusée')}</small>}
  <div className="practice-status"><button aria-pressed={autoplay} onClick={()=>setAutoplay(v=>!v)}>{lang==='en'?'Autoplay: '+(autoplay?'on':'off'):'Jeu automatique : '+(autoplay?'activé':'désactivé')}</button>
   <small>{autoplay?(lang==='en'?'The coach AI calls the plays — pick one to call it yourself':'L’IA entraîneur appelle les jeux — choisissez-en un pour le faire vous-même'):(lang==='en'?'You call the plays':'Vous appelez les jeux')}</small></div>
  {!locked&&!seriesEnded&&<div className="practice-status"><strong style={{color:remaining<=5?'#ff7777':undefined}}>{autoplay?(lang==='en'?'Snap in':'Mise en jeu dans'):(lang==='en'?'Play clock':'Chrono de sélection')}: {remaining}s</strong><small>{autoplay?(mine.offense||mine.defense?(lang==='en'?'Your call':'Votre appel'):(lang==='en'?'AI call':'Appel de l’IA')):(lang==='en'?'Delay of game at zero (5 yd)':'Retard de jeu à zéro (5 v)')}</small></div>}
  {!pending&&<div className="practice-picks" onPointerDown={engage}>
   <fieldset disabled={locked}><legend>{t.offense}</legend><PlaybookPicker lang={lang} choices={choices} selected={selected} disabled={locked} onChoose={v=>pick('offense',v)} header={<FormationPicker lang={lang} match={board} value={mine.offenseFormation} disabled={locked} onChange={pickFormation} audibles={!audiblesOff} onAudibles={on=>{setAudiblesOff(!on);engage();}}/>}/></fieldset>
   <fieldset disabled={locked}><legend>{t.defense}</legend><PlaybookPicker lang={lang} choices={defenses} selected={selectedDefense} disabled={locked} onChoose={v=>pick('defense',v)} header={<PackagePicker lang={lang} match={board} value={mine.defensePackage} disabled={locked} onChange={pickPackage}/>}/></fieldset>
  </div>}
  <div className="practice-controls"><button className="primary" onClick={()=>snap()} disabled={locked}>{seriesEnded?t.reset:done?t.next:t.snap}</button>{run&&<button onClick={()=>{if(done){setTick(0);setPlaying(true);}else setPlaying(v=>!v);}}>{done?t.replay:playing?t.pause:t.resume}</button>}</div>
  {error&&<p role="alert">{t.error}</p>}<small>{seriesEnded&&run?(run.settlement.match.phase==='finished'?finalLine(lang,run.settlement.match,t.home,t.away):t.seriesEnded):t.note}</small>
  </div>
 </div>;
}
