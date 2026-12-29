import {twinAt} from './game/combat/twinPistols.js';
import {drawClashVisual} from './game/combat/clashVisuals.js';
import {STORY_TEST_CLASSES} from './game/combat/storyTestClasses.js';
import {weaponSoulReady} from './game/loot/weaponSoulEngine.js';
import {STORY_TEST_SOULS} from './game/combat/storyTestSouls.js';
import {SOUL} from './game/combat/souls.js';
import {drawStoryEffects,drawStoryGuard,drawStoryStatus} from './game/combat/storyVisualRender.js';
import {drawOriginalStoryScene} from './game/storyAuthorityRender.js';
import React,{useEffect,useRef,useState} from 'react';
import Controller from './ui/Controller.jsx';
import {loadBinds,codeMap} from './game/controls.js';
import {ITEMS,DEFAULT_LOADOUT,resolveLoadout,restAngle} from './game/gear.js';
import {drawHero} from './game/hero.js';
import {pixelSprite,HERO_BOX} from './game/core/pixelSprite.js';
import {remoteHeroPose} from './game/combat/remoteAttackPose.js';
import {createStoryInput,createStoryPlayback,createStoryDiagnostics,createStoryHudGate,STORY_ACTIONS} from './game/combat/storyPreviewPlayback.js';
import {sendDecision} from './game/partyTiming.js';
import './multiplayerLobby.css';
import './storyAuthorityPreview.css';
const endpoint=import.meta.env.VITE_SOUL_HARVEST_PREVIEW_WS||'';
export const STORY_AUTHORITY_ENABLED=import.meta.env.VITE_SOUL_HARVEST_STORY_PREVIEW==='true'&&/^wss:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(endpoint);
const weapons=['rusty_sword','reaper_scythe','twin_daggers','iron_greatsword','hunter_spear','woodcutter_axe','brawler_gauntlets','thorn_whip','hunter_bow','iron_crossbow','gnarled_staff','pocket_glock','old_revolver','rattler_mg','warden_rifle','hellmouth_bazooka','ember_wand'];
const codePattern=/^[a-f0-9]{32}$/;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function StoryCanvas({playback,input,session,diagnostics}){
 const ref=useRef(null);
 useEffect(()=>{
  let raf,alive=true,cam=null;const kits=new Map();
  const draw=now=>{
   if(!alive)return;raf=requestAnimationFrame(draw);diagnostics.current.frame(now);
   const canvas=ref.current,ctx=canvas?.getContext('2d');if(!ctx)return;
   const {seat,playing,names}=session.current,s=playback.current.sample(now,seat,input.current.held(),playing);
   if(!s)return;
   const w=canvas.width,h=canvas.height,me=s.fighters.find(f=>f.id===seat);if(!me)return;
   const target={x:clamp(me.x-w/2,0,Math.max(0,s.width-w)),y:clamp(me.y-h*.65,0,Math.max(0,s.height-h))};
   if(!cam||Math.hypot(target.x-cam.x,target.y-cam.y)>300)cam=target;else{cam.x+=(target.x-cam.x)*.18;cam.y+=(target.y-cam.y)*.18;}
   drawOriginalStoryScene(ctx,s,cam,w);
   ctx.save();ctx.translate(-cam.x,-cam.y);drawStoryEffects(ctx,s,cam,w,h);
   for(const f of s.fighters){if(f.dead)continue;const mc=f.abilityFX?.masteryCharge,twin=!!mc&&twinAt(mc.type,mc.level),kitKey=f.weapon+(twin?':twin':'');let kit=kits.get(kitKey);if(!kit){kit=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:f.weapon}});if(twin)kit.gear={...kit.gear,weapon:{...kit.gear.weapon,twin}};kits.set(kitKey,kit);}
    const lock=(s.clashes||[]).find(c=>c.seat===f.id&&!c.result),pose=remoteHeroPose(f,kit,!!lock);
    ctx.save();try{const audit=import.meta.env.VITE_SOUL_HARVEST_WEAPON_AUDIT==='true'&&f.id!==seat?window.__weaponRenderAudit:null;audit?.before(ctx,f,pose,kit);pixelSprite(ctx,f.x,f.y,HERO_BOX,(c,trail)=>drawHero(c,0,0,pose,kit,{trail}));audit?.after(ctx,f,pose,kit);}catch(error){if(!kit.renderFailed){kit.renderFailed=true;console.error('Weapon renderer failed',f.weapon,error);}ctx.fillStyle='#bbcbd9';ctx.fillRect(f.x-10,f.y-18,20,36);}finally{ctx.restore();}
    ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillStyle=f.id===seat?'#8de5e0':'#ffffff';ctx.fillText(names[f.id]||'Player',f.x,f.y-35);
    drawStoryGuard(ctx,f);drawStoryStatus(ctx,f);
   }
   ctx.restore();
   for(const c of s.clashes||[])drawClashVisual(c,{ctx,worldToScreen:x=>x-cam.x,cam,VW:w,VH:h,local:c.seat===seat});
  };raf=requestAnimationFrame(draw);return()=>{alive=false;cancelAnimationFrame(raf);};
 },[playback,input,session,diagnostics]);
 return <canvas ref={ref} width={720} height={390} aria-label="Authoritative story combat view"/>;
}
export default function StoryAuthorityPreview(){
 const [room,setRoom]=useState(()=>new URLSearchParams(location.search).get('room')||''),[name,setName]=useState(''),[weapon,setWeapon]=useState('rusty_sword'),[defense,setDefense]=useState('dash'),[testSoul,setTestSoul]=useState(''),[testWeaponSoul,setTestWeaponSoul]=useState(''),[testMastery,setTestMastery]=useState(false),[testClassSkill,setTestClassSkill]=useState(''),[status,setStatus]=useState('idle'),[state,setState]=useState(null),[seat,setSeat]=useState(null),[error,setError]=useState(''),[partySize,setPartySize]=useState(2),[metrics,setMetrics]=useState(null);
 const wsRef=useRef(null),credential=useRef(null),seatRef=useRef(null),ready=useRef(false),manual=useRef(false),playback=useRef(createStoryPlayback()),session=useRef({seat:null,playing:false,names:[]}),retry=useRef(null),blockedSince=useRef(null),input=useRef(null),roomRef=useRef(''),diagnostics=useRef(createStoryDiagnostics()),hudGate=useRef(createStoryHudGate()),showMetrics=new URLSearchParams(location.search).get('fps')==='1';
 if(!input.current)input.current=createStoryInput(msg=>{const ws=wsRef.current;if(ws?.readyState!==1||!ready.current)return false;const decision=sendDecision(ws.bufferedAmount,performance.now(),blockedSince.current);blockedSince.current=decision.blockedSince;if(decision.reconnect){ready.current=false;session.current.playing=false;blockedSince.current=null;wsRef.current=null;input.current.disable();setStatus('disconnected');ws.close(4000,'congested');return false;}if(!decision.send)return false;ws.send(JSON.stringify({...msg,held:Object.fromEntries(Object.entries(msg.held).filter(([,v])=>v))}));diagnostics.current.sent(msg.seq,performance.now());return true;});
 function close(){blockedSince.current=null;manual.current=true;clearTimeout(retry.current);ready.current=false;input.current.disable();session.current.playing=false;const ws=wsRef.current;wsRef.current=null;ws?.close();}
 function open(code,resume=false){
  if(!STORY_AUTHORITY_ENABLED||!codePattern.test(code)||(!resume&&!name.trim()))return;
  close();manual.current=false;roomRef.current=code;playback.current.reset();diagnostics.current.reset();hudGate.current.reset();setStatus('connecting');setError('');
  if(!resume){credential.current=null;seatRef.current=null;setSeat(null);setState(null);}
  const ws=new WebSocket(endpoint+'/story/'+code);wsRef.current=ws;
  const current=()=>wsRef.current===ws&&!manual.current;
  ws.onopen=()=>{if(current())ws.send(JSON.stringify(resume?{type:'resume',credential:credential.current}:{type:'join',name:name.trim(),build:{weapon,defense,...(testSoul?{testSoul}:{}),...(testWeaponSoul?{testWeaponSoul}:{}),...(testMastery?{testMastery:true}:{}),...(testClassSkill?{testClassSkill}:{})},...(partySize>2?{partySize}: {})}));};
  ws.onmessage=e=>{if(!current())return;let m;try{m=JSON.parse(e.data)}catch{return;}
   if(m.type==='seat'){credential.current=m.credential;seatRef.current=m.id;setSeat(m.id);setStatus('connected');}
   else if(m.type==='error'){setError(m.error||'Server rejected request');if(seatRef.current===null)ws.close();}
   else if(m.type==='state'&&m.state?.version==='story-coop-v1'){const s=m.state;const now=performance.now();if(hudGate.current.accept(s,now))setState(s);const f=s.match?.fighters.find(x=>x.id===seatRef.current);const can=ws.readyState===1&&s.phase==='playing'&&s.seats.every(x=>x?.connected)&&!!f&&!f.dead;
    if(s.match){playback.current.push(s.match,now);diagnostics.current.snapshot(s.match.tick,f?.seq,now);}
    session.current={seat:seatRef.current,playing:can,names:s.seats.map(x=>x?.name)};
    if(can&&!ready.current){ready.current=true;input.current.enable(f.seq);}else if(!can&&ready.current){input.current.disable();ready.current=false;}
   }
  };
  ws.onclose=()=>{if(!current())return;blockedSince.current=null;ready.current=false;input.current.disable();session.current.playing=false;setStatus('disconnected');};
  ws.onerror=()=>{if(current())setError('Connection unavailable. The private story server may still be disabled.');};
 }
 useEffect(()=>{const map=codeMap(loadBinds()),down=e=>{if(e.repeat||e.target?.closest?.('input,select,textarea,button,[contenteditable]'))return;const k=(map[e.code]||[]).find(k=>STORY_ACTIONS.includes(k));if(k&&ready.current){e.preventDefault();input.current.press('key:'+e.code,k);}},up=e=>input.current.release('key:'+e.code),blur=()=>input.current.clear(),hidden=()=>{if(document.hidden)blur();};const t=setInterval(()=>input.current.flush(),200),mt=setInterval(()=>{if(showMetrics)setMetrics(diagnostics.current.stats(performance.now()));},1000);
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);
 return()=>{clearInterval(t);clearInterval(mt);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden);close();};},[]);
 const leave=()=>{if(wsRef.current?.readyState===1&&credential.current)wsRef.current.send(JSON.stringify({type:'leave'}));close();location.href=location.pathname;};
 const invite=()=>{const u=new URL(location.href);u.searchParams.set('storyAuthority','1');u.searchParams.set('room',room);return u.href;};
 const match=state?.match,me=match?.fighters.find(f=>f.id===seat),paused=status!=='connected'||state?.phase!=='playing'||!state?.seats?.every(s=>s?.connected)||!!me?.dead;
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel sh-story-authority">
 <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PRIVATE TEST</p><h2>Cooperative story</h2></div><button className="sh-mp-small" onClick={leave}>Leave</button></header>
 {!match&&<><p>Server-controlled combat · No saved character rewards. Use an approved private room code.</p>{status==='idle'||status==='disconnected'&&!credential.current?<div className="sh-mp-content"><label>Nickname<input value={name} maxLength={24} onChange={e=>setName(e.target.value)}/></label><label>Room code<input value={room} maxLength={32} onChange={e=>setRoom(e.target.value.trim())}/></label><label>Party size (first player)<select aria-label="Party size (first player)" value={partySize} onChange={e=>setPartySize(Number(e.target.value))}>{[2,3,4].map(n=><option key={n} value={n}>{n} players</option>)}</select></label><label>Weapon<select aria-label="Weapon" value={weapon} onChange={e=>{setWeapon(e.target.value);setTestWeaponSoul('');}}>{weapons.map(w=><option key={w} value={w}>{ITEMS.weapon.find(i=>i.id===w)?.name||w}</option>)}</select></label><label>Test soul (Skill 1)<select aria-label="Test soul (Skill 1)" value={testSoul} onChange={e=>setTestSoul(e.target.value)}><option value=''>None</option>{STORY_TEST_SOULS.map(id=><option key={id} value={id}>{SOUL[id]?.name||id}</option>)}</select></label><label>Test weapon infusion<select aria-label="Test weapon infusion" value={testWeaponSoul} onChange={e=>setTestWeaponSoul(e.target.value)}><option value=''>None</option>{STORY_TEST_SOULS.filter(id=>weaponSoulReady(ITEMS.weapon.find(i=>i.id===weapon)?.type,id)).map(id=><option key={id} value={id}>{SOUL[id]?.name||id}</option>)}</select></label><label>Test mastery<select aria-label="Test mastery" value={testMastery?'30':'1'} onChange={e=>setTestMastery(e.target.value==='30')}><option value='1'>Level 1</option><option value='30'>Level 30 (techniques and ultimates)</option></select></label><label>Test class skill (Skill 2)<select aria-label="Test class skill (Skill 2)" value={testClassSkill} onChange={e=>setTestClassSkill(e.target.value)}><option value=''>None</option>{STORY_TEST_CLASSES.map(n=><option key={n.id} value={n.id}>{n.cls} — {n.name}</option>)}</select></label><label>Defense<select aria-label="Defense" value={defense} onChange={e=>setDefense(e.target.value)}>{['dash','guard','slide','sidestep','blink'].map(d=><option key={d}>{d}</option>)}</select></label><button className="sh-auth-primary" disabled={!codePattern.test(room)||!name.trim()} onClick={()=>open(room)}>Join private test</button></div>:<p role="status">{status==='connecting'?'Connecting…':status==='connected'?'Waiting for players ('+(state?.seats.filter(s=>s?.connected).length||1)+'/'+(state?.seats.length||partySize)+')':'Disconnected'}</p>}{status==='connected'&&<input readOnly value={invite()} aria-label="Invite link" onFocus={e=>e.target.select()}/>}</>}
 {match&&showMetrics&&metrics&&<small aria-label="Performance diagnostics">{metrics.fps} FPS · Input confirmation {metrics.confirmationMs??'—'} ms · {metrics.snapshotHz} snapshots/s · Max gap {metrics.maxGapMs} ms</small>}{match&&<div className="sh-story-game"><div className="sh-story-hud">{match.fighters.map(f=><div key={f.id}><strong>{state.seats[f.id]?.name} · {Math.ceil(f.hp)}/{f.maxHp} HP</strong><progress value={f.hp} max={f.maxHp}/><small>MP {Math.floor(f.mp)}/{f.maxMp}</small></div>)}</div><div className="sh-story-screen"><StoryCanvas playback={playback} input={input} session={session} diagnostics={diagnostics}/>{paused&&<span role="status" className="sh-story-pause">{match.result?.reason||'Paused · waiting for players'}</span>}</div><Controller className="sh-duel-shared-controller" pointerInput onPress={(action,id)=>input.current.press('pointer:'+id,action)} onRelease={(action,id)=>input.current.release('pointer:'+id)} onArmory={()=>input.current.clear()} disabledActions={paused?STORY_ACTIONS:[...(!state?.seats[seat]?.build?.testSoul?['skill1']:[]),...(!state?.seats[seat]?.build?.testClassSkill?['skill2']:[])]} skillViews={[{icon:SOUL[state?.seats[seat]?.build?.testSoul]?.icon||'—',cooldown:me?.cooldowns?.[0]||0},{icon:STORY_TEST_CLASSES.find(n=>n.id===state?.seats[seat]?.build?.testClassSkill)?.icon||'—',cooldown:me?.cooldowns?.[1]||0}]} defenseLabel={me?.defense}/></div>}
 {status==='disconnected'&&credential.current&&<button className="sh-auth-primary" onClick={()=>open(roomRef.current,true)}>Reconnect</button>}{error&&<p role="alert" className="sh-auth-error">{error}</p>}
 </section></div>;
}
