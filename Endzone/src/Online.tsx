import {packageAllowed,type DefensePackage,type OffenseFormation} from '../shared/simulation';
import {PackagePicker} from './PackagePicker';
import {FormationPicker} from './FormationPicker';
import React,{useEffect,useRef,useState} from 'react';
import {API,roomRequest,roomPath,readSeat,saveSeat,validSeat,validRoomCode,admissionToken,isExpired,type SeatSession,type RoomState,type StateReply,type SeatReply,type ReplayReply,type Play} from './roomApi';
import {onlineCopy} from './onlineCopy';
import {practiceCopy,outcomeCopy,eventCopy,penaltyAnnouncement,periodLabel,timeoutLine,finalLine,packageLine,formationLine} from './practiceCopy';
import {TICK_SECONDS} from '../shared/simulation';
import {yardsToGo} from '../shared/football';
import {routeTrails,useRouteToggle} from './routeOverlay';
import {stagedPlay} from './stageReplay';
import {useCloseUp} from './matchLook';
import {samplePresentationFrame,presentationEnd,initialPresentationFrame,touchbackReadyField} from './playback';
import {usePlayContinuity} from './usePlayContinuity';
import {Field} from './Field';
import {PlaybookPicker} from './PlaybookPicker';
import {playerKey,cameraTarget} from './watchCamera';
import type {CompletedPlay} from '../server/exhibition';

export function Online({lang,onBack,account}:{lang:'en'|'fr';onBack:()=>void;account?:{id:string;accessToken:string}}){
 const t=onlineCopy[lang],p=practiceCopy[lang];
 const [seat,setSeat]=useState<SeatSession|null>(readSeat),[state,setState]=useState<RoomState|null>(null);
 const [name,setName]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState<'failed'|'expired'|'health'|null>(null),[offline,setOffline]=useState(false),[enabled,setEnabled]=useState<boolean|null>(null),[probe,setProbe]=useState(0),[copied,setCopied]=useState(false);
 const accountRef=useRef(account);accountRef.current=account;
 const [accountAvailable,setAccountAvailable]=useState(false),[useAccount,setUseAccount]=useState(true);
 const accountToken=(s:SeatSession)=>s.accountId&&accountRef.current?.id===s.accountId?accountRef.current.accessToken:undefined;
 const [eventSupport,setEventSupport]=useState(false);
 const [matchmaking,setMatchmaking]=useState(false),[quickLobby,setQuickLobby]=useState(false);
 const [followKey,setFollowKey]=useState('');
 const [allowSpectators,setAllowSpectators]=useState(false),[watchAvailable,setWatchAvailable]=useState(false);
 const leadRef=useRef(0);
 const [received,setPlay]=useState<CompletedPlay|null>(null),play=stagedPlay(received),[tick,setTick]=useState(0),[playing,setPlaying]=useState(false),[full,setFull]=useState(false),[remaining,setRemaining]=useState(0);
 const guard=useRef(0),mutating=useRef(false),alive=useRef(true),lastVersion=useRef(-1),pending=useRef<{round:number;play:Play;requestId:string;defensePackage?:DefensePackage;offenseFormation?:OffenseFormation;audibles?:boolean}|null>(null);
 // Step 102: the defensive coach's personnel package, sent with his call for this round.
 const [pkg,setPkg]=useState<{round:number;value?:DefensePackage}>({round:-1});
 // Step 115: the offensive coach's formation, sent with his call for this round.
 const [form,setForm]=useState<{round:number;value?:OffenseFormation}>({round:-1});
 // Step 117: QB audibles, on unless the offensive coach turns them off (kept across rounds).
 const [audiblesOff,setAudiblesOff]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;guard.current++;};},[]);
 const apply=(s:RoomState)=>{const version=s.match?.version??-1;if(version<lastVersion.current)return;lastVersion.current=version;setState(s);setRemaining(Math.max(0,Math.ceil(((s.phase==='locked'?s.penalty?.deadline??s.nextReady.deadline??s.serverNow:s.match?.deadline??s.serverNow)-s.serverNow)/1000)));};
 function clearSeat(){guard.current++;lastVersion.current=-1;pending.current=null;saveSeat(null);setSeat(null);setState(null);setQuickLobby(false);setFollowKey('');setPlay(null);setPlaying(false);setOffline(false);}
 useEffect(()=>{if(!API){setEnabled(false);return;}const controller=new AbortController();setEnabled(null);
 roomRequest<{enabled:boolean;spectators?:boolean;accounts?:boolean;matchmaking?:boolean;events?:boolean}>(API,'/health',{signal:controller.signal}).then(x=>{if(!controller.signal.aborted){setEnabled(x.enabled===true);setWatchAvailable(x.spectators===true);setAccountAvailable(x.accounts===true);setMatchmaking(x.matchmaking===true);setEventSupport(x.events===true);}}).catch(()=>{if(!controller.signal.aborted){setEnabled(false);setError('health');}});return()=>controller.abort();},[probe]);
 useEffect(()=>{
  if(!seat||!API||!enabled||seat.accountId&&accountRef.current?.id!==seat.accountId)return;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>,retry:ReturnType<typeof setTimeout>,socket:WebSocket|undefined;let polling=false,dirty=false,connected=false;
  function wake(){if(controller.signal.aborted)return;clearTimeout(timer);if(polling){dirty=true;return;}void poll();}
  async function poll(){
   if(polling||controller.signal.aborted)return;polling=true;
   const generation=guard.current;
   if(!mutating.current)try{
    const r=await roomRequest<StateReply>(API!,roomPath(seat!,'state'),{seat:seat!,accountToken:accountToken(seat!),signal:controller.signal});
    if(!controller.signal.aborted&&generation===guard.current&&!mutating.current){apply(r.state);setOffline(false);}
   }catch(e){if(!controller.signal.aborted&&generation===guard.current&&!mutating.current){if(isExpired(e)){clearSeat();setError('expired');return;}setOffline(true);}}
   polling=false;
   if(!controller.signal.aborted){const soon=dirty;dirty=false;timer=setTimeout(poll,soon?100:connected?5000:1200);}
  }
  async function connect(){
   if(!eventSupport||controller.signal.aborted)return;
   try{
    const r=await roomRequest<{ticket:string}>(API!,roomPath(seat!,'ticket'),{seat:seat!,accountToken:accountToken(seat!),body:{},signal:controller.signal});
    if(controller.signal.aborted)return;
    if(!/^[a-f0-9]{64}$/.test(r.ticket))throw Error('INVALID_TICKET');
    socket=new WebSocket(API!.replace(/^https:/,'wss:')+'/rooms/'+seat!.roomId+'/events',['endzone.v1','ticket.'+r.ticket]);
    socket.onopen=()=>{connected=true;wake();};
    socket.onmessage=e=>{if(e.data==='changed')wake();};
    socket.onerror=()=>socket?.close();
    socket.onclose=()=>{connected=false;if(!controller.signal.aborted){wake();retry=setTimeout(connect,10000);}};
   }catch{if(!controller.signal.aborted)retry=setTimeout(connect,10000);}
  }
  void poll();void connect();return()=>{controller.abort();clearTimeout(timer);clearTimeout(retry);socket?.close();};
 },[seat,enabled,account?.id,eventSupport]);
 const round=state?.completed?.round??null;
 useEffect(()=>{
  setPlay(null);setPlaying(false);setTick(0);
  if(!seat||!API||round===null||seat.accountId&&accountRef.current?.id!==seat.accountId)return;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
  async function fetchReplay(){try{const r=await roomRequest<ReplayReply>(API!,roomPath(seat!,'replay'),{seat:seat!,accountToken:accountToken(seat!),signal:controller.signal});
   if(!controller.signal.aborted&&r.play.round===round){setPlay(r.play);setTick(0);setPlaying(true);}
  }catch{if(!controller.signal.aborted)timer=setTimeout(fetchReplay,1500);}}
  void fetchReplay();return()=>{controller.abort();clearTimeout(timer);};
 },[seat,round,account?.id]);
 // Continuous action (presentation only): pre-snap shift before the replay, reset after it.
 const rawEnd=presentationEnd(play?.replay.frames,play?.replay.endReason);
 const sameRound=Boolean(play&&play.round===round);
 const flow=usePlayContinuity({replayKey:sameRound?play:null,frames:sameRound?play?.replay.frames:undefined,events:sameRound?play?.replay.events:undefined,motion:sameRound?play?.replay.motion:undefined,after:sameRound?play?.after:undefined,completed:Boolean(sameRound&&tick>=rawEnd+leadRef.current),hold:Boolean(state?.penalty)});
 leadRef.current=flow.lead;
 const last=rawEnd+flow.lead;
 useEffect(()=>{if(!playing||!play)return;let id=0,prev:number|undefined;
  const animate=(now:number)=>{const delta=prev===undefined?0:Math.min(100,now-prev);prev=now;setTick(v=>Math.min(last,v+delta/(1000*TICK_SECONDS)));id=requestAnimationFrame(animate);};id=requestAnimationFrame(animate);return()=>cancelAnimationFrame(id);
 },[play,playing,last]);
 useEffect(()=>{if(playing&&tick>=last)setPlaying(false);},[tick,last,playing]);
 useEffect(()=>{const id=setInterval(()=>setRemaining(v=>Math.max(0,v-1)),1000);return()=>clearInterval(id);},[]);
 async function enter(join:boolean,watch=false,quick=false){if(!API||mutating.current||!enabled)return;mutating.current=true;setBusy(true);setError(null);const generation=++guard.current;
  try{const id=code.trim();const identity=accountAvailable&&useAccount?accountRef.current:undefined;const result=await roomRequest<SeatReply>(API,quick?'/matchmaking':watch?'/rooms/'+id+'/watch':join?'/rooms/'+id+'/join':'/rooms',{token:identity?undefined:admissionToken(),accountToken:identity?.accessToken,body:{name:name.trim(),allowSpectators}});
   const session={roomId:result.roomId,roomCode:result.roomCode,seatToken:result.seatToken,accountId:identity?.id,spectator:watch};if((identity&&!result.registered)||!validSeat(session))throw Error('INVALID_SEAT');
   if(alive.current&&guard.current===generation){lastVersion.current=-1;saveSeat(session);setSeat(session);setQuickLobby(quick);apply(result.state);}
  }catch{if(alive.current)setError('failed');}finally{mutating.current=false;if(alive.current)setBusy(false);}
 }
 async function action(action:'choose'|'next'|'leave'|'penalty',body:object){if(!API||!seat||mutating.current)return;mutating.current=true;setBusy(true);setError(null);const generation=++guard.current;
  try{if(action==='leave'){await roomRequest(API,roomPath(seat,action),{seat,accountToken:accountToken(seat),body});if(alive.current&&generation===guard.current){clearSeat();onBack();}}
   else{const r=await roomRequest<StateReply>(API,roomPath(seat,action),{seat,accountToken:accountToken(seat),body});if(alive.current&&generation===guard.current)apply(r.state);}
  }catch(e){if(alive.current&&generation===guard.current){if(isExpired(e)){clearSeat();setError('expired');}else setError('failed');}}
  finally{mutating.current=false;if(alive.current)setBusy(false);}
 }
 function choose(choice:Play){if(!state?.match)return;const r=state.match.round,chosen=state.side==='defense'&&state.football&&packageAllowed(state.football)&&pkg.round===r?pkg.value:undefined,formation=state.side==='offense'&&state.football&&packageAllowed(state.football)&&form.round===r?form.value:undefined,offAud=state.side==='offense'&&audiblesOff;if(!pending.current||pending.current.round!==r||pending.current.play!==choice||pending.current.defensePackage!==chosen||pending.current.offenseFormation!==formation||(pending.current.audibles===false)!==offAud)pending.current={round:r,play:choice,requestId:crypto.randomUUID(),...(chosen?{defensePackage:chosen}:{}),...(formation?{offenseFormation:formation}:{}),...(offAud?{audibles:false}:{})};void action('choose',pending.current);}
 async function copyCode(){if(!seat)return;try{await navigator.clipboard.writeText(seat.roomCode);setCopied(true);}catch{setCopied(false);}}
 const completed=Boolean(play&&play.round===round&&tick>=last);
 const match=state?.football;
 const activePlay=play?.round===round?play:null;
 const nextSpot=touchbackReadyField(activePlay?.after,completed);
 const replayTick=tick-flow.lead;
 const sampled=activePlay?samplePresentationFrame(activePlay.replay.frames,replayTick,activePlay.replay.events):null;
 const frame=activePlay?(flow.shiftFrame(tick)??(completed?flow.reset??nextSpot?.frame:null)??sampled!):nextSpot?.frame??(match?initialPresentationFrame(match):null);
 const [routesOn,toggleRoutes]=useRouteToggle(),[closeUp,toggleCloseUp]=useCloseUp();
 const routes=routesOn&&activePlay&&frame===sampled?routeTrails(activePlay.replay.frames,replayTick):undefined;
 flow.show(frame);
 const display=activePlay&&!completed?activePlay.before:match;
 const event=(activePlay?flow.preSnapEvent(tick):null)??activePlay?.replay.events.filter(e=>e.tick<=replayTick).at(-1);
 const shownFoul=activePlay?.replay.events.filter(e=>e.tick<=replayTick&&e.foul).at(-1)?.foul;
 return <div className="online">
  <div className="practice-heading"><button onClick={onBack} disabled={busy}>{t.back}</button><strong>{seat?.spectator?t.spectating:t.title}</strong>{seat&&<button disabled={busy} onClick={()=>{if(seat.spectator||window.confirm(t.leaveConfirm))void action('leave',{});}}>{t.leave}</button>}</div>
  {seat?.accountId&&account?.id!==seat.accountId?<><p>{t.accountRequired}</p><button onClick={onBack}>{t.back}</button></>:enabled===null?<p role="status">{t.load}</p>:!enabled?<><p>{t.unavailable}</p>{API&&<button onClick={()=>setProbe(v=>v+1)}>{t.retry}</button>}</>:!seat?<div className="auth-form">{accountAvailable&&account&&<label><input type="checkbox" checked={useAccount} onChange={e=>setUseAccount(e.target.checked)}/>{t.useAccount}</label>}<label>{t.name}<input value={name} maxLength={32} autoComplete="nickname" onChange={e=>setName(e.target.value)}/></label>{watchAvailable&&<label><input type="checkbox" checked={allowSpectators} onChange={e=>setAllowSpectators(e.target.checked)}/>{t.allowWatch}</label>}<button className="primary" disabled={busy||name.trim().length<2} onClick={()=>void enter(false)}>{t.create}</button>{matchmaking&&<button disabled={busy||name.trim().length<2} onClick={()=>void enter(false,false,true)}>{t.quickMatch}</button>}<label>{t.code}<input value={code} maxLength={6} inputMode="numeric" autoCapitalize="none" spellCheck={false} onChange={e=>setCode(e.target.value)}/></label><button disabled={busy||name.trim().length<2||!validRoomCode(code.trim())} onClick={()=>void enter(true)}>{t.join}</button>{watchAvailable&&<button disabled={busy||!validRoomCode(code.trim())} onClick={()=>void enter(false,true)}>{t.watch}</button>}</div>:!state?<p role="status">{t.load}</p>:state.phase==='lobby'?<div className="online-lobby"><h2>{quickLobby?t.searching:t.waiting}</h2>{quickLobby&&<small>{t.queueNote}</small>}<input aria-label={t.code} readOnly value={seat.roomCode} onFocus={e=>e.target.select()}/><button onClick={()=>void copyCode()}>{copied?t.copied:t.share}</button></div>:display&&frame&&state.match?<div className="online-game">
   <div className="practice-score"><span>{p.home} <b>{display.score.home}</b></span><span>{periodLabel(display)} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {p.away}</span></div>
   <div className="practice-status"><span>{t.round} {state.match.round} · {seat.spectator?t.spectating:t.team+' '+(state.team==='home'?p.home:p.away)+' · '+(state.side==='offense'?p.offense:p.defense)}</span><span>{p.down} {display.down} · {Math.ceil(yardsToGo(display))} {p.yard}{formationLine(lang,display,activePlay&&!completed?state.completed?.offenseFormation:state.phase==='selection'&&state.side==='offense'?state.match?.ownFormation??(form.round===state.match?.round?form.value:undefined):undefined)}{packageLine(lang,display,activePlay&&!completed?state.completed?.defensePackage:state.phase==='selection'&&state.side==='defense'?state.match?.ownPackage??(pkg.round===state.match?.round?pkg.value:undefined):undefined)}</span></div>
   <Field frame={frame} match={nextSpot?.match??display} full={full} label={p.field} followKey={seat.spectator?followKey:undefined} routes={routes} close={closeUp}/>
   <div className="online-actions">
  {shownFoul&&<div role="status" style={{background:'#f5d34d',color:'#191919',borderRadius:6,padding:'6px 10px',fontWeight:700,fontSize:13,lineHeight:1.3}}>{penaltyAnnouncement(lang,shownFoul)}</div>}
    <div className="practice-event" role="status">{state.phase==='selection'?seat.spectator?t.watchingSelection:state.match.ownPlay?t.locked:t.choose:activePlay?completed?outcomeCopy[lang][activePlay.after.outcome]+timeoutLine(lang,activePlay.after,p.home,p.away):event?eventCopy[lang][event.kind]:p.running:t.notReady}</div>
    {state.penalty&&completed&&<section aria-label={lang==='en'?'Penalty decision':'Décision sur la pénalité'} style={{display:'grid',gap:6}}>
     <strong>{lang==='en'?'Penalty decision':'Décision sur la pénalité'} · {state.penalty.team==='home'?p.home:p.away} · {remaining}{t.seconds}</strong>
     {!seat.spectator&&state.team===state.penalty.team&&state.penalty.options?.declined?(['accept','decline'] as const).map(decision=>{
      const option=decision==='accept'?state.penalty!.options!.accepted:state.penalty!.options!.declined!;
      const m=option.match;
      return <button key={decision} className={decision==='accept'?'primary':undefined} disabled={busy||remaining===0} onClick={()=>void action('penalty',{round:state.penalty!.round,decision})}>{decision==='accept'?(lang==='en'?'Accept penalty':'Accepter la pénalité'):(lang==='en'?'Decline penalty':'Refuser la pénalité')}<small style={{display:'block'}}>{outcomeCopy[lang][option.outcome]} · {p.home} {m.score.home} – {m.score.away} {p.away}{m.phase==='scrimmage'?' · '+(m.possession==='home'?p.home:p.away)+' · '+p.down+' '+m.down+' / '+Math.ceil(yardsToGo(m))+' · '+(m.ball<=50?p.home:p.away)+' '+Math.round(Math.min(m.ball,100-m.ball))+' '+p.yard:''}</small></button>;
     }):<small>{lang==='en'?'Waiting for the non-offending coach':'En attente de la décision de l’entraîneur non fautif'}</small>}
    </section>}
    {state.penaltyDecision&&completed&&<small role="status">{state.penaltyDecision==='accept'?(lang==='en'?'Penalty accepted':'Pénalité acceptée'):(lang==='en'?'Penalty declined':'Pénalité refusée')}</small>}
    {state.phase==='selection'&&!seat.spectator?<><div className="practice-status"><span>{remaining}{t.seconds}</span><span>{state.match.ready[state.side==='offense'?'defense':'offense']?t.opponentReady:t.opponentWaiting}</span></div><div className="online-choices"><PlaybookPicker lang={lang} choices={state.match.options} selected={state.match.ownPlay} disabled={busy||Boolean(state.match.ownPlay)||remaining===0} onChoose={choice=>void choose(choice)} header={state.side==='defense'&&state.football?<PackagePicker lang={lang} match={state.football} value={state.match.ownPackage??(pkg.round===state.match.round?pkg.value:undefined)} disabled={busy||Boolean(state.match.ownPlay)||remaining===0} onChange={v=>setPkg({round:state.match!.round,value:v})}/>:state.side==='offense'&&state.football?<FormationPicker lang={lang} match={state.football} value={state.match.ownFormation??(form.round===state.match.round?form.value:undefined)} disabled={busy||Boolean(state.match.ownPlay)||remaining===0} onChange={v=>setForm({round:state.match!.round,value:v})} audibles={!audiblesOff} onAudibles={on=>setAudiblesOff(!on)}/>:undefined}/></div></>:<><div className="online-choices">{activePlay&&<button disabled={!completed} onClick={()=>{setTick(0);setPlaying(true);}}>{t.replay}</button>}{state.canContinue&&<button className="primary" disabled={busy||!completed||state.nextReady.self} onClick={()=>void action('next',{round})}>{state.nextReady.self?t.nextWaiting+(state.nextReady.deadline?' · '+remaining+t.seconds:''):t.next}</button>}</div>{!state.canContinue&&completed&&(match?.phase==='finished'||match?.phase==='overtime-pending')&&<p>{match?.phase==='overtime-pending'?t.ot:match?finalLine(lang,match,p.home,p.away):t.complete}</p>}</>}
    {seat.spectator&&<label className="watch-camera">{t.followPlayer}<select aria-label={t.followPlayer} value={followKey} onChange={e=>{setFollowKey(e.target.value);setFull(false);}}><option value="">{t.followBall}</option>{followKey&&!cameraTarget(frame,followKey)&&<option value={followKey}>{t.playerOffField}</option>}{frame.players.map(player=><option key={playerKey(player)} value={playerKey(player)}>{player.team==='home'?p.home:p.away} · {player.role} #{player.id.slice(1)}</option>)}</select></label>}
    <div className="field-views"><button onClick={()=>{if(full)setFull(false);if(!full||!closeUp)toggleCloseUp();}} aria-pressed={closeUp&&!full}>{lang==='fr'?'Gros plan':'Close-up'}</button><button onClick={toggleRoutes} aria-pressed={routesOn}>{p.routes}</button><button onClick={()=>setFull(v=>!v)}>{full?p.follow:p.full}</button></div>
   </div>
  </div>:null}
  {offline&&<p role="status">{t.offline}</p>}{error&&<p role="alert">{t[error]}</p>}<small>{seat?.accountId?t.registeredNoRewards:t.noRewards}</small>
 </div>;
}
