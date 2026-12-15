import React, { useEffect, useMemo, useRef, useState } from 'react';
import {EquipmentTile,EquipmentSetCards} from './EquipmentPicker.jsx';
import {itemArt} from './itemArt.js';

import { cleanOverviewLayout, visibleMapEdges, separateMapRoutes, isShortcutEdge, directAreaLayout, doorSide, mapEdges, isCampaignArea, routeMapEdges, areaPaths } from '../game/world/mapLayout.js';

const CW=180, CH=108, NW=142, NH=66, PAD=100;
function mapNameLines(name){
  if(name.length<=22)return [name];
  let split=name.lastIndexOf(' ',22);if(split<1)split=22;
  const rest=name.slice(split).trim();
  return [name.slice(0,split),rest.length>23?rest.slice(0,22)+'…':rest];
}

// All campaign locations remain visible; discovery does not grant access.
function WorldMap({world,room}){
  const info=world.mapInfo(),box=useRef(null),[all,setAll]=useState(false),[direct,setDirect]=useState(false),[shortcuts,setShortcuts]=useState(false),[zoom,setZoom]=useState(1),[fitRequest,setFitRequest]=useState(0);
  const zoomAnchor=useRef(null),lastFit=useRef(0);
  const story=info.story;
  const topology=info.maps.map(m=>m.id+':'+m.width+':'+m.links.map(l=>[l.id,l.to,l.x,l.y,!!l.shortcut].join(',')).join(';')).join('|');
  const globalLayout=useMemo(()=>cleanOverviewLayout(info.maps),[topology]);
  const here=info.maps.find(m=>m.here),[selectedMap,setSelectedMap]=useState(null);
  const selected=info.maps.find(m=>m.id===selectedMap)||here;
  const exits=areaPaths(info.maps,selected?.id),adjacent=new Set(exits.map(l=>l.to));
  const layout=useMemo(()=>direct&&selected?directAreaLayout(info.maps,selected.id):globalLayout,[direct,selected?.id,globalLayout]);
  const teammates=(room?.members||[]).filter(m=>!m.self&&m.map);
  const visible=info.maps.filter(m=>direct?(m.id===selected?.id||adjacent.has(m.id)):teammates.some(t=>t.map===m.id)||all||m.visited||m.near||m.here||m.id===selected?.id||adjacent.has(m.id)||isCampaignArea(m.id)||m.id===story.targetMap||m.id===story.bossMap);
  const byId=Object.fromEntries(visible.map(m=>[m.id,m]));
  const pos=id=>({x:PAD+layout[id][0]*CW,y:PAD+layout[id][1]*CH});
  useEffect(()=>{setSelectedMap(null);},[here?.id]);
  const allEdges=mapEdges(info.maps),edges=visibleMapEdges(allEdges,{direct,selected:selected?.id,shortcuts,visibleIds:new Set(visible.map(m=>m.id))});
  const routes=useMemo(()=>routeMapEdges(layout,visibleMapEdges(allEdges,{direct,selected:selected?.id,shortcuts})),[layout,topology,direct,shortcuts,direct?selected?.id:null]);
  const displayRoutes=useMemo(()=>separateMapRoutes(routes,edges,{cw:CW,ch:CH,pad:PAD,nw:NW,nh:NH}).points,[routes,edges.map(e=>e.key).join('|')]);
  const routePoints=edges.flatMap(e=>routes[e.key]||[]);
  const xs=[...visible.map(m=>layout[m.id][0]),...routePoints.map(p=>p[0])],ys=[...visible.map(m=>layout[m.id][1]),...routePoints.map(p=>p[1])];
  const minX=Math.min(...xs,0),minY=Math.min(...ys,0),maxX=Math.max(...xs,0),maxY=Math.max(...ys,0);
  // Tight bounds around visible geometry (including outer routing lanes).
  const left=PAD+Math.min(...xs,0)*CW-46,top=PAD+Math.min(...ys,0)*CH-46;
  const W=(maxX-minX)*CW+NW+92,H=(maxY-minY)*CH+NH+92;
  function center(id){const el=box.current;if(!el||!id||!layout[id])return;const p=pos(id);el.scrollLeft=(p.x+NW/2-left)*zoom-el.clientWidth/2;el.scrollTop=(p.y+NH/2-top)*zoom-el.clientHeight/2;}
  function zoomTo(value){const el=box.current;if(!el)return;const next=Math.max(.025,Math.min(2.5,value));if(next===zoom)return;zoomAnchor.current={x:(el.scrollLeft+el.clientWidth/2)/zoom,y:(el.scrollTop+el.clientHeight/2)/zoom};setZoom(next);}
  function fitMap(){setAll(true);setDirect(false);setFitRequest(n=>n+1);}
  useEffect(()=>{const el=box.current;if(!el)return;
    if(fitRequest!==lastFit.current){lastFit.current=fitRequest;zoomAnchor.current=null;setZoom(Math.max(.025,Math.min(1,(el.clientWidth-4)/W,(el.clientHeight-4)/H)));el.scrollLeft=0;el.scrollTop=0;return;}
    center(selectedMap||here?.id);
  },[selectedMap,direct,all,here?.id,fitRequest]);
  useEffect(()=>{const el=box.current,a=zoomAnchor.current;if(el&&a){el.scrollLeft=a.x*zoom-el.clientWidth/2;el.scrollTop=a.y*zoom-el.clientHeight/2;zoomAnchor.current=null;}},[zoom]);
  useEffect(()=>{const el=box.current;if(!el)return;const wheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoomTo(zoom*Math.exp(-e.deltaY*.006));}};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[zoom]);
  const connected=e=>e.from===selected?.id||e.to===selected?.id;
  const edgeLocked=e=>{const outgoing=e.doors.filter(d=>d.from===selected?.id);return outgoing.length?outgoing.every(d=>d.sealed):e.sealed;};
  const chapters=info.maps.filter(m=>m.chapter).sort((a,b)=>a.chapter-b.chapter);
  const {stats}=info;
  return <>
    <div className="wm-stats">
      <span>🗺 {stats.visited}/{stats.total} places</span><span>☩ {stats.bosses}/{stats.bossTotal} bosses</span><span>▣ {stats.chests}/{stats.chestTotal} chests</span>
      <span className="wm-ab">{info.abilities.length?'✦ '+info.abilities.join(' · '):'✦ No abilities yet'}</span>
    </div>
    <div className="wm-route-summary">
      <strong>{story.selected==='none'?'No quest tracked':story.selected==='story'?(story.done?'Campaign complete · Endgame':'Chapter '+story.current+' — '+story.next?.title):story.objectiveName}</strong>
      <span>{story.completed}/{story.total} chapters complete{story.goal?' · '+story.goal:''}</span>
      {story.step&&<span>{story.step}</span>}{story.todo&&<span>{story.todo}</span>}
    </div>
    <div className="wm-map-controls">
      <button type="button" onClick={()=>{setSelectedMap(null);center(here?.id);}} disabled={!here}>My location</button>
      <button type="button" onClick={()=>{setSelectedMap(story.targetMap);center(story.targetMap);}} disabled={!story.targetMap}>Tracked objective</button>
      <select aria-label="Jump to chapter" value="" onChange={e=>{setSelectedMap(e.target.value);center(e.target.value);}}>
        <option value="">Jump to chapter</option>
        {chapters.map(m=><option key={m.id} value={m.id}>Chapter {m.chapter} — {m.name}</option>)}
        {layout.ascension_tower&&<option value="ascension_tower">Tower of Ascension</option>}
      </select>
      <button type="button" aria-pressed={all} onClick={()=>setAll(v=>!v)}>{all?'Show campaign':'Show all areas'}</button>
      {!direct&&<button type="button" aria-pressed={shortcuts} onClick={()=>setShortcuts(v=>!v)}>{shortcuts?'Hide shortcuts':'Show shortcuts'}</button>}
      <button type="button" aria-pressed={direct} onClick={()=>{setDirect(v=>!v);setFitRequest(n=>n+1);}}>{direct?'Show overview':'Direct paths only'}</button>
    </div>
    {teammates.length>0&&<div className="wm-map-controls">{teammates.map(t=><button key={t.id} onClick={()=>{setSelectedMap(t.map);center(t.map);}} disabled={!globalLayout[t.map]}>{t.host?'♛ ':''}{t.name} · {info.maps.find(m=>m.id===t.map)?.name||'Outside world'}</button>)}</div>}
    {selected&&<section className="wm-exits" aria-label="Area paths"><div className="wm-exits-head"><b>{selected.name}</b><span>{selected.here?'Current area':selected.region}</span></div><p className="wp-help">All direct doors, including shortcuts · select a destination to locate it.</p>{exits.length?exits.map(l=><div key={l.id} className="wm-exit" data-door={l.id} data-destination={l.to}><button type="button" onClick={()=>{setSelectedMap(l.to);center(l.to);}}>{l.sealed?'🔒 ':''}{doorSide(selected,l)==='left'?'← ':doorSide(selected,l)==='right'?'→ ':''}{l.label}{l.internal?' (within this area)':''}</button>{doorSide(selected,l)&&<span className="wm-door-side">{doorSide(selected,l)==='left'?'Left side':'Right side'}{Number.isFinite(selected.floor)&&l.y<selected.floor-80?' · upper level':''}</span>}{l.sealed&&<span>{l.reason||'Sealed'}</span>}</div>):<p className="wp-help">No connected doors.</p>}</section>}
    <div className="wm-zoom-controls" aria-label="Map zoom"><button type="button" aria-label="Zoom out" onClick={()=>zoomTo(zoom/1.3)} disabled={zoom<=.025}>−</button><button type="button" aria-label="Reset map zoom" onClick={()=>zoomTo(1)}>{Math.round(zoom*100)}%</button><button type="button" aria-label="Zoom in" onClick={()=>zoomTo(zoom*1.3)} disabled={zoom>=2.5}>+</button><button type="button" onClick={fitMap}>Fit entire map</button></div>
    <div className="wm-scroll" ref={box}>
      <svg width={W*zoom} height={H*zoom} viewBox={`${left} ${top} ${W} ${H}`} className="wm-svg" aria-label="Campaign world map">
        {edges.slice().sort((a,b)=>Number(connected(a))-Number(connected(b))).map(e=>{
          const points=displayRoutes[e.key].map(p=>p.join(',')).join(' ');
          const shortcut=isShortcutEdge(e),active=connected(e);
          return <g key={e.key} data-path={e.key} data-shortcut={shortcut?'true':'false'}><title>{e.doors.map(d=>(byId[d.from]?.name||d.from)+' → '+(d.label||byId[d.to]?.name||d.to)+(d.sealed?' (sealed'+(d.reason?': '+d.reason:'')+')':'')).join('\n')}</title>
            <polyline points={points} className={active?"wm-link-halo":"wm-link-underpass"}/>
            <polyline points={points} className={'wm-link'+(byId[e.from].visited&&byId[e.to].visited?'':' faint')+(shortcut?' shortcut':'')+(active?' active':'')+(edgeLocked(e)?' sealed':'')}/>
          </g>;
        })}
        {visible.map(m=>{
          const p=pos(m.id),campaign=isCampaignArea(m.id),objective=m.id===story.targetMap,known=all||m.visited||campaign||objective||adjacent.has(m.id)||m.id===selected?.id||teammates.some(t=>t.map===m.id);
          const name=known?m.name:'???',lines=mapNameLines(name);
          const label=m.chapter?'Chapter '+m.chapter+(m.boss?.done?' · Complete':''):m.id==='ascension_tower'?'Endgame':known?m.region:'Undiscovered';
          return <g key={m.id} data-area={m.id} role="button" tabIndex={0} aria-label={'Show paths for '+name} onClick={()=>setSelectedMap(m.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedMap(m.id);}}} transform={`translate(${p.x},${p.y})`} className={'wm-node'+(!m.visited?' unknown':'')+(campaign?' campaign':'')+(objective?' objective':'')+(m.here?' here':'')+(selected?.id===m.id?' picked':'')}>
            <title>{name+' — '+label+(objective?' · Current objective':'')+(m.here?' · You are here':'')}</title>
            <rect width={NW} height={NH} rx="6"/>
            <text x={NW/2} y={lines.length===1?21:15} className="wm-name">{lines.map((line,i)=><tspan key={i} x={NW/2} dy={i?12:0}>{line}</tspan>)}</text>
            <text x={NW/2} y="40" className="wm-region">{label}</text>
            <text x={NW/2} y="55" className="wm-icons">
              {objective&&<tspan className="wm-objective-mark">◆ </tspan>}
              {known&&m.waystone&&<tspan className={m.waystone==='on'?'ws-on':'ws-off'}>⛩ </tspan>}
              {known&&m.boss&&<tspan className={m.boss.done?'boss-done':'boss'}>{m.boss.done?'✓':'☠'} </tspan>}
              {known&&m.chests>0&&<tspan className={m.opened===m.chests?'ch-done':'ch'}>▣{m.opened}/{m.chests}</tspan>}
            </text>
            {m.here&&<circle cx={NW-9} cy="9" r="4" className="wm-you"/>}
            {teammates.filter(t=>t.map===m.id).map((t,i)=><g key={t.id}><circle cx={9+i*11} cy="9" r="4" fill={t.host?'#ffd27a':'#79d6ff'}/><title>{t.name}{t.host?' · Host':''}</title></g>)}
          </g>;
        })}
      </svg>
    </div>

    <p className="wp-help wm-legend"><b className="wm-objective-mark">◆</b> story objective · <b className="wm-you-k">●</b> you · <b className="ws-on">⛩</b> waystone · <b className="boss">☠</b> boss · <b className="boss-done">✓</b> slain · ▣ chests · gold: selected passage · dashed: shortcut or sealed route (red) · dim: unexplored · crossings are not junctions. Shortcuts are optional in overview and always shown in direct paths.</p>
  </>;
}

// Adventures: each region's trial — hunt, find, grow — and what it unseals.
function Adventures({ world }) {
  const list = world.adventures(), quests = world.questList ? world.questList() : [];
  const [tracked, setTracked] = useState(() => world.trackInfo(true).selected);
  const [guide,setGuide]=useState(()=>world.guideOn?.()!==false);
  const choose=id=>{if(world.setTrack(id))setTracked(world.trackInfo(true).selected);};
  const bar = (n, of) => <span className="adv-bar"><i style={{ width: Math.min(100, n / of * 100) + '%' }} /></span>;
  return (
    <div className="wp-list adv-list">
      <div className="adv"><div className="adv-head"><b>Quest tracking</b><span>{tracked==='none'?'None':tracked==='story'?'Story':'Custom objective'}</span></div>
        <div className="npc-btns"><button className="wp-row" aria-pressed={tracked==='story'} onClick={()=>choose('story')}>{tracked==='story'?'◆ Story tracked':'Track story'}</button><button className="wp-row" aria-pressed={tracked==='none'} onClick={()=>choose('none')}>Stop tracking</button></div>
        <label className="save-guide"><input type="checkbox" checked={guide} onChange={e=>{world.guideOn?.(e.target.checked);setGuide(e.target.checked);}}/> Show quest arrows in the world</label>
      </div>
      {!list.length&&<p className="wp-help">No regional adventures discovered yet.</p>}
      {list.map(a => (
        <div key={a.region} className={'adv' + (a.done ? ' done' : '')}>
          <div className="adv-head"><b>{a.name}</b><span>{a.regionName}{a.done ? ' · ✓ complete' : ''}</span></div>
          {!a.done && (
            <ul>
              <li className={a.killed >= a.kills ? 'ok' : ''}>⚔ Slay foes of the {a.regionName} {bar(a.killed, a.kills)} {a.killed}/{a.kills}</li>
              <li className={a.found >= a.relics ? 'ok' : ''}>✦ Find {a.relic}s {bar(a.found, a.relics)} {a.found}/{a.relics}</li>
              <li className={a.playerLevel >= a.level ? 'ok' : ''}>▲ Reach level {a.level} {bar(a.playerLevel, a.level)} Lv {a.playerLevel}</li>
            </ul>
          )}
          {!a.done&&<button className="adv-track" aria-pressed={tracked==='trial:'+a.region} onClick={()=>choose(tracked==='trial:'+a.region?'none':'trial:'+a.region)}>{tracked==='trial:'+a.region?'Stop tracking':'Track adventure'}</button>}
          <div className="adv-reward">{a.done ? `${a.unlocks} is open` : `Unseals ${a.unlocks} · reward ${a.gold} gold + XP`}</div>
        </div>
      ))}
      <p className="wp-help">Relics glow gold — look on high ledges and hidden corners. Monsters respawn, so you can always hunt for more.</p>
      {quests.length > 0 && <div className="adv-side"><b>Side quests</b>
        {quests.map(q => { const on = tracked === q.id; return (
          <div key={q.id} className={'adv-q' + (q.state === 'done' ? ' done' : q.state === 'ready' ? ' ready' : '') + (on ? ' tracked' : '')}>
            <span>{q.name}</span><span>{q.state === 'done' ? '✓ done' : q.state === 'ready' ? `Return to ${q.who}` : q.progress}</span>
            {q.state !== 'done' && world.setTrack && <button className="adv-track" aria-pressed={on} onClick={() => choose(on?'none':q.id)}>{on ? 'Stop tracking' : 'Track'}</button>}
          </div>); })}
      </div>}
    </div>
  );
}

// Talking to someone out in the world: what they say, what they want, and what they'll give.
function NpcTalk({ world, qid, refresh, onClose }) {
  const q = world.questInfo(qid);
  return (
    <div className="npc-talk">
      <p className="npc-line">“{q.text}”</p>
      {q.state !== 'done' && <div className="npc-quest"><b>{q.name}</b><span>{q.state === 'offer' ? (q.kind === 'hunt' ? `Slay ${q.count} ${q.type.replace('_', ' ')}s` : q.kind === 'find' ? `Find the ${q.item} ${q.where}` : '') : q.progress}</span></div>}
      {q.state !== 'done' && <div className="npc-reward">Reward: {q.rewards}</div>}
      <div className="npc-btns">
        {q.state === 'offer' && <button className="wp-row on" onClick={() => { world.questAccept(qid); refresh(); }}>Accept</button>}
        {q.state === 'ready' && <button className="wp-row on" onClick={() => { world.questTurnIn(qid); refresh(); }}>Turn in</button>}
        <button className="wp-row" onClick={onClose}>{q.state === 'offer' ? 'Not now' : 'Farewell'}</button>
      </div>
    </div>
  );
}

// In-world panels opened with Up: Mira's potions, Gorran's forge, and waystone fast travel. The game pauses while open.
const SLOT_HEAD = { weapon: 'Weapons', head: 'Head', chest: 'Chest', cloak: 'Cloak', hands: 'Hands', feet: 'Feet' };
// Elder Maren / the story so far: what happened, which chapter you are on, and where to go.
function Story({ world, first, onBegin }) {
  const s = world.storyInfo(), t = world.trackInfo ? world.trackInfo(true) : null;
  const [selected,setSelected]=useState(()=>t?.selected);
  return (
    <div className="story">
      {(first || !s.seen) && <div className="story-pro">{s.prologue.map((l, i) => <p key={i}>{l}</p>)}</div>}
      {!first && s.seen && <details className="story-pro-fold"><summary>The story so far</summary>{s.prologue.map((l, i) => <p key={i}>{l}</p>)}</details>}
      {t && t.main && !t.main.done && <div className="story-now"><b>Now — Chapter {t.main.n}: {t.main.title}</b><span>{t.main.goal}{t.main.where ? ` · ${t.main.where}` : ''}</span>{t.main.todo && <span>Left: {t.main.todo}</span>}{t.main.step && <i>{t.main.step}</i>}</div>}
      {!first&&<button className="wp-row" aria-pressed={selected==='story'} onClick={()=>{const id=selected==='story'?'none':'story';if(world.setTrack(id))setSelected(id);}}>{selected==='story'?'Stop tracking story':'Track story'}</button>}
      <p className="story-epi">{s.completed}/{s.total} chapters completed</p>
      <ol className="story-ch">
        {s.chapters.map(c => (
          <li key={c.n} className={c.done ? 'done' : c.n === s.current ? 'now' : 'later'}>
            <b>{c.done ? '✓' : c.n === s.current ? '▶' : '·'} Chapter {c.n} — {c.n <= s.current ? c.title : '???'}</b>
            {c.done ? <span>{c.lore}</span> : c.n === s.current ? <span>{c.goal}</span> : null}
          </li>
        ))}
      </ol>
      {s.complete && <p className="story-epi">{s.epilogue}</p>}
      {first && <button className="story-go" onClick={onBegin}>Begin the hunt</button>}
    </div>
  );
}

function PartyJournal({world,room}){
 const maps=world.mapInfo().maps;
 if(!room)return <p className="wp-help">Waiting for party membership…</p>;
 return <div className="wp-list">{room.members.map(m=><section className="adv" key={m.id}><div className="adv-head"><b>{m.name}{m.self?' (you)':''}</b><span>{m.host?'Host':m.online?'Member':'Away'}</span></div><p className="wp-help">{maps.find(x=>x.id===m.map)?.name||(m.online?'Location unavailable':'Offline')}</p>{m.objective?<><p className="wp-help">{m.objective.main.done?'Campaign complete':`Chapter ${m.objective.main.n} — ${m.objective.main.title}`}</p><p>{m.objective.main.goal}</p>{m.objective.main.todo&&<p>{m.objective.main.todo}</p>}{m.objective.quests.map(q=><div className="adv-q" key={q.id}><span>{q.name}</span><span>{q.state==='ready'?'Ready to turn in':q.progress}</span></div>)}</>:<p className="wp-help">Quest information unavailable.</p>}</section>)}</div>;
}
function TownStash({world}){
 const [tab,setTab]=useState('deposit'),[query,setQuery]=useState(''),[slot,setSlot]=useState('all'),[selected,setSelected]=useState(null),[message,setMessage]=useState(''),[,refresh]=useState(0);
 const info=world.stashInfo(),rows=tab==='deposit'?info.bag:info.stored,full=tab==='deposit'?info.used>=info.cap:info.bagUsed>=info.bagCap;
 const list=rows.filter(i=>(slot==='all'||i.slot===slot)&&i.card.name.toLowerCase().includes(query.trim().toLowerCase()));
 const worn=info.equipped||[],item=[...rows,...worn].find(i=>i.uid===selected);
 const chooseTab=t=>{setTab(t);setSelected(null);setMessage('');};
 return <div className="stash-panel">
  <div className="stash-counts"><span>Backpack <b>{info.bagUsed}/{info.bagCap}</b></span><span>Chest <b>{info.used}/{info.cap}</b></span></div>
  <p className="wp-help">Personal storage in Haven. Your items keep their stats, upgrades and sockets. Equipped items stay on your character. {info.level<50?'Unlock 100 storage slots at level 50.':'100-slot storage unlocked.'}</p>
  {info.used>info.cap&&<p className="wp-help">Existing items are safe. Withdraw until you are below capacity before depositing again.</p>}
  <div className="wm-tabs"><button className={tab==='deposit'?'on':''} onClick={()=>chooseTab('deposit')}>Deposit</button><button className={tab==='withdraw'?'on':''} onClick={()=>chooseTab('withdraw')}>Withdraw</button></div>
  <div className="stash-filters"><input aria-label="Search storage items" placeholder="Search gear…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Equipment type" value={slot} onChange={e=>setSlot(e.target.value)}>{[['all','All gear'],['weapon','Weapons'],['head','Head'],['chest','Chest'],['hands','Hands'],['feet','Feet'],['cloak','Cloaks']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  {message&&<p role="status" className="ct-msg">{message}</p>}
  {full&&<p className="wp-help">{tab==='deposit'?'Chest full. Withdraw an item to make room.':'Backpack full. Deposit or salvage an item first.'}</p>}
  {item&&<div className="stash-selected">{item.base&&<img className="stash-selected-art" src={itemArt(item,96)} alt=""/>}<button className="chip" onClick={()=>setSelected(null)}>Close details</button><b style={{color:item.card.col}}>{item.card.name}</b><span>{item.card.sub}</span>{item.card.lines.map((l,i)=><span key={i} style={{color:l.c}}>{l.t}</span>)}<button className="stash-action" disabled={!info.available||full||item.equipped||(tab==='deposit'&&item.reserved)} onClick={()=>{const error=world.moveStash(item.uid,tab);setMessage(error||(tab==='deposit'?'Stored safely.':'Returned to backpack.'));if(!error)setSelected(null);refresh(v=>v+1);}}>{item.equipped?'Equipped — cannot transfer':tab==='deposit'&&item.reserved?'Saved set — cannot deposit':tab==='deposit'?'Deposit item':'Withdraw item'}</button></div>}
  <EquipmentSetCards items={[...worn,...info.bag]} loadouts={info.loadouts} selected={selected} onPick={id=>{setTab('deposit');setSelected(id);}}/>
  {worn.length>0&&<section className="visual-worn-section"><h4>Currently equipped · inspection only</h4><div className="stash-items">{worn.map(i=><EquipmentTile key={i.uid} item={i} selected={selected===i.uid} onClick={()=>{setSelected(previous=>previous===i.uid?null:i.uid);setMessage('');}}/>)}</div></section>}
  <h4 className="visual-gear-section-title">{tab==='deposit'?'Backpack equipment':'Stored equipment'}</h4><div className="stash-items">{list.map(i=><EquipmentTile key={i.uid} item={i} selected={selected===i.uid} onClick={()=>{setSelected(previous=>previous===i.uid?null:i.uid);setMessage('');}}/>)}{!list.length&&<p className="wp-help">{rows.length?'No matching items.':'No equipment here yet.'}</p>}</div>
 </div>;
}
export default function WorldPanel({ world, panel, onClose, onClass, room }) {
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  if (!world) return null;
  let title, body;
  useEffect(() => {                                                   // M or Esc closes the map
    if (panel.kind !== 'map' && panel.kind !== 'adventures') return;
    const opened = performance.now();                                // ignore the very key press that opened it
    const k = e => { if (e.timeStamp - opened < 120 && e.code === 'KeyM') return; if (e.code === 'KeyM' || e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [panel.kind]);
  if (panel.kind === 'story' || panel.kind === 'elder') {
    title = panel.first ? 'Soul Harvest' : panel.name || 'The Story';
    const begin = () => { const cls = world.storySeen(); onClose(); if (cls && onClass) onClass(); };
    body = <Story world={world} first={!!panel.first} onBegin={begin} />;
    if (panel.first) panel.onClose = begin;
  }
  else if (panel.kind === 'npc') { title = panel.name; body = <NpcTalk world={world} qid={panel.quest} refresh={refresh} onClose={onClose} />; }
  else if (panel.kind === 'map' || panel.kind === 'adventures') {
    const tab = panel.tab || (panel.kind === 'adventures' ? 'adv' : 'map');
    title = panel.kind === 'adventures' ? panel.name || 'Adventures' : 'World Map';
    body = (
      <>
        <div className="wm-tabs">
          <button className={tab === 'map' ? 'on' : ''} onClick={() => { panel.tab = 'map'; refresh(); }}>🗺 Map</button>
          <button className={tab === 'adv' ? 'on' : ''} onClick={() => { panel.tab = 'adv'; refresh(); }}>✦ Adventures</button>
          {room&&<button className={tab === 'party'?'on':''} onClick={()=>{panel.tab='party';refresh();}}>Party</button>}
          {world.storyInfo && <button className={tab === 'story' ? 'on' : ''} onClick={() => { panel.tab = 'story'; refresh(); }}>📜 Story</button>}
        </div>
        {tab === 'map' ? <WorldMap world={world} room={room} /> : tab === 'party' ? <PartyJournal world={world} room={room}/> : tab === 'story' ? <Story world={world} /> : <Adventures world={world} />}
      </>
    );
  }
  else if(panel.kind==='stash'){title='Personal storage chest';body=<TownStash world={world}/>;}
  else if(panel.kind==='practice'){
    title='Soul Training Lab';const p=world.practiceInfo();body=<div className="wp-list"><p className="wp-help">Practice with your equipped weapon, armor, soul skills and defense. Nothing earned or consumed here carries into the adventure.</p><div className="wp-sec">Choose targets</div>{[['single','Single target — learn weapon reach and combos'],['cluster','Group — practice area attacks'],['air','Flying target — aim upwards'],['live','Live enemies — dodge and counterattack'],['boss','Boss — practice attack patterns']].map(([id,label])=><button key={id} className={'wp-row '+(p?.target===id?'on':'')} onClick={()=>{world.labTargets(id);onClose();}}>{label}</button>)}<button className="wp-row" onClick={()=>{world.labToggleProtection();refresh();}}>Automatic HP / MP refill: {p?.refill?'ON':'OFF'}</button><p className="wp-help">Move and jump to position yourself. Attack repeatedly for combos; hold Attack for unlocked weapon arts. Use Defense to avoid or block damage. Soul skills consume MP and have cooldowns; use potions when needed. Check the control labels for your bindings.</p><button className="story-go" onClick={()=>{if(world.exitPractice())onClose();}}>Return to original Waystone</button></div>;
  }
  else if (panel.kind === 'travel') {
    title = 'Waystones';
    const list = world.travelInfo();
    body = (
      <div className="wp-list">
        <div className="wp-sec">Soul Training Lab</div><p className="wp-help">A safe practice arena using your current equipment and skills. Test combos, ranged attacks, defense and boss patterns. No experience, loot or resource loss; return here when finished.</p><button className="wp-row on" onClick={()=>{if(world.enterPractice())onClose();}}>Enter Soul Training Lab</button>
        <div className="wp-sec">Fast travel</div>
        {list.map(w => (
          <button key={w.id} className={'wp-row' + (w.here ? ' here' : '')} disabled={!w.unlocked || w.here}
            onClick={() => { if (world.travelTo(w.id)) onClose(); }}>
            <span className="wp-name">{w.unlocked ? (w.mapName&&w.mapName!==w.name?w.mapName+' · '+w.name:w.name) : '???'}</span>
            <span className="wp-meta">{w.here ? 'You are here' : w.unlocked ? w.region : 'Not yet found'}</span>
          </button>
        ))}
        <p className="wp-help">Touch a waystone to make it your checkpoint. You return to it when you fall.</p>
      </div>
    );
  } else {
    const shop = world.shopInfo(panel.kind);
    title = panel.name || (panel.kind === 'potions' ? 'Potions' : panel.kind === 'merchant' ? 'Rare Goods' : 'Blacksmith');
    body = (
      <>
        <div className="wp-gold"><span className="coin" /> {shop.gold} gold</div>
        <div className="wp-list">
          {shop.items.map((it, i) => {
            const full = panel.kind === 'potions' && it.have >= it.max;
            const head = it.slot && (i === 0 || shop.items[i - 1].slot !== it.slot) ? <div key={'h' + it.slot} className="wp-sec">{SLOT_HEAD[it.slot] || it.slot}</div> : null;
            const can = !it.owned && !full && shop.gold >= it.price;
            return (<React.Fragment key={it.id}>{head}
              <button className="wp-row" disabled={!can} onClick={() => { if (world.buy(panel.kind, it.id)) refresh(); }}>
                <span className="wp-name">{it.name}</span>
                <span className="wp-meta">
                  {it.owned ? 'Owned — equip it in the Armory' : full ? `Bag full (${it.have}/${it.max})` : `${it.price} g` + (panel.kind === 'potions' ? ` · have ${it.have}/${it.max}` : '')}
                </span>
              </button></React.Fragment>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <div className="picker-back" onPointerDown={e => { if (e.target === e.currentTarget) (panel.onClose || onClose)(); }}>
      <div className={'picker world-panel' + (panel.kind === 'map' || panel.kind === 'adventures' ? ' wm-panel' : '')} role="dialog" aria-label={title}>
        <div className="picker-head"><span>{title}</span><button className="picker-x" onClick={panel.onClose || onClose} aria-label="Close">✕</button></div>
        {body}
      </div>
    </div>
  );
}
