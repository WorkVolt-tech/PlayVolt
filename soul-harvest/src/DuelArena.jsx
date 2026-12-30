import React,{useState,useEffect,useRef} from 'react';
import {SOUL} from './game/combat/souls.js';
import DuelFighters from './DuelFighters.jsx';
import {db} from './cloudCharacter.js';
import './multiplayerLobby.css';
import {createDuelInput} from './game/combat/duelInput.js';
import {RELOAD_TAP_MS} from './game/combat/reloadTap.js';
import Controller from './ui/Controller.jsx';
import {loadBinds,codeMap,primaryLabel} from './game/controls.js';
import {loadSave} from './game/world/save.js';
const supported=new Set(['left','right','jump','attack','dash','guard','reload','skill1','skill2']);
export default function DuelArena({onExit}){
 const [match,setMatch]=useState(null),[error,setError]=useState(''),[held,setHeld]=useState('idle'),[leaving,setLeaving]=useState(false);
 const [tab,setTab]=useState('game'),[confirmLeave,setConfirmLeave]=useState(false),[rematchPending,setRematchPending]=useState(false);
 const tabRef=useRef('game'),canAct=useRef(false),leavingRef=useRef(false);
 const controls=useRef(null);if(!controls.current)controls.current=createDuelInput();
 const alive=useRef(true),rematch=useRef(false),lastMatch=useRef(null),wasFinished=useRef(false);
 const binds=useRef(loadBinds()).current;
 const defense=useRef(loadSave()?.defense==='guard'?'guard':'dash').current;
 const mapAction=a=>a==='dash'?defense:a;
 const syncHeld=()=>setHeld([...controls.current.held()].join(' '));
 const change=()=>{controls.current.clear();syncHeld();};
 const lastUp=useRef(-1e9);
 const press=(source,action)=>{if(action==='attack')lastUp.current=-1e9;
  if(action==='up'){if(tabRef.current!=='game'||!canAct.current||leavingRef.current)return;const now=performance.now();if(now-lastUp.current<RELOAD_TAP_MS){lastUp.current=-1e9;controls.current.press('tap:reload','reload');controls.current.release('tap:reload');syncHeld();}else lastUp.current=now;return;}
  if(!supported.has(action))return;if(tabRef.current!=='game'||!canAct.current||leavingRef.current)return;controls.current.press(source,action);syncHeld();};
 const release=(source,cancel=false)=>{controls.current.release(source,cancel);syncHeld();};
 const command=()=>{if(tabRef.current!=='game'||!canAct.current||leavingRef.current)return 'idle';const next=controls.current.next();syncHeld();return next;};
 const down=e=>{if(tabRef.current!=='game'||!canAct.current||leavingRef.current||e.target?.closest?.('button,input,textarea,select,[contenteditable]'))return;const action=(codeMap(binds)[e.code]||[]).map(mapAction).find(a=>supported.has(a)||a==='up')||(e.code==='KeyR'?'reload':e.code==='ShiftLeft'?'guard':null);if(action){e.preventDefault();if(!e.repeat)press('key:'+e.code,action);}};
 useEffect(()=>{alive.current=true;let timer;const up=e=>release('key:'+e.code),blur=()=>change('idle');
 async function tick(){try{const sent=rematch.current?'rematch':command();const {data,error}=await db.rpc('soul_harvest_duel_tick',{input:sent});if(error)throw error;if(!alive.current)return;if(data?.id!==lastMatch.current||data?.youRematch||!data?.finished){rematch.current=false;setRematchPending(false);}if(data?.id!==lastMatch.current||data?.finished||!data||data.countdown>0)change('idle');if(data?.id!==lastMatch.current||Boolean(data?.finished)!==wasFinished.current){tabRef.current='game';setTab('game');setConfirmLeave(false);}wasFinished.current=Boolean(data?.finished);lastMatch.current=data?.id;canAct.current=Boolean(data&&!data.finished&&!(data.countdown>0));setMatch(data);setError(data?'':'Duel room is no longer available.');}catch(e){if(alive.current){canAct.current=false;change('idle');setError(e.message||'Connection interrupted');if(rematch.current){rematch.current=false;setRematchPending(false);}}}finally{if(alive.current)timer=setTimeout(tick,100);}}
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);const hide=()=>{if(document.hidden)blur();};document.addEventListener('visibilitychange',hide);tick();return()=>{alive.current=false;clearTimeout(timer);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hide);};},[]);
 async function leave(){if(leavingRef.current)return;leavingRef.current=true;setLeaving(true);change('idle');try{await onExit();}catch(e){setError(e.message);leavingRef.current=false;setLeaving(false);}}
 function requestRematch(){if(!match?.finished||match.youRematch||rematch.current||leavingRef.current)return;change('idle');rematch.current=true;setRematchPending(true);}
 function navigate(next){change('idle');tabRef.current=next;setTab(next);setConfirmLeave(false);}
 const result=match?.finished?({win:{title:'Victory',label:'You won the duel.',tone:'win'},loss:{title:'Defeat',label:'Your opponent won the duel.',tone:'loss'},draw:{title:'Draw',label:'Neither fighter won.',tone:'draw'}}[match.result]||{title:'Match finished',label:'Result unavailable.',tone:'draw'}):null;
 const rematchLabel=match?.youRematch?'Waiting for opponent…':rematchPending?'Requesting…':match?.otherRematch?'Accept rematch':'Play again';
 const finalFighters=match?[['You',match.hp,match.maxHp??100],['Opponent',match.otherHp,match.otherMaxHp??100]]:[];
 const blocked=!match||match.finished||match.countdown>0||leaving;
 const seconds=Math.max(0,Math.ceil(match?.seconds??180));
 const timeLabel=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 const statusLabel=status=>['freeze','root','poison','hex','stagger','burn'].filter(k=>Date.parse(status?.[k]||'')>Date.parse(match?.serverNow||'')).map(k=>({freeze:'❄ Frozen',root:'🌿 Rooted',poison:'☠ Poisoned',hex:'◈ Hexed',stagger:'Staggered',burn:'Burning'})[k]).join(' · ');
 const skills=[0,1].map(i=>{const id=match?.skills?.[i],skill=SOUL[id],cooldown=Math.max(0,Date.parse(match?.skillCooldowns?.[id]||'')-Date.parse(match?.serverNow||new Date().toISOString()))||0;return {icon:skill?.icon,cooldown,disabled:!skill||cooldown>0||match?.mp<skill?.mp};});
 const unavailable=[...(match?.mag!=null&&!blocked?[]:['up']),'down','hpPotion','mpPotion',...skills.flatMap((skill,i)=>skill.disabled?['skill'+(i+1)]:[]),...(blocked?['left','right','jump','attack','dash','skill1','skill2']:[])];
 const key=a=>primaryLabel(binds,a);

 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel sh-duel-panel" role="dialog" aria-modal="true" aria-label="Friendly duel arena">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PVP</p><h2>Friendly Duel</h2></div><strong className="sh-duel-clock">{match?match.finished?'Finished':match.countdown>0?'Get ready · '+Math.ceil(match.countdown):timeLabel:'Connecting'}</strong></header>
  <nav className="sh-mp-tabs" aria-label="Duel navigation">{[['game',match?.finished?'Result':'Game'],['info','Info'],['room','Room']].map(([id,label])=><button key={id} aria-pressed={tab===id} disabled={leaving} onClick={()=>navigate(id)}>{label}</button>)}</nav>
  {tab==='game'?match?result?<div className="sh-duel-result">
   <div className={'sh-duel-result-banner '+result.tone}><small>FRIENDLY DUEL · FINAL RESULT</small><h3>{result.title}</h3><p>{result.label}</p></div>
   <div className="sh-duel-result-actions"><button className="sh-auth-primary" disabled={match.youRematch||rematchPending||leaving} onClick={requestRematch}>{rematchLabel}</button><button className="sh-mp-small sh-mp-danger" disabled={leaving||rematchPending} onClick={leave}>{leaving?'Leaving…':'Leave room'}</button></div>
   {match.otherRematch&&!match.youRematch&&<p className="sh-duel-result-note" role="status">Opponent requested a rematch.</p>}
   <div className="sh-duel-hud">{finalFighters.map(([label,hp,max])=><div className="sh-duel-fighter-hud" key={label}><div><strong>{label}</strong><span>{hp}/{max} HP</span></div><progress aria-label={label+' final health'} value={hp} max={max}/></div>)}</div>
   <div className="sh-duel-surface"><DuelFighters match={match}/></div>
  </div>:<div className="sh-duel-game">
   <div className="sh-duel-hud">
    {[['You',match.hp,match.maxHp??100,match.status],['Opponent',match.otherHp,match.otherMaxHp??100,match.otherStatus]].map(([label,hp,max,status])=><div className="sh-duel-fighter-hud" key={label}><div><strong>{label}</strong><span>{hp}/{max} HP</span></div><progress aria-label={label+' health'} value={hp} max={max}/>{statusLabel(status)&&<small>{statusLabel(status)}</small>}</div>)}
   </div>
   <div className="sh-duel-surface"><DuelFighters match={match}/></div>
   <div className="sh-duel-action-area">
    <div className="sh-duel-resources"><span>MP {match.mp??60}/{match.maxMp??60}</span><progress aria-label="Mana" value={match.mp??60} max={match.maxMp??60}/>{match.mag!=null&&<span>{match.reload>0?'Reloading '+(match.reload/1000).toFixed(1)+'s':'Ammo '+match.ammo+'/'+match.mag}</span>}{match.comboMax>1&&<span>Combo {match.combo??0}/{match.comboMax}{match.recovery>0?' · Recovering':''}</span>}</div>
    <Controller className="sh-duel-shared-controller" pointerInput onPress={(action,id)=>press('pointer:'+id,mapAction(action))} onRelease={(action,id,cancel)=>release('pointer:'+id,cancel)} onArmory={()=>navigate('info')} disabledActions={unavailable} skillViews={skills} defenseLabel={defense==='guard'?'Guard':'Dash'}/>
    <div className="sh-duel-aux"><button className="sh-mp-small" disabled={blocked} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press('pointer:'+e.pointerId,defense==='guard'?'dash':'guard');}} onPointerUp={e=>release('pointer:'+e.pointerId)} onPointerCancel={e=>release('pointer:'+e.pointerId,true)} onLostPointerCapture={e=>release('pointer:'+e.pointerId,true)}>{defense==='guard'?'Dash':'Guard'}</button>{match.mag!=null&&<button className="sh-mp-small" disabled={blocked} onClick={()=>{press('aux:reload','reload');release('aux:reload');}}>Reload</button>}</div>

   </div>
  </div>:<div className="sh-mp-content" role="status">Connecting to arena…</div>:tab==='info'?<div className="sh-mp-content">
    {result&&<><h3>Final statistics</h3><div className="sh-mp-player"><span>Result</span><strong>{result.title}</strong></div>{finalFighters.map(([label,hp,max])=><div className="sh-mp-player" key={label}><span>{label} · Remaining HP</span><strong>{hp}/{max} ({max>0?Math.round(hp/max*100):0}%)</strong></div>)}<div className="sh-mp-player"><span>Your remaining mana</span><strong>{match.mp??0}/{match.maxMp??60}</strong></div><p>Damage dealt and hit totals are not tracked by the current duel service.</p></>}
    <h3>Match information</h3><p>The shared game controller is used here. Up/down directional combat, potions, skill swapping and other defense variants are not supported by the duel server yet; their unavailable controls are shown in place. Do not treat this prototype as full combat parity.</p><p>Friendly arena prototype. Normalized stats, weapon-specific combat and equipped souls. No character rewards or rating changes.</p>
    {match?.weapon&&<div className="sh-mp-social-card"><strong>{match.weapon.type}</strong><small>{match.weapon.damage} base damage · {match.weapon.reach} reach · {match.weapon.cooldown/1000}s cooldown</small></div>}
    {match&&<><h3>Combat statistics</h3>{[['Defense',match.totalDefense],['Spell damage bonus',match.totalSpellDamageBonus==null?null:match.totalSpellDamageBonus+'%'],['Weapon critical chance',match.weaponCritChance==null?null:match.weaponCritChance+'%']].filter(([,value])=>value!=null).map(([label,value])=><div className="sh-mp-player" key={label}><span>{label}</span><strong>{value}</strong></div>)}</>}
    <details><summary>Keyboard controls</summary><p>{key('left')}/{key('right')} move · {key('jump')} jump · {key('attack')} attack · {key('dash')} defense · {key('skill1')}/{key('skill2')} skills · R or {key('up')} twice reload · Shift guard.</p></details><p>{result?'Return to Result to request a rematch.':'The duel continues while you view menus. Return to Game to fight.'}</p>
  </div>:<div className="sh-mp-content"><h3>Room options</h3><p>{match?.finished?'Leave the completed match or return to Result for a rematch.':'The duel continues while this menu is open. Leaving an active duel forfeits the match.'}</p>{confirmLeave?<div className="sh-mp-social-card"><strong>{match?.finished?'Leave this duel?':'Forfeit and leave the duel?'}</strong><div className="sh-mp-button-row"><button className="sh-mp-small sh-mp-danger" disabled={leaving} onClick={leave}>{leaving?'Leaving…':'Confirm leave'}</button><button className="sh-mp-small" disabled={leaving} onClick={()=>setConfirmLeave(false)}>Cancel</button></div></div>:<button className="sh-mp-small sh-mp-danger" disabled={leaving} onClick={()=>setConfirmLeave(true)}>Leave duel</button>}<button className="sh-auth-primary" disabled={leaving} onClick={()=>navigate('game')} >{result?'Back to result':'Back to game'}</button></div>}
  {error&&<p className="sh-auth-error sh-mp-error" role="alert">{error}</p>}
 </section></div>;
}
