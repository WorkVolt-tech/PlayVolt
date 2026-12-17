import React,{useEffect,useRef,useState} from 'react';
import {API,roomRequest,RoomError} from './roomApi';
import {careerRequest,pendingChoice,careerResult,type CareerMatchState,type CareerMatchSelection,type CoachChoice} from './careerMatchApi';
import {Field} from './Field';
import {formation,TICK_SECONDS,type Frame} from '../shared/simulation';
import {yardsToGo,type Match} from '../shared/football';
import {practiceCopy,attackCopy,eventCopy,outcomeCopy} from './practiceCopy';
import {sampleFrame} from './playback';
function initialFrame(match:Match):Frame{const players=formation(match).map(({rating:_,...p})=>p);return {tick:0,players,ball:{x:players[0].x,y:players[0].y,holder:players[0].id,flight:false}};}
export function CareerMatch({lang,selection,accessToken,onBack}:{lang:'en'|'fr';selection:CareerMatchSelection;accessToken:string;onBack:()=>void}){
 const fr=lang==='fr',p=practiceCopy[lang],id=selection.invitationId;
 const [state,setState]=useState<CareerMatchState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[pending,setPending]=useState<CoachChoice|null>(null),[tick,setTick]=useState(0),[playing,setPlaying]=useState(false),[full,setFull]=useState(false);
 const token=useRef(accessToken);token.current=accessToken;
 const active=useRef<AbortController|null>(null),inFlight=useRef(false),stateRef=useRef<CareerMatchState|null>(null),pendingRef=useRef<CoachChoice|null>(null);
 function apply(s:CareerMatchState){
  if(stateRef.current&&s.football.playNumber<stateRef.current.football.playNumber)return;
  stateRef.current=s;setState(s);pendingRef.current=pendingChoice(s,pendingRef.current);setPending(pendingRef.current);
 }
 const code=(e:unknown)=>e instanceof RoomError?e.code:'CAREER_UNAVAILABLE';
 useEffect(()=>{
  const abort=new AbortController();active.current=abort;let timer:ReturnType<typeof setTimeout>;let ready=false;
  async function poll(){
   if(abort.signal.aborted)return;
   if(inFlight.current){timer=setTimeout(poll,1000);return;}
   inFlight.current=true;
   try{
    if(!ready){
     if(!API)throw new RoomError('CAREER_DISABLED',503);
     const health=await roomRequest<{career?:boolean;enabled?:boolean}>(API,'/health',{signal:abort.signal});
     if(!health.enabled||!health.career)throw new RoomError('CAREER_DISABLED',503);
    }
    const s=await careerRequest(id,ready?'state':'start',token.current,abort.signal);
    if(!abort.signal.aborted){ready=true;apply(s);setError('');}
   }catch(e){if(!abort.signal.aborted)setError(code(e));}
   finally{inFlight.current=false;}
   if(!abort.signal.aborted&&ready&&!['settled','aborted'].includes(stateRef.current?.rewardState??''))timer=setTimeout(poll,1800);
  }
  void poll();
  return()=>{abort.abort();clearTimeout(timer);if(active.current===abort)active.current=null;};
 },[id,retry]);
 const round=state?.last?.round??0;
 useEffect(()=>{setTick(0);setPlaying(round>0);},[round]);
 const last=state?.last,lastTick=last?.replay.frames.at(-1)?.tick??0;
 useEffect(()=>{if(!playing||!last||lastTick<=0)return;let handle=0,prev:number|undefined;
  const animate=(now:number)=>{const dt=prev===undefined?0:Math.min(100,now-prev);prev=now;setTick(v=>Math.min(lastTick,v+dt/(TICK_SECONDS*1000)));handle=requestAnimationFrame(animate);};handle=requestAnimationFrame(animate);return()=>cancelAnimationFrame(handle);
 },[playing,round,lastTick]);
 useEffect(()=>{if(playing&&tick>=lastTick)setPlaying(false);},[playing,tick,lastTick]);
 async function choose(choice:CoachChoice['choice']){
  const s=stateRef.current,abort=active.current;if(!s||!abort||abort.signal.aborted||inFlight.current||s.ownChoice||s.rewardState!=='in-progress'||!s.available.includes(choice)||playing)return;
  if(pendingRef.current&&pendingRef.current.choice!==choice)return;
  const command=pendingRef.current??{round:s.round,requestId:crypto.randomUUID(),choice};
  pendingRef.current=command;setPending(command);inFlight.current=true;setBusy(true);setError('');
  try{const next=await careerRequest(id,'choose',token.current,abort.signal,command);if(!abort.signal.aborted){apply(next);setError('');}}
  catch(e){if(!abort.signal.aborted)setError(code(e));}
  finally{inFlight.current=false;if(!abort.signal.aborted)setBusy(false);}
 }
 const result=state?careerResult(state):null,match=state?.football;
 const replay=last&&last.replay.frames.length>0?last:null;
 const frame=match?(replay?sampleFrame(replay.replay.frames,tick):initialFrame(match)):null;
 const display=playing&&replay?replay.before:match;
 const event=replay?.replay.events.filter(e=>e.tick<=tick).at(-1);
 const disabled=error==='CAREER_DISABLED'||error==='BRIDGE_DISABLED';
 return <div className="online career-match">
  <div className="practice-heading"><button onClick={onBack}>{p.back}</button><strong>{fr?'Match de carrière':'Career match'}</strong><span>{state?(state.team==='home'?selection.homeTeam:selection.awayTeam):''}</span></div>
  {state&&display&&frame?<div className="online-game">
   <div className="practice-score"><span>{selection.homeTeam} <b>{display.score.home}</b></span><span>{display.overtimePeriod?`OT${display.overtimePeriod}`:`Q${display.quarter}`} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {selection.awayTeam}</span></div>
   <div className="practice-status"><span>{fr?'Jeu':'Play'} {state.round} · {state.team===state.football.possession?p.offense:p.defense}</span><span>{p.down} {display.down} · {Math.ceil(yardsToGo(display))} {p.yard}</span></div>
   <Field frame={frame} match={playing&&replay?replay.before:display} full={full} label={p.field}/>
   <div className="online-actions">
    <div className="practice-event" role="status">{playing?(event?eventCopy[lang][event.kind]:p.running):result?(result==='no-contest'?(fr?'Match sans résultat : effectifs insuffisants':'No contest: insufficient eligible players'):result==='overtime'?(fr?'Prolongation non activée':'Overtime not enabled'):result==='win'?(fr?'Victoire':'Victory'):result==='loss'?(fr?'Défaite':'Defeat'):(fr?'Égalité':'Tie')):state.ownChoice?(fr?'Choix verrouillé · attente':'Choice locked · waiting'):replay?outcomeCopy[lang][replay.after.outcome]:p.ready}</div>
    {['roster-review','aborting'].includes(state.rewardState)&&<p role="alert">{fr?'Match suspendu : effectif médicalement insuffisant.':'Match suspended: insufficient medically eligible players.'}</p>}
    {state.rewardState==='aborted'&&<p role="status">{fr?'Match annulé sans récompense; effectifs libérés.':'Match cancelled without rewards; rosters unlocked.'}</p>}
    {!playing&&last?.disqualifications?.map(d=><div key={d.team+':'+d.slot} role="status" style={{background:'#8d2424',color:'white',padding:'8px',borderRadius:6}}>{fr?'DISQUALIFICATION':'DISQUALIFIED'} — {d.team==='home'?p.home:p.away} · {d.slot} · {d.reason==='repeated-unsportsmanlike'?(fr?'Conduite antisportive répétée':'Repeated unsportsmanlike conduct'):(fr?'Faute flagrante':'Flagrant misconduct')}</div>)}
    {state.football.forfeit&&!playing&&<p role="status">{fr?'Forfait : effectif admissible insuffisant.':'Forfeit: insufficient eligible players.'} {state.football.forfeit.actualScore.home}–{state.football.forfeit.actualScore.away}</p>}
    {!result&&state.rewardState==='in-progress'&&<small>{state.opponentReady?(fr?'Adversaire prêt':'Opponent ready'):(fr?'Adversaire en sélection':'Opponent choosing')}</small>}
    {!playing&&!result&&state.rewardState==='in-progress'&&<div className="online-choices">{state.available.map(c=>{const choice=c as CoachChoice['choice'];return <button key={c} disabled={busy||!!state.ownChoice||!!pending&&pending.choice!==choice} aria-pressed={state.ownChoice===choice||pending?.choice===choice} onClick={()=>void choose(choice)}>{choice==='zone'?p.zone:choice==='man'?p.man:attackCopy[lang][choice]}</button>;})}</div>}
    {pending&&!state.ownChoice&&!playing&&<small role="status">{fr?'Choix non confirmé : réessayez le même jeu.':'Choice unconfirmed: retry the same play.'}</small>}
    {!playing&&result&&result!=='overtime'&&<p role="status">{state.rewardState==='settled'?(fr?'Récompenses et récupération enregistrées.':'Rewards and recovery saved.'):(fr?'Résultat enregistré · récompenses en attente de confirmation.':'Result recorded · rewards awaiting confirmation.')}</p>}
    <div className="online-choices">{replay&&<button disabled={playing} onClick={()=>{setTick(0);setPlaying(true);}}>{p.replay}</button>}<button onClick={()=>setFull(v=>!v)}>{full?p.follow:p.full}</button></div>
   </div>
  </div>:<p role="status">{disabled?(fr?'Matchs de carrière non activés.':'Career matches are not activated yet.'):(fr?'Connexion au match…':'Connecting to match…')}</p>}
  {error&&!disabled&&<p role="alert">{error==='ROSTER_UNAVAILABLE'?(fr?'Effectif indisponible; résolution serveur requise.':'Roster unavailable; server resolution required.'):(fr?'Connexion ou demande non confirmée.':'Connection or request not confirmed.')}</p>}
  {error&&!state&&<button onClick={()=>setRetry(v=>v+1)}>{fr?'Réessayer':'Retry'}</button>}
  <small>{fr?'Retour au menu sans abandonner le match.':'Back returns to the menu without abandoning the match.'}</small>
 </div>;
}
