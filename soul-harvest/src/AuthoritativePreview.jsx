import React,{useState,useEffect,useRef} from 'react';
import Controller from './ui/Controller.jsx';
import DuelFighters from './DuelFighters.jsx';
import {loadBinds,codeMap,primaryLabel} from './game/controls.js';
import {SOUL} from './game/combat/souls.js';
import {createPreviewInput,PREVIEW_ACTIONS,UNSUPPORTED_ACTIONS,toDuelView} from './game/combat/previewInput.js';
import './multiplayerLobby.css';
const SKILLS=['grave','rot','storm','rime','sun','void','ash','blood','thorn'];
const DEFENSES=['dash','guard','slide','sidestep','blink'];
const codePattern=/^[A-Za-z0-9_-]{22,64}$/;
const endpoint=import.meta.env.VITE_SOUL_HARVEST_PREVIEW_WS||'';
export const AUTHORITATIVE_PREVIEW_ENABLED=import.meta.env.VITE_SOUL_HARVEST_AUTHORITATIVE_PREVIEW==='true'&&/^wss:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(endpoint);
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export default function AuthoritativePreview(){
 const [room,setRoom]=useState(()=>new URLSearchParams(location.search).get('room')||''),[name,setName]=useState(''),[skill,setSkill]=useState('grave'),[defense,setDefense]=useState('dash');
 const [state,setState]=useState(null),[seat,setSeat]=useState(null),[status,setStatus]=useState('idle'),[error,setError]=useState('');
 const socket=useRef(null),credential=useRef(null),localSeat=useRef(null),latest=useRef(null),manual=useRef(false),ready=useRef(false);
 const input=useRef(null);if(!input.current)input.current=createPreviewInput(msg=>{const ws=socket.current;if(ws?.readyState!==1||!ready.current)return false;ws.send(JSON.stringify(msg));return true;});
 const binds=useRef(loadBinds()).current;
 function disconnect(){manual.current=true;ready.current=false;input.current.disable();socket.current?.close();socket.current=null;}
 function open(code,resume=false){
  if(!AUTHORITATIVE_PREVIEW_ENABLED||!codePattern.test(code)||!resume&&!name.trim())return;
  disconnect();manual.current=false;setError('');setStatus('connecting');
  if(!resume){credential.current=null;localSeat.current=null;latest.current=null;setSeat(null);setState(null);}
  const ws=new WebSocket(endpoint+'/preview/'+code);socket.current=ws;
  const current=()=>socket.current===ws&&!manual.current;
  ws.onopen=()=>{if(!current())return;ws.send(JSON.stringify(resume?{type:'resume',credential:credential.current}:{type:'join',name:name.trim(),build:{skill,defense}}));};
  ws.onmessage=e=>{if(!current())return;let msg;try{msg=JSON.parse(e.data);}catch{return;}
   if(msg.type==='seat'){credential.current=msg.credential;localSeat.current=msg.id;setSeat(msg.id);setStatus('connected');}
   if(msg.type==='error'){setError(msg.error||'Server rejected request');if(localSeat.current===null){ws.close();}}
   if(msg.type==='state'){
    latest.current=msg.state;setState(msg.state);
    const id=localSeat.current,f=msg.state.match?.fighters[id];
    const canAct=msg.state.phase==='playing'&&msg.state.seats.every(s=>s?.connected)&&!!f;
    if(canAct&&!ready.current){ready.current=true;input.current.enable(f.seq);}
    else if(!canAct&&ready.current){ready.current=false;input.current.disable();}
   }
  };
  ws.onclose=()=>{if(!current())return;ready.current=false;input.current.disable();setStatus('disconnected');};
  ws.onerror=()=>{if(current())setError('Connection failed. The isolated preview server may be disabled.');};
 }
 useEffect(()=>{
  const keyMap=codeMap(binds),keyDown=e=>{if(e.repeat||e.target?.closest?.('input,select,textarea,button,[contenteditable]'))return;const a=(keyMap[e.code]||[]).find(k=>PREVIEW_ACTIONS.includes(k));if(a&&ready.current){e.preventDefault();input.current.press('key:'+e.code,a);}},keyUp=e=>input.current.release('key:'+e.code),blur=()=>input.current.clear(),hidden=()=>{if(document.hidden)blur();};
  const timer=setInterval(()=>{if(ready.current)input.current.flush();},100);
  window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);
  return()=>{clearInterval(timer);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden);disconnect();};
 },[]);
 const view=toDuelView(state,seat,room),me=state?.match?.fighters[seat],paused=state?.phase!=='playing'||!state?.seats?.every(s=>s?.connected)||status!=='connected';
 const invite=()=>{const url=new URL(location.href);url.searchParams.set('authoritativePreview','1');url.searchParams.set('room',room);return url.href;};
 const leave=()=>{if(socket.current?.readyState===1&&credential.current)socket.current.send(JSON.stringify({type:'leave'}));disconnect();location.href=location.pathname;};
 const label=s=>SOUL['legendary_soul_'+s]?.name||s;
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel sh-duel-panel" aria-label="Authoritative preview arena">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PRIVATE TEST</p><h2>Shared combat preview</h2></div><button className="sh-mp-small" onClick={leave}>Leave</button></header>
  <p>Unranked test · Legendary skills and defense only. No story rewards.</p>
  {!view&&status!=='connecting'&&status!=='connected'&&<div className="sh-mp-content">
   <label>Nickname<input maxLength={24} value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>Invite code<input maxLength={64} value={room} onChange={e=>setRoom(e.target.value.trim())}/></label>
   <button className="sh-mp-small" onClick={()=>setRoom(newCode())}>Generate invite</button>
   <label>Soul<select value={skill} onChange={e=>setSkill(e.target.value)}>{SKILLS.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label>
   <label>Defense<select value={defense} onChange={e=>setDefense(e.target.value)}>{DEFENSES.map(d=><option key={d}>{d}</option>)}</select></label>
   <button className="sh-auth-primary" disabled={!codePattern.test(room)||!name.trim()} onClick={()=>open(room)}>Join private test</button>
  </div>}
  {status==='connecting'&&<p role="status">Connecting…</p>}
  {status==='connected'&&!view&&<div><p>Waiting for the other player.</p><input readOnly value={invite()} aria-label="Private invite link" onFocus={e=>e.target.select()}/><button onClick={()=>navigator.clipboard?.writeText(invite()).catch(()=>{})}>Copy invite</button></div>}
  {view&&<div className="sh-duel-game"><div className="sh-duel-hud">{[['You',view.hp,view.maxHp],['Opponent',view.otherHp,view.otherMaxHp]].map(([n,h,m])=><div key={n} className="sh-duel-fighter-hud"><strong>{n} · {Math.ceil(h)}/{m} HP</strong><progress value={h} max={m}/></div>)}</div>
   <div className="sh-duel-surface"><DuelFighters match={view} authoritativePreview/></div>
   {view.finished?<p role="status">{view.result==='win'?'Victory':view.result==='loss'?'Defeat':'Draw'}</p>:paused?<p role="status">Match paused · reconnecting players</p>:null}
   <p>MP {Math.floor(me.mp)}/{me.maxMp} · {Math.ceil(view.seconds)}s · {primaryLabel(binds,'skill1')} {label(me.skill)}</p>
   <Controller className="sh-duel-shared-controller" pointerInput onPress={(action,id)=>input.current.press('pointer:'+id,action)} onRelease={(action,id)=>input.current.release('pointer:'+id)} onArmory={()=>input.current.clear()} disabledActions={[...UNSUPPORTED_ACTIONS,...(paused?PREVIEW_ACTIONS:me.skillCD>0||me.mp<30?['skill1']:[])]} skillViews={[{icon:SOUL['legendary_soul_'+me.skill]?.icon,cooldown:me.skillCD}]} defenseLabel={me.defense}/>
  </div>}
  {status==='disconnected'&&credential.current&&<button className="sh-auth-primary" onClick={()=>open(room,true)}>Reconnect</button>}
  {error&&<p role="alert" className="sh-auth-error">{error}</p>}
 </section></div>;
}
