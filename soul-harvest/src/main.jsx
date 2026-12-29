import { setAdmin } from './game/world/admin.js';
import StoryAuthorityPreview,{STORY_AUTHORITY_ENABLED} from './StoryAuthorityPreview.jsx';
import AuthoritativePreview,{AUTHORITATIVE_PREVIEW_ENABLED} from './AuthoritativePreview.jsx';
import React, { useEffect, useLayoutEffect, useRef, useState, memo } from 'react';
import { createRoot } from 'react-dom/client';
import { startPhaser } from './game/phaserHost.js';
import { LAB } from './game/world/lab.js';
import { loadLoadout, saveLoadout } from './game/gear.js';
import { loadBinds, saveBinds, primaryLabel } from './game/controls.js';
import Armory,{LookTab} from './ui/Armory.jsx';
import {characterLook,lockAppearance,loadSave} from './game/world/save.js';
import {DEFAULT_LOADOUT} from './game/gear.js';
import Controller from './ui/Controller.jsx';
import {startGamepad, GAMEPAD_HELP} from './game/gamepad.js';
import SkillPicker from './ui/SkillPicker.jsx';
import QuestTracker from './ui/QuestTracker.jsx';
import WorldPanel from './ui/WorldPanel.jsx';
import VersionAlert from './ui/VersionAlert.jsx';
import './style.css';
import FriendsPanel from './FriendsPanel.jsx';
import {db,openCharacter} from './cloudCharacter.js';
import PartyLobby from './PartyLobby.jsx';
import DuelLobby from './DuelLobby.jsx';
import TeamLobby from './TeamLobby.jsx';
import {TEAM_LOBBY_ENABLED} from './teamLobbyClient.js';
import {startPartySync} from './game/partySync.js';

// Souls panel: collapsed by default (it covers the game); the choice is remembered.
const SOULS_KEY = 'soulHarvest.soulsOpen';
const soulsOpen = () => { try { return localStorage.getItem(SOULS_KEY) === '1'; } catch (e) { return false; } };
const saveSoulsOpen = v => { try { localStorage.setItem(SOULS_KEY, v ? '1' : '0'); } catch (e) { /* storage unavailable */ } };

// Static DOM the game writes into directly (HUD, skill bar, popups). Never re-rendered by React.
const GameDom = memo(function GameDom({ onArmory, onMap, onPress, onRelease, onSwap, onCycle }) {
  const tap = a => ({ onPointerDown: e => { e.preventDefault(); onPress(a); }, onPointerUp: () => onRelease(a), onPointerLeave: () => onRelease(a), onPointerCancel: () => onRelease(a) });
  return (
    <>
      <div id="gc">
        <div id="stage" />
        <div id="magic-controls" hidden />
        <div id="soul-panel" className={soulsOpen() ? 'open' : ''}>
          <button className="soul-toggle" aria-label="Show or hide souls" onClick={e => { const p = e.currentTarget.parentElement; p.classList.toggle('open'); saveSoulsOpen(p.classList.contains('open')); e.currentTarget.blur(); }}>
            ⚗ SOULS <span className="soul-caret">▾</span>
          </button>
          <div id="soul-entries" />
        </div>
        <div id="boss-bar"><div id="boss-name" /><div id="boss-hp-bg"><div id="boss-hp-fill" /></div></div>
        <div id="msg" />
        <div id="notif" />
        <div id="lvlup">✦ LEVEL UP ✦</div>
      </div>
      <div id="hud">
        <div className="hud-section"><span className="hud-label">HP</span><div className="bar-bg" id="hp-bar-bg"><div id="hp-fill" style={{ width: '100%' }} /></div><span id="hp-txt">120/120</span></div>
        <div className="hud-section"><span className="hud-label">MP</span><div className="bar-bg" id="mp-bar-bg"><div id="mp-fill" style={{ width: '100%' }} /></div><span id="mp-txt">60/60</span></div>
        <div className="hud-section"><span className="hud-label">LVL</span><span id="level-display">1</span></div>
        <div className="hud-section"><span className="hud-label">XP</span><div className="bar-bg" id="xp-bar-bg"><div id="xp-fill" style={{ width: '0%' }} /></div></div>
        <div className="hud-section"><span>🔮</span><span id="souls-display">0</span><span className="souls-word">SOULS</span></div>
        <div className="hud-section"><span className="coin" /><span id="gold-display">0</span></div>
        <div className="hud-section"><span id="wave-display">WAVE 0</span></div>
        <button className="armory-btn map-btn" onMouseUp={e => e.currentTarget.blur()} onClick={onMap}>🗺 Map</button>
        <button className="armory-btn" onMouseUp={e => e.currentTarget.blur()} onClick={onArmory}>⚔ Armory</button>
      </div>
      <div id="skillbar">
        <div className="potion hp" data-pot="hp" {...tap('hpPotion')}><span className="pot-flask" /><span className="pot-n">2</span><span className="pot-key">H</span></div>
        {[0, 1].map(i => (
          <div className="sk" data-sl={i} key={i} {...tap('skill' + (i + 1))} title="Mouse wheel: change skill · ⇄: compare all"
            onWheel={e => onCycle(i, e.deltaY > 0 ? 1 : -1)}>
            <div className="sk-body"><span className="sk-name">empty</span><span className="sk-icon">—</span></div><div className="cd-ov" />
            <button className="sk-swap" title="Swap skill" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); e.currentTarget.blur(); onSwap(i); }}>⇄</button>
          </div>
        ))}
        <div className="potion mp" data-pot="mp" {...tap('mpPotion')}><span className="pot-flask" /><span className="pot-n">1</span><span className="pot-key">G</span></div>
      </div>
    </>
  );
});

function QuickEquipmentSwitch({hostRef,binds,disabled}){
 const [info,setInfo]=useState({unlocked:false,active:0});
 useEffect(()=>{const sync=()=>{const s=hostRef.current?.world()?.equipmentSetInfo();if(s)setInfo(old=>old.active===s.active&&old.unlocked===s.unlocked?old:{active:s.active,unlocked:s.unlocked});};sync();const timer=setInterval(sync,200);return()=>clearInterval(timer);},[hostRef]);
 if(!info.unlocked)return null;
 const key=primaryLabel(binds,'equipmentSet');
 return <div className="quick-set-wrap"><button type="button" className="armory-btn quick-set-button" disabled={disabled} aria-label={'Switch equipment to Set '+(2-info.active)} title={'Current set '+(info.active+1)+(key!=='—'?' · Shortcut '+key:'')} onClick={e=>{e.currentTarget.blur();const r=hostRef.current?.press('equipmentSet','quick-set-button');if(r?.gear)setInfo(old=>({...old,active:1-old.active}));}}>⇄ Switch to Set {2-info.active}{key!=='—'&&<kbd>{key}</kbd>}</button></div>;
}
function ControlsLine({ binds }) {
  const k = a => primaryLabel(binds, a);
  return (
    <div id="controls">
      {k('left')}/{k('right')} Move · {k('jump')} Jump (x2) · {k('attack')} Attack · {k('up')} Enter portal / talk / open · {k('up')}+{k('attack')} Up attack · {k('up')}+skill: aim up · {k('up')}{k('up')} Reload gun · {k('down')} Crouch, {k('down')}{k('down')} Drop · {k('down')}+{k('attack')} in air: Plunge · {k('dash')} Defense (<span id="def-key-label">Dash</span>) · {k('skill1')}/{k('skill2')} Skills (⇄ to swap) · {k('hpPotion')}/{k('mpPotion')} Potions · {k('armory')} Armory · {k('map')} Map · {k('equipmentSet')} Switch gear (Lv 50)
    </div>
  );
}

function App({online=false,selfId=null,initialLook=null,onMenu,onLeaveRoom,onLogout,flushRewards}) {
  const [partyStatus,setPartyStatus]=useState('Solo'),[roomView,setRoomView]=useState(null);
  const [padName,setPadName]=useState('');
  const [keyboardFull,setKeyboardFull]=useState(false);
  const fullscreenWrap=useRef(null), fullscreenActive=useRef(false), nativeFullscreen=useRef(false);
  const exitKeyboardFull=()=>{
    fullscreenActive.current=false;
    setKeyboardFull(false);
    if(document.fullscreenElement===fullscreenWrap.current)document.exitFullscreen?.().catch(()=>{});
  };
  const toggleKeyboardFull=e=>{
    e.currentTarget.blur();
    if(fullscreenActive.current){exitKeyboardFull();return;}
    // Reset input across the fullscreen transition; fresh presses resume movement.
    host.current?.clearHeld();
    fullscreenWrap.current?.querySelectorAll('.controller .pressed').forEach(b=>b.classList.remove('pressed'));
    fullscreenActive.current=true;
    setKeyboardFull(true);
    const el=fullscreenWrap.current;
    if(el?.requestFullscreen){
      try{Promise.resolve(el.requestFullscreen()).catch(()=>{});}catch{}
    }
  };
  useEffect(()=>{
    const sync=()=>{
      if(document.fullscreenElement===fullscreenWrap.current && fullscreenWrap.current){nativeFullscreen.current=true;}
      else if(nativeFullscreen.current){nativeFullscreen.current=false;fullscreenActive.current=false;setKeyboardFull(false);}
    };
    document.addEventListener('fullscreenchange',sync);
    return()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  const padUI=useRef({});
 const [pauseMenu,setPauseMenu]=useState(false),[returning,setReturning]=useState(false),[menuError,setMenuError]=useState('');
  const [loadout, setLoadout] = useState(()=>({ ...loadLoadout(), ...(initialLook?{look:initialLook}: {}) }));
  const [binds, setBindsState] = useState(loadBinds);
  const [armory, setArmory] = useState(false);
  const [picker, setPicker] = useState(null);       // skill slot being swapped
  const [panel, setPanel] = useState(null);         // world panel: shop / fast travel
  const host = useRef(null), equipmentChange=useRef(null);
  const open = useRef({ armory: false, picker: null }); open.current = { armory, picker };
  useEffect(() => {
    host.current = startPhaser({ parent: 'stage', loadout, onEquipmentSwitch:gear=>equipmentChange.current?.(gear), onArmoryKey: () => host.current?.world()?.practiceInfo()?setPanel({kind:'practice'}):setArmory(a => a?false:LAB?'lab':true), onWorldUI: p => (p && (p.kind === 'class' || p.kind === 'wsoul') ? setArmory(p.kind) : setPanel(p)),
      onEscape: () => { const o = open.current; if (o.armory) { setArmory(false); return true; } if (o.picker !== null) { setPicker(null); return true; } if(fullscreenActive.current){exitKeyboardFull();return true;} if(onMenu){setPauseMenu(v=>!v);return true;} return false; } });
    const stop=online?startPartySync(host.current,setPartyStatus,flushRewards,{selfId,onRoom:setRoomView}):()=>{};
    // Synchronous local recovery save before reload, including mobile tab suspension.
    const checkpoint=()=>{try{host.current?.world()?.save();}catch{}};
    const hidden=()=>{if(document.visibilityState==='hidden')checkpoint();};
    window.addEventListener('pagehide',checkpoint);document.addEventListener('visibilitychange',hidden);
    return () => {window.removeEventListener('pagehide',checkpoint);document.removeEventListener('visibilitychange',hidden);stop();host.current.destroy();};
  }, []);
  // Skill selection leaves the world running, but must own input until it closes.
  useLayoutEffect(()=>{host.current?.setPanelInputBlocked(!!(armory||panel!==null||picker!==null||pauseMenu));host.current?.setArmoryOpen(armory||panel!==null||pauseMenu);},[armory,panel,picker,pauseMenu]);
  const change = l => { const next={...l,look:{...l.look,body:loadout.look.body}};if(!LAB)lockAppearance(next.look);setLoadout(next); saveLoadout(next); if (host.current) {host.current.applyLoadout(next);host.current.world()?.save();} };
  equipmentChange.current=gear=>change({...loadout,gear});
  const changeBinds = b => { setBindsState(b); saveBinds(b); if (host.current) host.current.setBinds(b); };
  const openArmory=React.useCallback(()=>{host.current?.stopUIInput();return host.current?.world()?.practiceInfo()?setPanel({kind:'practice'}):setArmory(a=>a?false:LAB?'lab':true);},[]);
  const openMap = React.useCallback(() => {host.current?.stopUIInput();return host.current?.world()?.practiceInfo()?setPanel({kind:'practice'}):setPanel(p => (p && p.kind === 'map' ? null : { kind: 'map' }));}, []);
  const press = React.useCallback((a,id) => host.current?.press(a,id===undefined?'touch':'touch:'+id), []);
  const release = React.useCallback((a,id) => host.current?.release(a,id===undefined?'touch':'touch:'+id), []);
  const swap = React.useCallback(i => {if(host.current?.world()?.practiceInfo())return;host.current?.setPanelInputBlocked(true);setPicker(p => (p === i ? null : i));}, []);
  const cycle = React.useCallback((i,d)=>{if(!host.current?.world()?.practiceInfo())host.current?.cycleEquip(i,d);},[]);
  padUI.current={modal:!!(armory||panel||picker!==null||pauseMenu),close:()=>{if(pauseMenu)setPauseMenu(false);else if(armory)setArmory(false);else if(picker!==null)setPicker(null);else if(panel)setPanel(null);},menu:()=>{if(pauseMenu)setPauseMenu(false);else if(armory||panel||picker!==null){setArmory(false);setPanel(null);setPicker(null);}else if(onMenu)setPauseMenu(true);else openArmory();},armory:openArmory,map:openMap};
  useEffect(()=>startGamepad({press:a=>host.current?.press(a,'gamepad'),release:a=>host.current?.release(a,'gamepad'),ui:()=>padUI.current,onConnection:setPadName}),[]);
  const exit=async(action)=>{if(returning)return;setReturning(true);setMenuError('');try{const w=host.current?.world();if(!w)throw Error('Game is still loading');if(w.practiceInfo())w.exitPractice();w.save();await action();}catch(e){setMenuError(e.message||String(e));setReturning(false);}};
  return (
    <div id="wrap" ref={fullscreenWrap} className={keyboardFull?'sh-keyboard-fullscreen':''}>
      <style>{`
        #wrap.sh-keyboard-fullscreen { position:fixed; inset:0; width:100%; max-width:none; height:100%; height:100dvh; min-height:0; display:flex; flex-direction:column; background:#060008; overflow:hidden; padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); z-index:100; }
        #wrap.sh-keyboard-fullscreen .sh-game-top { position:relative; inset:auto; flex:none; padding: max(4px,env(safe-area-inset-top)) 6px 4px; }
        #wrap.sh-keyboard-fullscreen #gc { flex:1 1 0; min-height:0; border-width:0; }
        #wrap.sh-keyboard-fullscreen #stage { height:100%; width:100%; aspect-ratio:auto!important; }
        #wrap.sh-keyboard-fullscreen #hud { flex:none; order:0; padding-right:8px; flex-wrap:wrap; }
        #wrap.sh-keyboard-fullscreen #controls, #wrap.sh-keyboard-fullscreen #skillbar, #wrap.sh-keyboard-fullscreen .controller, #wrap.sh-keyboard-fullscreen .sh-pad-status { display:none!important; }
        .sh-fullscreen-toggle { flex:none; white-space:nowrap; min-width:0; }
        @media(max-width:500px){ .sh-fullscreen-toggle { padding:4px 7px; font-size:10px; } }
      `}</style>
      <div className="sh-game-top"><div id="titlebar">☩ Soul Harvest — The Crimson Keep ☩ <small> · {online?partyStatus:'Solo'}</small></div><QuickEquipmentSwitch hostRef={host} binds={binds} disabled={!!(armory||panel||picker!==null||pauseMenu)}/><button type="button" className="sh-menu-toggle sh-fullscreen-toggle" aria-pressed={keyboardFull} aria-label={keyboardFull?'Exit fullscreen and restore touch controls':'Fullscreen keyboard mode'} onClick={toggleKeyboardFull}>{keyboardFull?'⤡ Exit fullscreen':'⤢ Fullscreen'}</button>{onMenu&&<button className="sh-menu-toggle" onClick={()=>setPauseMenu(true)} aria-label="Game menu">☰ Menu</button>}</div>
      <GameDom onArmory={openArmory} onMap={openMap} onPress={press} onRelease={release} onSwap={swap} onCycle={cycle} />
      <ControlsLine binds={binds} />
      {padName&&<details className="sh-pad-status"><summary>🎮 Controller connected</summary><small>{padName} · {GAMEPAD_HELP}</small></details>}
      <Controller pointerInput onPress={press} onRelease={release} onSwap={swap} onArmory={openArmory} />
      {picker !== null && host.current && <SkillPicker host={host.current} slot={picker} onClose={() => setPicker(null)} />}
      <QuestTracker room={roomView} hostRef={host} onOpen={p => setPanel(p)} />
      {panel && host.current && <WorldPanel room={roomView} onQuestSave={online?flushRewards:null} world={host.current.world()} panel={panel} onClose={() => setPanel(null)} onClass={() => setArmory('class')} />}
      {armory && <Armory startTab={typeof armory === 'string' ? armory : undefined} loadout={loadout} onChange={change} binds={binds} onBinds={changeBinds} host={host.current} onClose={() => setArmory(false)} />}
      {pauseMenu&&<div className="picker-back"><section className="sh-auth-card sh-pause" role="dialog" aria-label="Game menu"><h2>Paused</h2><button className="sh-auth-primary" onClick={()=>setPauseMenu(false)}>Resume</button><button className="sh-auth-guest" disabled={returning} onClick={()=>exit(onMenu)}>{returning?'Saving…':'Save & return to main menu'}</button>{online&&onLeaveRoom&&<button className="sh-auth-guest" disabled={returning} onClick={()=>exit(onLeaveRoom)}>Leave room</button>}{onLogout&&<button className="sh-auth-guest" disabled={returning} onClick={()=>exit(onLogout)}>Log out</button>}{menuError&&<p role="alert" className="sh-auth-error">{menuError}</p>}</section></div>}
      <VersionAlert onBeforeReload={async () => { const w = host.current?.world(); if (w?.practiceInfo())w.exitPractice();w?.save();if(flushRewards&&!await flushRewards())throw Error('Cloud save incomplete. Try updating again.'); }} />
    </div>
  );
}

// Only resume a game in the same browser tab and for the same authenticated account.
const routeKey='soulHarvest.resume';
function rememberRoute(user,mode){try{sessionStorage.setItem(routeKey,JSON.stringify({user,mode}));}catch{}}
function readRoute(user){try{const r=JSON.parse(sessionStorage.getItem(routeKey)||'null');return r?.user===user&&['solo','party','menu'].includes(r.mode)?r.mode:'menu';}catch{return 'menu';}}
function clearRoute(){try{sessionStorage.removeItem(routeKey);}catch{}}
function AccountGate(){
 const [duelOpen,setDuelOpen]=useState(false),[teamOpen,setTeamOpen]=useState(false);
 const [friendsOpen,setFriendsOpen]=useState(false),[friendCount,setFriendCount]=useState(0),[partyInviteCount,setPartyInviteCount]=useState(0),[friendsFromParty,setFriendsFromParty]=useState(false);
 const [partyOpen,setPartyOpen]=useState(false),[partyTab,setPartyTab]=useState('browse'),[coop,setCoop]=useState(false);
 const [initialLook,setInitialLook]=useState(null),[nextMode,setNextMode]=useState('guest');
 const begin=(target,destination='menu')=>{if(target==='guest')setAdmin(false);const existing=characterLook();setNextMode(target);if(existing&&['male','female'].includes(existing.body)){lockAppearance(existing);setInitialLook(existing);setMode(destination);}else setMode('create');};
 const [showPassword,setShowPassword]=useState(false);
 // Sign in, or create a shared PlayVolt account (auth.users; the database's on_auth_user_created trigger makes the
 // public.profiles row from the nickname, so it works in every PlayVolt game).
 const [tab,setTab]=useState('signin'),[nickname,setNickname]=useState(''),[password2,setPassword2]=useState(''),[sentTo,setSentTo]=useState('');
 const [mode,setMode]=useState(LAB?'guest':'loading'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[session,setSession]=useState(null),[cloud,setCloud]=useState(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(LAB)return;db.auth.getSession().then(async({data,error})=>{if(error)throw error;const active=data?.session||null;setSession(active);if(active?.user){await enter(active.user,true);}else if(readRoute('guest')==='solo'&&characterLook()){setCoop(false);begin('guest','game');}else setMode('choose');}).catch(e=>{setMessage(e.message);setMode('choose');});},[]);
 useEffect(()=>{if(!cloud)return;const t=setInterval(()=>setStatus(cloud.status()),1000);return()=>clearInterval(t);},[cloud]);
 useEffect(()=>{if(!cloud)return;let active=true;const refresh=async()=>{try{await db.rpc('heartbeat',{p_activity:mode==='game'?'game':'online'});const {data,error}=await db.rpc('my_friends');if(active&&!error)setFriendCount((data||[]).filter(f=>f.kind==='incoming').length);}catch{}};refresh();const t=setInterval(refresh,30000);return()=>{active=false;clearInterval(t);};},[cloud,mode]);
 const enter=async(user,restore=false)=>{setBusy(true);setMessage('');try{const c=await openCharacter(user,{importGuest:guest=>window.confirm('A local guest character (Level '+(guest.level||1)+') was found. This account has no saved character. Transfer your guest progress to this account?')});
  // admin tools only when the server says so (public.am_i_admin checks auth.uid() against public.admins)
  try{const {data:isAdmin}=await db.rpc('am_i_admin');setAdmin(isAdmin===true);}catch{setAdmin(false);}
  setCloud(c);let route=restore?readRoute(user.id):'menu';if(route==='party'){try{const {data,error}=await db.rpc('soul_harvest_party',{action:'status'});if(error||!data?.id){route='menu';setMessage(error?'Party unavailable. Reopen the room to reconnect.':'Your previous room has ended.');}}catch{route='menu';setMessage('Party unavailable. Reopen the room to reconnect.');}}setCoop(route==='party');rememberRoute(user.id,route);begin('online',route==='menu'?'menu':'game');}catch(e){setMessage(e.message||String(e));setMode('choose');}finally{setBusy(false);}};
 const signup=async e=>{e.preventDefault();setMessage('');const nick=nickname.trim(),mail=email.trim();
  if(nick.length<2||nick.length>16)return setMessage('Nickname must be 2–16 characters.');
  if(password.length<6)return setMessage('Password must be at least 6 characters.');
  if(password!==password2)return setMessage('The two passwords do not match.');
  setBusy(true);try{const {data,error}=await db.auth.signUp({email:mail,password,options:{data:{nickname:nick},emailRedirectTo:window.location.origin+window.location.pathname}});if(error)throw error;
   if(data.session){setSession(data.session);await enter(data.user);}else{setSentTo(mail);setPassword('');setPassword2('');}
  }catch(e){setMessage(e.message||String(e));}finally{setBusy(false);}};
 const login=async e=>{e.preventDefault();setMessage('');setBusy(true);try{const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;setSession(data.session);await enter(data.user);}catch(e){setMessage(e.message||String(e));}finally{setBusy(false);}};
 useEffect(()=>{if(!cloud)return;let active=true;const refresh=async()=>{try{const {data,error}=await db.rpc('soul_harvest_party_invite',{action:'list'});if(active&&!error)setPartyInviteCount((data||[]).length);}catch{}};refresh();const t=setInterval(refresh,5000);return()=>{active=false;clearInterval(t);};},[cloud,mode]);
 if(mode==='create')return <CharacterCreator onConfirm={look=>{if(!lockAppearance(look))return;setInitialLook(look);setMode('menu');}}/>;
 if(mode==='loading')return <main className="sh-auth"><section className="sh-auth-card" role="status"><p className="sh-auth-kicker">SOUL HARVEST</p><h2>Opening the gates…</h2><p className="sh-auth-copy">Checking your PlayVolt account.</p></section></main>;

 const solo=async()=>{setBusy(true);setMessage('');try{if(cloud){const {error}=await db.rpc('soul_harvest_party',{action:'leave'});if(error)throw error;}setCoop(false);setPartyOpen(false);rememberRoute(cloud?session.user.id:'guest','solo');setMode('game');}catch(e){setMessage(e.message);}finally{setBusy(false);}};
 const signOut=async()=>{setAdmin(false);if(cloud){if(!await cloud.flush())throw Error('Cloud save incomplete. Retry before signing out.');const {error}=await db.rpc('soul_harvest_party',{action:'leave'});if(error)throw error;}if(session){const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;}cloud?.close();clearRoute();location.reload();};
 const logoutMenu=async()=>{setBusy(true);setMessage('');try{await signOut();}catch(e){setMessage(e.message);setBusy(false);}};
 const showParty=tab=>{setPartyTab(tab);setPartyOpen(true);};
 if(mode==='guest'&&LAB)return <App/>;
 if(mode==='game')return <div className="sh-game-shell"><App selfId={session?.user?.id||null} online={!!cloud&&coop} flushRewards={cloud?.flush} initialLook={initialLook} onMenu={async()=>{if(cloud&&!await cloud.flush())throw Error('Cloud save incomplete. Retry before leaving.');rememberRoute(cloud?session.user.id:'guest','menu');setInitialLook(characterLook());setMode('menu');}} onLeaveRoom={async()=>{if(!cloud)return;if(!await cloud.flush())throw Error('Cloud save incomplete. Retry before leaving.');const {error}=await db.rpc('soul_harvest_party',{action:'leave'});if(error)throw error;rememberRoute(session.user.id,'menu');setCoop(false);setInitialLook(characterLook());setPartyTab('browse');setPartyOpen(true);setMode('menu');}} onLogout={signOut}/></div>;
 if(mode==='menu')return <main className="sh-auth"><section className="sh-auth-card sh-main-menu">
 <img className="sh-auth-logo" src={import.meta.env.BASE_URL+'soul-harvest-logo.webp'} alt="Soul Harvest — The Crimson Keep"/>
 <p className="sh-auth-kicker">{cloud?cloud.nickname:'Guest adventurer'} · {cloud?(status||cloud.status()):'Local save'}</p>
 <h2>Main menu</h2><p className="sh-auth-copy">{loadSave()?'Level '+(loadSave().level||1)+' · Your adventure awaits':'Your journey begins here'}</p>
 <button className="sh-auth-primary" disabled={busy} onClick={solo}>{loadSave()?'Continue solo story':'Begin solo story'}</button>
 {cloud?<><button className="sh-auth-guest" disabled={busy} onClick={()=>showParty('browse')}>Play online · Browse rooms</button><div className="sh-menu-pair"><button className="sh-auth-guest" onClick={()=>showParty('create')}>Create room</button><button className="sh-auth-guest" onClick={()=>showParty('join')}>Join by code</button></div><p className="sh-auth-note">Online preview · Reopen your party to resume after disconnecting.</p></>:<p className="sh-auth-note">Sign in to access online rooms and cloud saves.</p>}
 {cloud&&<button className="sh-auth-guest" onClick={()=>setDuelOpen(true)}>PvP · Duel lobby (preview)</button>}
 {TEAM_LOBBY_ENABLED&&<button className="sh-auth-guest" disabled={busy} onClick={()=>setTeamOpen(true)}>PvP · 2v2 team lobby (preview)</button>}
 {cloud&&<button className="sh-auth-guest" onClick={()=>{setFriendsFromParty(false);setFriendsOpen(true);}}>Friends{friendCount>0?' ('+friendCount+' new)':''}{partyInviteCount>0?' · '+partyInviteCount+' party invite'+(partyInviteCount===1?'':'s'):''}</button>}
 <InstallGame/><button className="sh-auth-switch" disabled={busy} onClick={logoutMenu}>{cloud?'Log out':'Return to login'}</button>
 {message&&<p className="sh-auth-error" role="alert">{message}</p>}
 </section>{TEAM_LOBBY_ENABLED&&teamOpen&&<TeamLobby registered={!!session?.user&&!session.user.is_anonymous} onClose={()=>setTeamOpen(false)}/>}{duelOpen&&cloud&&<DuelLobby onClose={()=>setDuelOpen(false)}/>}{friendsOpen&&cloud&&<FriendsPanel fromParty={friendsFromParty} initialTab={friendsFromParty?'friend':partyInviteCount>0?'invites':'friend'} onClose={()=>{setFriendsOpen(false);if(friendsFromParty)showParty('browse');setFriendsFromParty(false);}} onCount={setFriendCount} onInviteCount={setPartyInviteCount} onPartyJoined={()=>{setFriendsOpen(false);setFriendsFromParty(false);setPartyInviteCount(0);showParty('browse');}}/>}{partyOpen&&cloud&&<PartyLobby user={session?.user} initialTab={partyTab} onInvite={()=>{setFriendsFromParty(true);setPartyOpen(false);setFriendsOpen(true);}} onClose={()=>setPartyOpen(false)} onPlay={()=>{setCoop(true);setPartyOpen(false);rememberRoute(session.user.id,'party');setMode('game');}}/>}</main>;

 return <main className="sh-auth">
  <div className="sh-auth-scene" aria-hidden="true"><div className="sh-auth-moon"/><div className="sh-auth-keep"><i/><i/><i/><i/><i/></div><div className="sh-auth-mist"/></div>
  <section className="sh-auth-card" aria-labelledby="sh-auth-title">
   <img className="sh-auth-logo" src={import.meta.env.BASE_URL+'soul-harvest-logo.webp'} alt="Soul Harvest — The Crimson Keep" id="sh-auth-title"/>
   <p className="sh-auth-kicker">A PLAYVOLT ADVENTURE</p>
   <div className="sh-auth-rule" aria-hidden="true"><span>◆</span></div>
   <h2>{session?'Welcome back':tab==='signup'?'Join the realm':'Enter the realm'}</h2>
   <p className="sh-auth-copy">{tab==='signup'&&!session?'Create a free PlayVolt account to save your journey across devices.':'Sign in with your PlayVolt account to continue your journey across devices.'}</p>
   {!session&&sentTo?<div className="sh-auth-sent" role="status"><p className="sh-auth-copy">✉ We sent a confirmation link to <b>{sentTo}</b>. Open it to activate your PlayVolt account, then sign in here.</p><button className="sh-auth-primary" onClick={()=>{setSentTo('');setTab('signin');}}>Back to sign in</button></div>:<>
   {!session&&<div className="sh-auth-tabs" role="tablist" aria-label="Account"><button type="button" role="tab" aria-selected={tab==='signin'} className={tab==='signin'?'on':''} onClick={()=>{setTab('signin');setMessage('');}}>Sign in</button><button type="button" role="tab" aria-selected={tab==='signup'} className={tab==='signup'?'on':''} onClick={()=>{setTab('signup');setMessage('');}}>Create account</button></div>}
   {session?<><button className="sh-auth-primary" disabled={busy} onClick={()=>enter(session.user)}>{busy?'Entering the realm…':'Continue adventure'}</button><button className="sh-auth-switch" disabled={busy} onClick={async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error){setMessage(error.message);return;}clearRoute();setSession(null);}}>Use another account</button></>:<form className="sh-auth-form" onSubmit={tab==='signup'?signup:login}>
    {tab==='signup'&&<><label htmlFor="sh-nick">Nickname</label><input id="sh-nick" type="text" autoComplete="nickname" maxLength={16} placeholder="Shown to other players" value={nickname} onChange={e=>setNickname(e.target.value)} required/></>}
    <label htmlFor="sh-email">Email address</label><input id="sh-email" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
    <label htmlFor="sh-password">Password</label><div className="sh-auth-password"><input id="sh-password" type={showPassword?'text':'password'} autoComplete={tab==='signup'?'new-password':'current-password'} placeholder={tab==='signup'?'At least 6 characters':'Your password'} value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?'Hide':'Show'}</button></div>
    {tab==='signup'&&<><label htmlFor="sh-password2">Confirm password</label><input id="sh-password2" type={showPassword?'text':'password'} autoComplete="new-password" placeholder="Type it again" value={password2} onChange={e=>setPassword2(e.target.value)} required/></>}
    <button className="sh-auth-primary" disabled={busy}>{busy?(tab==='signup'?'Creating your account…':'Entering the realm…'):(tab==='signup'?'Create account & play':'Sign in & play')} <span aria-hidden="true">›</span></button>
    {tab==='signup'&&<p className="sh-auth-note">One PlayVolt account works in every PlayVolt game.</p>}
   </form>}</>}
   {message&&<p className="sh-auth-error" role="alert">{message}</p>}
   <div className="sh-auth-or"><span>OR</span></div>
   <button className="sh-auth-guest" disabled={busy} onClick={()=>begin('guest')}>Play as guest</button>
   <p className="sh-auth-note">Guest progress stays on this device.</p>
   <InstallGame/>
   <p className="sh-auth-footer">ONE ACCOUNT <span>◆</span> THE PLAYVOLT UNIVERSE</p>
  </section>
 </main>;
}

function CharacterCreator({onConfirm}){
 const [selected,setSelected]=useState(null),[draft,setDraft]=useState(()=>structuredClone(DEFAULT_LOADOUT)),[confirm,setConfirm]=useState(false);
 const choose=body=>{setSelected(body);setDraft(d=>({...d,look:{...d.look,body}}));setConfirm(false);};
 return <main className="sh-auth sh-create"><section className="sh-auth-card sh-create-card"><p className="sh-auth-kicker">YOUR JOURNEY BEGINS</p><h1>Create your character</h1><p className="sh-auth-copy">Choose your character's gender. This choice is permanent.</p>
 <div className="sh-create-choice">{['male','female'].map(body=><button key={body} type="button" aria-pressed={selected===body} className={selected===body?'chosen':''} onClick={()=>choose(body)}>{body==='male'?'♂ Male':'♀ Female'}</button>)}</div>
 {selected&&<LookTab creating={false} loadout={draft} onChange={l=>setDraft({...l,look:{...l.look,body:selected}})}/>}
 {selected&&<label className="sh-create-confirm"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> I understand this choice cannot be changed.</label>}
 <button className="sh-auth-primary" disabled={!selected||!confirm} onClick={()=>onConfirm(draft.look)}>Begin adventure</button>
 </section></main>;
}
function InstallGame(){
 const [prompt,setPrompt]=useState(null),[help,setHelp]=useState(false),[installed,setInstalled]=useState(()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true);
 useEffect(()=>{const onPrompt=e=>{e.preventDefault();setPrompt(e);};const onInstalled=()=>{setInstalled(true);setPrompt(null);};window.addEventListener('beforeinstallprompt',onPrompt);window.addEventListener('appinstalled',onInstalled);return()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);};},[]);
 if(installed)return null;
 return <div className="sh-install"><button type="button" onClick={async()=>{if(prompt){await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted')setInstalled(true);setPrompt(null);}else setHelp(v=>!v);}}>Install Soul Harvest</button>{help&&<p>iPhone/iPad: open in Safari, tap Share, then Add to Home Screen. Android: open the browser menu and choose Install app or Add to Home screen. Open the new icon to play without browser tabs.</p>}</div>;
}
// CI build only. Exercise the real ordinary room controller with an isolated RPC fixture.
if(import.meta.env.VITE_SOUL_HARVEST_WEAPON_AUDIT==='true')window.__partyEnemyAuditStart=()=>{
 const h=window.soulHarvest;if(!h)throw Error('Game not initialized');
 const rpc=(name,args)=>({abortSignal:()=>window.__partyEnemyAuditRPC(name,args)});
 const socketFactory=()=>({setRoom(){},refreshMap(){},offline(){},wake(){},stop(){},isReady:()=>false,status:()=>''});
 return startPartySync({...h,world:()=>h.world},s=>window.__partyEnemyAuditStatus=s,null,{rpc,socketFactory});
};
createRoot(document.getElementById('root')).render(STORY_AUTHORITY_ENABLED&&new URLSearchParams(location.search).get('storyAuthority')==='1'?<StoryAuthorityPreview/>:AUTHORITATIVE_PREVIEW_ENABLED&&new URLSearchParams(location.search).get('authoritativePreview')==='1'?<AuthoritativePreview/>:<AccountGate />);
if('serviceWorker' in navigator&&!LAB){window.addEventListener('load',()=>navigator.serviceWorker.register(new URL('./sw.js',document.baseURI)).catch(e=>console.warn('App installation unavailable',e)));}
