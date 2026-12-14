import React,{useEffect,useRef,useState} from 'react';
import Controller from './ui/Controller.jsx';
import {loadBinds,codeMap} from './game/controls.js';
import {ITEMS,DEFAULT_LOADOUT,resolveLoadout,restAngle} from './game/gear.js';
import {drawHero} from './game/hero.js';
import {moveAngle,moveExt} from './game/combat/bladeRules.js';
import {createStoryInput,createStoryPlayback,STORY_ACTIONS} from './game/combat/storyPreviewPlayback.js';
import './multiplayerLobby.css';
import './storyAuthorityPreview.css';
const endpoint=import.meta.env.VITE_SOUL_HARVEST_PREVIEW_WS||'';
export const STORY_AUTHORITY_ENABLED=import.meta.env.VITE_SOUL_HARVEST_STORY_PREVIEW==='true'&&/^wss:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(endpoint);
const weapons=['rusty_sword','reaper_scythe','twin_daggers','iron_greatsword','hunter_spear','woodcutter_axe','brawler_gauntlets','thorn_whip','hunter_bow','iron_crossbow','gnarled_staff','pocket_glock','old_revolver','rattler_mg','warden_rifle','hellmouth_bazooka','ember_wand'];
const codePattern=/^[a-f0-9]{32}$/;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function StoryCanvas({playback,input,session}){
 const ref=useRef(null);
 useEffect(()=>{
  let raf,alive=true,cam=null;const kits=new Map();
  const draw=now=>{
   if(!alive)return;raf=requestAnimationFrame(draw);
   const canvas=ref.current,ctx=canvas?.getContext('2d');if(!ctx)return;
   const {seat,playing,names}=session.current,s=playback.current.sample(now,seat,input.current.held(),playing);
   if(!s)return;
   const w=canvas.width,h=canvas.height,me=s.fighters.find(f=>f.id===seat);if(!me)return;
   const target={x:clamp(me.x-w/2,0,Math.max(0,s.width-w)),y:clamp(me.y-h*.65,0,Math.max(0,s.height-h))};
   if(!cam||Math.hypot(target.x-cam.x,target.y-cam.y)>300)cam=target;else{cam.x+=(target.x-cam.x)*.18;cam.y+=(target.y-cam.y)*.18;}
   ctx.fillStyle='#151c2c';ctx.fillRect(0,0,w,h);
   ctx.save();ctx.translate(-cam.x,-cam.y);
   for(const p of s.terrain||[]){ctx.fillStyle=p.kind==='plat'?'#65706b':'#333b43';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle='#a4a58a';ctx.fillRect(p.x,p.y,p.w,3);}
   for(const e of s.enemies){if(e.dead||e.hidden||Math.abs(e.x-me.x)>w+100)continue;ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle=e.state==='windup'?'#ffad66':'#c8bbab';ctx.fillRect(-10,-23,20,44);ctx.fillStyle='#231924';ctx.fillRect(-6,-19,4,4);ctx.fillRect(3,-19,4,4);ctx.fillStyle='#2a1c29';ctx.fillRect(-24,-36,48,4);ctx.fillStyle='#d45b5b';ctx.fillRect(-24,-36,48*clamp(e.hp/e.maxHp,0,1),4);ctx.font='10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ddd';ctx.fillText(e.typeId||e.key,0,-42);ctx.restore();}
   for(const f of s.fighters){if(f.dead)continue;let kit=kits.get(f.weapon);if(!kit){kit=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:f.weapon}});kits.set(f.weapon,kit);}
    const a=f.atk,phase=Number(f.runPhase)||now/100,pose={...f,dir:f.dir===-1?-1:1,squash:f.squash||0,lean:f.lean||0,flip:f.flip||0,animT:f.animT||now/16,runPhase:phase,castT:f.castT||0,swordAngle:()=>a?(a.def.shot?a.def.aim||0:a.def.off?1.15:moveAngle(a.def,a.t)):restAngle(kit.gear.weapon.type,Math.abs(f.vx)>.8,phase),mainExt:()=>a&&!a.def.off?moveExt(a.def,a.t):0,offExt:()=>a&&(a.def.off||a.def.both)?moveExt(a.def,a.t):0,offAngle:()=>a&&(a.def.off||a.def.both)?moveAngle(a.def,a.t):null};
    ctx.save();try{drawHero(ctx,f.x,f.y,pose,kit);}catch{ctx.fillStyle='#bbcbd9';ctx.fillRect(f.x-10,f.y-18,20,36);}finally{ctx.restore();}
    ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillStyle=f.id===seat?'#8de5e0':'#ffffff';ctx.fillText(names[f.id]||'Player',f.x,f.y-35);
    for(const shot of f.shots||[]){ctx.fillStyle=/^#[0-9a-f]{6}$/i.test(shot.col||'')?shot.col:'#ffdca0';ctx.beginPath();ctx.arc(shot.x,shot.y,clamp(shot.r||3,2,30),0,Math.PI*2);ctx.fill();}
   }
   ctx.restore();
  };raf=requestAnimationFrame(draw);return()=>{alive=false;cancelAnimationFrame(raf);};
 },[playback,input,session]);
 return <canvas ref={ref} width={720} height={390} aria-label="Authoritative story combat view"/>;
}
export default function StoryAuthorityPreview(){
 const [room,setRoom]=useState(()=>new URLSearchParams(location.search).get('room')||''),[name,setName]=useState(''),[weapon,setWeapon]=useState('rusty_sword'),[defense,setDefense]=useState('dash'),[status,setStatus]=useState('idle'),[state,setState]=useState(null),[seat,setSeat]=useState(null),[error,setError]=useState('');
 const wsRef=useRef(null),credential=useRef(null),seatRef=useRef(null),ready=useRef(false),manual=useRef(false),playback=useRef(createStoryPlayback()),session=useRef({seat:null,playing:false,names:[]}),retry=useRef(null),input=useRef(null),roomRef=useRef('');
 if(!input.current)input.current=createStoryInput(msg=>{const ws=wsRef.current;if(ws?.readyState!==1||!ready.current||ws.bufferedAmount>4096)return false;ws.send(JSON.stringify(msg));return true;});
 function close(){manual.current=true;clearTimeout(retry.current);ready.current=false;input.current.disable();session.current.playing=false;const ws=wsRef.current;wsRef.current=null;ws?.close();}
 function open(code,resume=false){
  if(!STORY_AUTHORITY_ENABLED||!codePattern.test(code)||(!resume&&!name.trim()))return;
  close();manual.current=false;roomRef.current=code;playback.current.reset();setStatus('connecting');setError('');
  if(!resume){credential.current=null;seatRef.current=null;setSeat(null);setState(null);}
  const ws=new WebSocket(endpoint+'/story/'+code);wsRef.current=ws;
  const current=()=>wsRef.current===ws&&!manual.current;
  ws.onopen=()=>{if(current())ws.send(JSON.stringify(resume?{type:'resume',credential:credential.current}:{type:'join',name:name.trim(),build:{weapon,defense}}));};
  ws.onmessage=e=>{if(!current())return;let m;try{m=JSON.parse(e.data)}catch{return;}
   if(m.type==='seat'){credential.current=m.credential;seatRef.current=m.id;setSeat(m.id);setStatus('connected');}
   else if(m.type==='error'){setError(m.error||'Server rejected request');if(seatRef.current===null)ws.close();}
   else if(m.type==='state'&&m.state?.version==='story-coop-v1'){const s=m.state;setState(s);const f=s.match?.fighters.find(x=>x.id===seatRef.current);const can=s.phase==='playing'&&s.seats.every(x=>x?.connected)&&!!f&&!f.dead;
    if(s.match)playback.current.push(s.match,performance.now());
    session.current={seat:seatRef.current,playing:can,names:s.seats.map(x=>x?.name)};
    if(can&&!ready.current){ready.current=true;input.current.enable(f.seq);}else if(!can&&ready.current){input.current.disable();ready.current=false;}
   }
  };
  ws.onclose=()=>{if(!current())return;ready.current=false;input.current.disable();session.current.playing=false;setStatus('disconnected');};
  ws.onerror=()=>{if(current())setError('Connection unavailable. The private story server may still be disabled.');};
 }
 useEffect(()=>{const map=codeMap(loadBinds()),down=e=>{if(e.repeat||e.target?.closest?.('input,select,textarea,button,[contenteditable]'))return;const k=(map[e.code]||[]).find(k=>STORY_ACTIONS.includes(k));if(k&&ready.current){e.preventDefault();input.current.press('key:'+e.code,k);}},up=e=>input.current.release('key:'+e.code),blur=()=>input.current.clear(),hidden=()=>{if(document.hidden)blur();};const t=setInterval(()=>input.current.flush(),100);
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);
 return()=>{clearInterval(t);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden);close();};},[]);
 const leave=()=>{if(wsRef.current?.readyState===1&&credential.current)wsRef.current.send(JSON.stringify({type:'leave'}));close();location.href=location.pathname;};
 const invite=()=>{const u=new URL(location.href);u.searchParams.set('storyAuthority','1');u.searchParams.set('room',room);return u.href;};
 const match=state?.match,me=match?.fighters.find(f=>f.id===seat),paused=status!=='connected'||state?.phase!=='playing'||!state?.seats?.every(s=>s?.connected)||!!me?.dead;
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel sh-story-authority">
 <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PRIVATE TEST</p><h2>Cooperative story</h2></div><button className="sh-mp-small" onClick={leave}>Leave</button></header>
 {!match&&<><p>Server-controlled combat · No saved character rewards. Use an approved private room code.</p>{status==='idle'||status==='disconnected'&&!credential.current?<div className="sh-mp-content"><label>Nickname<input value={name} maxLength={24} onChange={e=>setName(e.target.value)}/></label><label>Room code<input value={room} maxLength={32} onChange={e=>setRoom(e.target.value.trim())}/></label><label>Weapon<select value={weapon} onChange={e=>setWeapon(e.target.value)}>{weapons.map(w=><option key={w} value={w}>{ITEMS.weapon.find(i=>i.id===w)?.name||w}</option>)}</select></label><label>Defense<select value={defense} onChange={e=>setDefense(e.target.value)}>{['dash','guard','slide','sidestep','blink'].map(d=><option key={d}>{d}</option>)}</select></label><button className="sh-auth-primary" disabled={!codePattern.test(room)||!name.trim()} onClick={()=>open(room)}>Join private test</button></div>:<p role="status">{status==='connecting'?'Connecting…':status==='connected'?'Waiting for the other player.':'Disconnected'}</p>}{status==='connected'&&<input readOnly value={invite()} aria-label="Invite link" onFocus={e=>e.target.select()}/>}</>}
 {match&&<div className="sh-story-game"><div className="sh-story-hud">{match.fighters.map(f=><div key={f.id}><strong>{state.seats[f.id]?.name} · {Math.ceil(f.hp)}/{f.maxHp} HP</strong><progress value={f.hp} max={f.maxHp}/><small>MP {Math.floor(f.mp)}/{f.maxMp}</small></div>)}</div><div className="sh-story-screen"><StoryCanvas playback={playback} input={input} session={session}/>{paused&&<span role="status" className="sh-story-pause">{match.result?.reason||'Paused · waiting for players'}</span>}</div><Controller className="sh-duel-shared-controller" pointerInput onPress={(action,id)=>input.current.press('pointer:'+id,action)} onRelease={(action,id)=>input.current.release('pointer:'+id)} onArmory={()=>input.current.clear()} disabledActions={paused?STORY_ACTIONS:['skill1','skill2']} defenseLabel={me?.defense}/></div>}
 {status==='disconnected'&&credential.current&&<button className="sh-auth-primary" onClick={()=>open(roomRef.current,true)}>Reconnect</button>}{error&&<p role="alert" className="sh-auth-error">{error}</p>}
 </section></div>;
}
