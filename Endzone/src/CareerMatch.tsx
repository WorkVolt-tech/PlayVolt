import {packageAllowed,type DefensePackage,type OffenseFormation} from '../shared/simulation';
import {PackagePicker} from './PackagePicker';
import {FormationPicker} from './FormationPicker';
import {DisciplineDiscussion} from './DisciplineDiscussion';
import {MatchRewards} from './MatchRewards';
import {MatchReport} from './MatchReport';
import React,{useEffect,useRef,useState} from 'react';
import {API,roomRequest,RoomError} from './roomApi';
import {careerRequest,pendingChoice,careerResult,keepReplay,autoCoachRemembered,rememberAutoCoach,AUTO_COACH_MS,AUTO_COACH_ENGAGED_MS,type CareerMatchState,type CareerMatchSelection,type CoachChoice,type CoachCommand,type DisciplineCommand} from './careerMatchApi';
import {Field} from './Field';
import {PlaybookPicker} from './PlaybookPicker';
import {TICK_SECONDS} from '../shared/simulation';
import {yardsToGo} from '../shared/football';
import {practiceCopy,eventCopy,outcomeCopy,timeoutLine,packageLine,formationLine} from './practiceCopy';
import {routeTrails,useRouteToggle} from './routeOverlay';
import {stagedPlay} from './stageReplay';
import {useCloseUp,useMatchUniforms} from './matchLook';
import {samplePresentationFrame,presentationEnd,initialPresentationFrame,touchbackReadyField} from './playback';
import {usePlayContinuity} from './usePlayContinuity';
export function CareerMatch({lang,selection,accessToken,onBack}:{lang:'en'|'fr';selection:CareerMatchSelection;accessToken:string;onBack:()=>void}){
 const fr=lang==='fr',p=practiceCopy[lang],id=selection.invitationId;
 const leadRef=useRef(0);
 const [state,setState]=useState<CareerMatchState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[pending,setPending]=useState<CoachChoice|null>(null),[full,setFull]=useState(false);
 const [manage,setManage]=useState(false),[athlete,setAthlete]=useState(''),[duration,setDuration]=useState<'next-play'|'three-plays'|'quarter'|'manual'>('next-play'),[disciplineError,setDisciplineError]=useState(''),[disciplinePending,setDisciplinePending]=useState<DisciplineCommand|null>(null);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(timer);},[]);
 const remaining=state?.deadline==null?null:Math.max(0,Math.ceil((state.deadline-now)/1000));
 const token=useRef(accessToken);token.current=accessToken;
 // Step 102: the defensive coach's personnel package for this round, sent with his call.
 const [pkg,setPkg]=useState<{round:number;value?:DefensePackage}>({round:-1});
 // Step 115: the offensive coach's formation for this round, sent with his call.
 const [form,setForm]=useState<{round:number;value?:OffenseFormation}>({round:-1});
 // Step 117: QB audibles, on unless the coach turns them off (kept across plays).
 const [audiblesOff,setAudiblesOff]=useState(false);
 const active=useRef<AbortController|null>(null),inFlight=useRef(false),stateRef=useRef<CareerMatchState|null>(null),pendingRef=useRef<CoachChoice|null>(null);
 function apply(answer:CareerMatchState){
  if(stateRef.current&&answer.football.playNumber<stateRef.current.football.playNumber)return;
  const s=keepReplay(stateRef.current,answer);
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
   if(!abort.signal.aborted&&ready&&stateRef.current?.rewardState!=='aborted')timer=setTimeout(poll,stateRef.current?.rewardState==='settled'?15000:1800);
  }
  void poll();
  return()=>{abort.abort();clearTimeout(timer);if(active.current===abort)active.current=null;};
 },[id,retry]);
 const round=state?.last?.round??0;
 // Step 125: the replay clock belongs to its round, so a new play is never drawn once with the previous play's clock.
 const [replayClock,setReplayClock]=useState({round:0,tick:0,playing:false});
 const fresh=(v:typeof replayClock)=>v.round===round?v:{round,tick:0,playing:round>0};
 const {tick,playing}=fresh(replayClock);
 const setTick=(next:(tick:number)=>number)=>setReplayClock(v=>{const c=fresh(v);return {...c,tick:next(c.tick)};});
 const setPlaying=(on:boolean)=>setReplayClock(v=>({...fresh(v),playing:on}));
 const last=stagedPlay(state?.last),rawEnd=presentationEnd(last?.replay.frames,last?.replay.endReason);
 // Continuous action (presentation only): pre-snap shift before the replay, reset after it.
 // The server resolves penalties itself, so the settled spot is final when the replay ends.
 const hasReplay=Boolean(last&&last.replay.frames.length>0);
 const flow=usePlayContinuity({replayKey:hasReplay?last:null,frames:hasReplay?last!.replay.frames:undefined,events:hasReplay?last!.replay.events:undefined,motion:hasReplay?last!.replay.motion:undefined,after:hasReplay?last!.after:undefined,completed:Boolean(hasReplay&&tick>=rawEnd+leadRef.current),hold:false});
 leadRef.current=flow.lead;
 const lastTick=rawEnd+flow.lead;
 useEffect(()=>{if(!playing||!last||lastTick<=0)return;let handle=0,prev:number|undefined;
  const animate=(now:number)=>{const dt=prev===undefined?0:Math.min(100,now-prev);prev=now;setTick(v=>Math.min(lastTick,v+dt/(TICK_SECONDS*1000)));handle=requestAnimationFrame(animate);};handle=requestAnimationFrame(animate);return()=>cancelAnimationFrame(handle);
 },[playing,round,lastTick]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(playing&&tick>=lastTick)setPlaying(false);},[playing,tick,lastTick]);// eslint-disable-line react-hooks/exhaustive-deps
 const autoRef=useRef<CoachCommand|null>(null);
 async function choose(choice:CoachCommand['choice']){
  const s=stateRef.current,abort=active.current;if(!s||!abort||abort.signal.aborted||inFlight.current||s.ownChoice||s.rewardState!=='in-progress'||choice!=='auto'&&!(s.available as readonly CoachChoice['choice'][]).includes(choice)||playing||s.deadline!==null&&Date.now()>=s.deadline)return;
  if(pendingRef.current&&pendingRef.current.choice!==choice)return;
  const chosen=s.team!==s.football.possession&&packageAllowed(s.football)&&pkg.round===s.round?pkg.value:undefined;
  const formation=s.team===s.football.possession&&packageAllowed(s.football)&&form.round===s.round?form.value:undefined;
  const command:CoachCommand=pendingRef.current??(choice==='auto'&&autoRef.current?.round===s.round?autoRef.current:null)??{round:s.round,requestId:crypto.randomUUID(),choice,...(chosen?{defensePackage:chosen}:{}),...(formation?{offenseFormation:formation}:{}),...(s.team===s.football.possession&&audiblesOff?{audibles:false}:{})};
  // An unconfirmed AI call is simply asked again; it never locks the playbook to one play.
  if(command.choice==='auto')autoRef.current=command;else{pendingRef.current=command as CoachChoice;setPending(pendingRef.current);}
  inFlight.current=true;setBusy(true);setError('');
  try{const next=await careerRequest(id,'choose',token.current,abort.signal,command);if(!abort.signal.aborted){apply(next);setError('');}}
  catch(e){if(!abort.signal.aborted&&command.choice!=='auto')setError(code(e));}
  finally{inFlight.current=false;if(!abort.signal.aborted)setBusy(false);}
 }
 async function discipline(action:DisciplineCommand['action']){
  const s=stateRef.current,abort=active.current;if(!s||!abort||abort.signal.aborted||inFlight.current||playing||!s.disciplineOpen||!athlete)return;
  if(disciplinePending&&(disciplinePending.afterPlay!==s.football.playNumber||disciplinePending.athleteId!==athlete||disciplinePending.action!==action)){setDisciplineError(fr?'Réessayez la demande non confirmée.':'Retry the unconfirmed action.');return;}
  const base={requestId:crypto.randomUUID(),athleteId:athlete,afterPlay:s.football.playNumber};
  const command:DisciplineCommand=disciplinePending??(action==='bench'?{...base,action,duration}:action==='reinstate'?{...base,action}:{...base,action});
  setDisciplinePending(command);inFlight.current=true;setBusy(true);setDisciplineError('');
  try{const next=await careerRequest(id,'discipline',token.current,abort.signal,command);if(!abort.signal.aborted){apply(next);setDisciplinePending(null);}}
  catch(e){if(!abort.signal.aborted){setDisciplineError(code(e));if(e instanceof RoomError&&['DISCIPLINE_WINDOW_CLOSED','INTERVENTION_WINDOW_CLOSED','BENCH_WINDOW_CLOSED','ATHLETE_NOT_OWNED','ATHLETE_DISQUALIFIED','INTERVENTION_COOLDOWN','INTERVENTION_LIMIT','NO_RECENT_MISCONDUCT','BENCH_ACTION_LIMIT','ALREADY_BENCHED','ATHLETE_UNAVAILABLE','NO_ELIGIBLE_REPLACEMENT','NOT_BENCHED','INVALID_DISCIPLINE','INVALID_INTERVENTION','INVALID_BENCH_COMMAND'].includes(e.code))setDisciplinePending(null);}}
  finally{inFlight.current=false;if(!abort.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{setDisciplinePending(v=>v&&v.afterPlay!==state?.football.playNumber?null:v);},[state?.football.playNumber]);
 const selectedPlayer=state?.roster?.find(x=>x.id===athlete);
 const result=state?careerResult(state):null,match=state?.football;
 const replay=last&&last.replay.frames.length>0?last:null;
 const nextSpot=touchbackReadyField(replay?.after,Boolean(replay&&tick>=lastTick));
 const replayTick=tick-flow.lead;
 const sampled=replay?samplePresentationFrame(replay.replay.frames,replayTick,replay.replay.events):null;
 const frame=replay?(flow.shiftFrame(tick)??(tick>=lastTick?flow.reset??nextSpot?.frame:null)??sampled!):nextSpot?.frame??(match?initialPresentationFrame(match):null);
 // Step 125: Auto coach. The countdown starts when the play on screen is over and waits while Manage players is open.
 const [autoCoach,setAutoCoach]=useState(autoCoachRemembered),[autoAt,setAutoAt]=useState<number|null>(null);
 const calling=!!state&&!playing&&!result&&state.rewardState==='in-progress'&&!state.ownChoice&&!pending&&!manage;
 useEffect(()=>{setAutoAt(autoCoach&&calling?Date.now()+AUTO_COACH_MS:null);},[autoCoach,calling,state?.round]);
 useEffect(()=>{if(autoAt===null||now<autoAt||inFlight.current)return;setAutoAt(Date.now()+3000);void choose('auto');},[now,autoAt]);// eslint-disable-line react-hooks/exhaustive-deps
 const engage=()=>setAutoAt(v=>v===null?null:Math.max(v,Date.now()+AUTO_COACH_ENGAGED_MS));
 const clock=remaining===null?null:autoAt===null?remaining:Math.min(remaining,Math.max(0,Math.ceil((autoAt-now)/1000)));
 const [routesOn,toggleRoutes]=useRouteToggle(),[closeUp,toggleCloseUp]=useCloseUp(),uniforms=useMatchUniforms(state?.team,state?.opponentColor);
 const routes=routesOn&&replay&&frame===sampled?routeTrails(replay.replay.frames,replayTick):undefined;
 flow.show(frame);
 const display=playing&&replay?replay.before:match;
 const event=(replay?flow.preSnapEvent(tick):null)??replay?.replay.events.filter(e=>e.tick<=replayTick).at(-1);
 const disabled=error==='CAREER_DISABLED'||error==='BRIDGE_DISABLED';
 return <div className="online career-match">
  <div className="practice-heading"><button onClick={onBack}>{p.back}</button><strong>{fr?'Match de carrière':'Career match'}</strong><span>{state?(state.team==='home'?selection.homeTeam:selection.awayTeam):''}</span></div>
  {state&&display&&frame?<div className="online-game">
   <div className="practice-score"><span>{selection.homeTeam} <b>{display.score.home}</b></span><span>{display.overtimePeriod?`OT${display.overtimePeriod}`:`Q${display.quarter}`} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {selection.awayTeam}</span></div>
   <div className="practice-status"><span>{fr?'Jeu':'Play'} {state.round} · {state.team===state.football.possession?p.offense:p.defense}</span><span>{p.down} {display.down} · {Math.ceil(yardsToGo(display))} {p.yard}{formationLine(lang,display,playing&&replay?replay.offenseFormation:state.team===state.football.possession?state.ownFormation??pending?.offenseFormation??(form.round===state.round?form.value:undefined):undefined)}{packageLine(lang,display,playing&&replay?replay.defensePackage:state.team!==state.football.possession?state.ownPackage??pending?.defensePackage??(pkg.round===state.round?pkg.value:undefined):undefined)}</span></div>
   {!playing&&result&&result!=='overtime'&&state.rewardState!=='aborted'&&<MatchReport key={id} lang={lang} uniforms={uniforms} onBack={onBack} story={{result,side:state.team,score:state.football.score,names:{home:selection.homeTeam,away:selection.awayTeam},report:state.report??null,overtime:!!state.football.overtimePeriod}}>
    {state.rewardState==='settled'?<MatchRewards lang={lang} matchId={id} ready/>:<p role="status"><small>{fr?'Résultat enregistré · récompenses en attente de confirmation.':'Result recorded · rewards awaiting confirmation.'}</small></p>}
   </MatchReport>}
   <Field frame={frame} match={nextSpot?.match??(playing&&replay?replay.before:display)} full={full} label={p.field} sponsors={state.sponsors} routes={routes} uniforms={uniforms} close={closeUp}/>
   <div className="online-actions">
    <div className="practice-event" role="status">{playing?(event?eventCopy[lang][event.kind]:p.running):result?(result==='no-contest'?(fr?'Match sans résultat : effectifs insuffisants':'No contest: insufficient eligible players'):result==='overtime'?(fr?'Prolongation non activée':'Overtime not enabled'):result==='win'?(fr?'Victoire':'Victory'):result==='loss'?(fr?'Défaite':'Defeat'):(fr?'Égalité':'Tie')):state.ownChoice?(fr?'Choix verrouillé · attente':'Choice locked · waiting'):replay?outcomeCopy[lang][replay.after.outcome]+timeoutLine(lang,replay.after,p.home,p.away):p.ready}</div>
    {['roster-review','aborting'].includes(state.rewardState)&&<p role="alert">{fr?'Match suspendu : effectif médicalement insuffisant.':'Match suspended: insufficient medically eligible players.'}</p>}
    {state.rewardState==='aborted'&&<p role="status">{fr?'Match annulé sans récompense; effectifs libérés.':'Match cancelled without rewards; rosters unlocked.'}</p>}
    {!playing&&last?.disqualifications?.map(d=><div key={d.team+':'+d.slot} role="status" style={{background:'#8d2424',color:'white',padding:'8px',borderRadius:6}}>{fr?'DISQUALIFICATION':'DISQUALIFIED'} — {d.team==='home'?p.home:p.away} · {d.slot} · {d.reason==='repeated-unsportsmanlike'?(fr?'Conduite antisportive répétée':'Repeated unsportsmanlike conduct'):(fr?'Faute flagrante':'Flagrant misconduct')}</div>)}
    {state.football.forfeit&&!playing&&<p role="status">{fr?'Forfait : effectif admissible insuffisant.':'Forfeit: insufficient eligible players.'} {state.football.forfeit.actualScore.home}–{state.football.forfeit.actualScore.away}</p>}
    {!result&&state.rewardState==='in-progress'&&clock!==null&&!playing&&<div className="practice-status"><strong style={{color:clock<=5?'#ff7777':undefined}}>{autoAt!==null?(fr?'Mise en jeu dans':'Snap in'):(fr?'Chrono de sélection':'Play clock')}: {clock}s</strong><small>{clock===0?(fr?'Appel de l’IA entraîneur…':'Coach AI calling the play…'):state.ownChoice?(fr?'Choix verrouillé':'Choice locked'):autoCoach?(fr?'L’IA entraîneur appellera le jeu — choisissez-en un pour le faire vous-même':'The coach AI will call it — pick a play to call it yourself'):(fr?'À vous d’appeler le jeu; l’IA s’en charge à zéro':'You call the play; the AI steps in at zero')}</small></div>}
    {!result&&state.rewardState==='in-progress'&&<small>{state.opponentReady?(fr?'Adversaire prêt':'Opponent ready'):(fr?'Adversaire en sélection':'Opponent choosing')}</small>}
    {!playing&&!result&&state.rewardState==='in-progress'&&<div className="online-choices" onPointerDown={engage} onKeyDown={engage}><PlaybookPicker lang={lang} choices={state.available as CoachChoice['choice'][]} selected={state.ownChoice??pending?.choice} disabled={busy||remaining===0||!!state.ownChoice} isDisabled={choice=>!!pending&&pending.choice!==choice} onChoose={choice=>void choose(choice)} header={state.team!==state.football.possession?<PackagePicker lang={lang} match={state.football} value={state.ownPackage??pending?.defensePackage??(pkg.round===state.round?pkg.value:undefined)} disabled={busy||remaining===0||!!state.ownChoice||!!pending} onChange={v=>setPkg({round:state.round,value:v})}/>:<FormationPicker lang={lang} match={state.football} value={state.ownFormation??pending?.offenseFormation??(form.round===state.round?form.value:undefined)} disabled={busy||remaining===0||!!state.ownChoice||!!pending} onChange={v=>setForm({round:state.round,value:v})} audibles={!audiblesOff} onAudibles={on=>setAudiblesOff(!on)}/>}/></div>}
    {pending&&!state.ownChoice&&!playing&&<small role="status">{fr?'Choix non confirmé : réessayez le même jeu.':'Choice unconfirmed: retry the same play.'}</small>}
    {!playing&&result&&result!=='overtime'&&<p role="status">{state.rewardState==='settled'?(fr?'Récompenses et récupération enregistrées.':'Rewards and recovery saved.'):(fr?'Résultat enregistré · récompenses en attente de confirmation.':'Result recorded · rewards awaiting confirmation.')}</p>}
    {!playing&&!result&&state.rewardState==='in-progress'&&<button onClick={()=>setManage(v=>!v)} aria-expanded={manage}>{fr?'Gestion des joueurs':'Manage players'}</button>}
    {manage&&!playing&&!result&&state.rewardState==='in-progress'&&<section aria-label={fr?'Discipline':'Player discipline'} style={{display:'grid',gap:8}}>
      <label>{fr?'Joueur':'Player'} <select value={athlete} disabled={busy||!!disciplinePending} onChange={e=>{setAthlete(e.target.value);setDisciplineError('');}}><option value="">{fr?'Sélectionner':'Select player'}</option>{(state.roster??[]).map(x=><option key={x.id} value={x.id}>{x.position} #{x.depth} · {fr?'Fautes':'Flags'} {x.flags}{x.disqualified?' · '+(fr?'Expulsé':'Ejected'):x.benched?' · '+(fr?'Banc':'Benched'):x.resting?' · '+(fr?'Repos':'Resting'):''}</option>)}</select></label>
      {selectedPlayer&&<>
       <div className="practice-status"><span>{fr?'Frustration':'Frustration'} {Math.round(selectedPlayer.frustration)}/100</span><span>{fr?'Moral':'Morale'} {Math.round(selectedPlayer.morale)}/100</span><span>{fr?'Confiance':'Trust'} {Math.round(selectedPlayer.trust)}/100</span></div>
       <small>{fr?'Fatigue':'Fatigue'} {selectedPlayer.fatigue}/100 · {fr?'Jeux':'Snaps'} {selectedPlayer.snaps} · {fr?'Fautes personnelles':'Personal fouls'}: {selectedPlayer.personalFlags} · {selectedPlayer.disqualified?(fr?'Expulsé':'Disqualified'):selectedPlayer.benched?(fr?'Sur le banc':'Benched'):!selectedPlayer.healthy?(fr?'Indisponible':'Unavailable'):selectedPlayer.resting?(fr?'Au repos (rotation)':'Resting (rotation)'):(fr?'Disponible':'Available')}</small>
       {(state.athleteFeedback??[]).filter(x=>x.athleteId===selectedPlayer.id).length>0&&<details open><summary>{fr?'Réponses du joueur':'Player responses'}</summary>{(state.athleteFeedback??[]).filter(x=>x.athleteId===selectedPlayer.id).map(x=><p key={x.noticeId}>{x.response==='request-discussion'?(fr?'Demande une discussion privée':'Requests a private discussion'):x.response==='accept-feedback'?(fr?'Accepte les commentaires':'Accepts feedback'):(fr?'A pris connaissance de la décision':'Acknowledged the decision')}</p>)}</details>}
       {selectedPlayer.recent.length>0&&<details><summary>{fr?'Historique des fautes':'Recent flags'}</summary>{selectedPlayer.recent.slice().reverse().map((x,i)=><div key={i}>{fr?'Jeu':'Play'} {x.play} · {x.code.replaceAll('-',' ')} · {x.intent==='deliberate'?(fr?'Délibérée':'Deliberate'):x.intent==='technical'?(fr?'Technique':'Technical'):(fr?'Intention inconnue':'Intent unknown')}</div>)}</details>}
       <div className="online-choices">{(['calm-down','encourage','warn','reprimand'] as const).map((action,i)=><button key={action} disabled={busy||!state.disciplineOpen||selectedPlayer.disqualified||!!disciplinePending&&disciplinePending.action!==action} onClick={()=>void discipline(action)}>{(fr?['Calmer','Encourager','Avertir','Réprimander']:['Calm down','Encourage','Warn','Reprimand'])[i]}</button>)}</div>
       {selectedPlayer.benched?<button disabled={busy||!state.disciplineOpen||selectedPlayer.disqualified||!!disciplinePending&&disciplinePending.action!=='reinstate'} onClick={()=>void discipline('reinstate')}>{fr?'Réintégrer':'Reinstate'}</button>:<div className="online-choices"><select aria-label={fr?'Durée':'Bench duration'} value={duration} disabled={busy||!!disciplinePending} onChange={e=>setDuration(e.target.value as typeof duration)}>{(['next-play','three-plays','quarter','manual'] as const).map((x,i)=><option key={x} value={x}>{(fr?['Prochain jeu','Trois jeux','Fin du quart','Manuel']:['Next play','Three plays','Rest of quarter','Until reinstated'])[i]}</option>)}</select><button disabled={busy||!state.disciplineOpen||selectedPlayer.disqualified||!selectedPlayer.healthy||!!disciplinePending&&disciplinePending.action!=='bench'} onClick={()=>void discipline('bench')}>{fr?'Mettre au banc':'Bench'}</button></div>}
      </>}
      {!state.disciplineOpen&&<small>{fr?'Actions disponibles avant de verrouiller le prochain jeu.':'Actions available before locking the next play.'}</small>}
      {disciplineError&&<small role="alert">{disciplineError}</small>}
    </section>}
    {!playing&&result&&state.athleteFeedback?.some(x=>x.response==='request-discussion')&&<section className="career-panel">
     <strong>{fr?'Discussions après le match':'Post-match discussions'}</strong>
     <button disabled={busy} onClick={()=>setRetry(v=>v+1)}>{fr?'Actualiser':'Refresh'}</button>
     {state.athleteFeedback.filter(x=>x.response==='request-discussion').map(x=><div key={x.noticeId}>
      <small>{state.roster.find(p=>p.id===x.athleteId)?.position} #{state.roster.find(p=>p.id===x.athleteId)?.depth}</small>
      <DisciplineDiscussion lang={lang} role="coach" matchId={id} noticeId={x.noticeId} thread={x.discussion} accessToken={async()=>token.current} onUpdate={discussion=>{const s=stateRef.current;if(s)apply({...s,athleteFeedback:s.athleteFeedback.map(v=>v.noticeId===x.noticeId?{...v,discussion}:v)});}}/>
     </div>)}
    </section>}
    <div className="field-views"><button aria-pressed={autoCoach} onClick={()=>{rememberAutoCoach(!autoCoach);setAutoCoach(!autoCoach);}}>{fr?'Entraîneur auto : '+(autoCoach?'oui':'non'):'Auto coach: '+(autoCoach?'on':'off')}</button>{replay&&<button disabled={playing} onClick={()=>{setTick(()=>0);setPlaying(true);}}>{p.replay}</button>}<button onClick={()=>{if(full)setFull(false);if(!full||!closeUp)toggleCloseUp();}} aria-pressed={closeUp&&!full}>{fr?'Gros plan':'Close-up'}</button><button onClick={toggleRoutes} aria-pressed={routesOn}>{p.routes}</button><button onClick={()=>setFull(v=>!v)}>{full?p.follow:p.full}</button></div>
   </div>
  </div>:<p role="status">{disabled?(fr?'Matchs de carrière non activés.':'Career matches are not activated yet.'):(fr?'Connexion au match…':'Connecting to match…')}</p>}
  {error&&!disabled&&<p role="alert">{error==='ROSTER_UNAVAILABLE'?(fr?'Effectif indisponible; résolution serveur requise.':'Roster unavailable; server resolution required.'):(fr?'Connexion ou demande non confirmée.':'Connection or request not confirmed.')}</p>}
  {error&&!state&&<button onClick={()=>setRetry(v=>v+1)}>{fr?'Réessayer':'Retry'}</button>}
  <small>{fr?'Retour au menu sans abandonner le match.':'Back returns to the menu without abandoning the match.'}</small>
 </div>;
}
