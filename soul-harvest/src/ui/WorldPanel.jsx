import React, { useEffect,useLayoutEffect, useMemo, useRef, useState } from 'react';
import {EquipmentTile} from './EquipmentPicker.jsx';
import {itemArt} from './itemArt.js';

import { cleanOverviewLayout, regionalMap, visibleMapEdges, separateMapRoutes, isShortcutEdge, directAreaLayout, doorSide, SIDE_ARROW, mapEdges, isCampaignArea, routeMapEdges, areaPaths } from '../game/world/mapLayout.js';

const CW=180, CH=108, NW=142, NH=66, PAD=100;
function mapNameLines(name){
  if(name.length<=22)return [name];
  let split=name.lastIndexOf(' ',22);if(split<1)split=22;
  const rest=name.slice(split).trim();
  return [name.slice(0,split),rest.length>23?rest.slice(0,22)+'…':rest];
}

// All campaign locations remain visible; discovery does not grant access.
const REGION_COLORS=['#d6b875','#9cba89','#ba8b94','#79ad91','#ada0c4','#8fb3a2','#d1a777','#91b9d2','#b7a7df','#947dbe','#d9ac7a','#ca9b9c','#83b8bf','#c5b07b'];
function WorldMap({world,room}){
 const info=world.mapInfo(),here=info.maps.find(m=>m.here),story=info.story,box=useRef(null),drag=useRef(null),dragged=useRef(false);
 const [all,setAll]=useState(false),[direct,setDirect]=useState(false),[shortcuts,setShortcuts]=useState(false),[zoom,setZoom]=useState(1),[autoFit,setAutoFit]=useState(true);
 const [region,setRegion]=useState(here?.region||info.maps[0]?.region),[selectedMap,setSelectedMap]=useState(here?.id),[details,setDetails]=useState(false),[more,setMore]=useState(false);
 const zoomAnchor=useRef(null),focusRequest=useRef(null);
 const topology=info.maps.map(m=>m.id+':'+m.region+':'+m.width+':'+m.links.map(l=>[l.id,l.to,l.x,l.y,l.dir,!!l.shortcut].join(',')).join(';')).join('|');
 const regions=[...new Set(info.maps.map(m=>m.region))],regionColor=name=>REGION_COLORS[Math.max(0,regions.indexOf(name))%REGION_COLORS.length];
 const selected=info.maps.find(m=>m.id===selectedMap)||here,exits=areaPaths(info.maps,selected?.id),adjacent=new Set(exits.map(l=>l.to));
 const teammates=(room?.members||[]).filter(m=>!m.self&&m.map);
 const globalLayout=useMemo(()=>all?cleanOverviewLayout(info.maps):null,[topology,all]);
 const regional=useMemo(()=>regionalMap(info.maps,region,shortcuts),[topology,region,shortcuts]);
 const layout=useMemo(()=>direct&&selected?directAreaLayout(info.maps,selected.id):all?globalLayout:regional.layout,[direct,selected?.id,all,globalLayout,regional]);
 const visible=info.maps.filter(m=>direct?(m.id===selected?.id||adjacent.has(m.id)):all||regional.ids.has(m.id));
 const byId=Object.fromEntries(visible.map(m=>[m.id,m])),pos=id=>({x:PAD+layout[id][0]*CW,y:PAD+layout[id][1]*CH});
 const allEdges=mapEdges(info.maps),edges=direct||all?visibleMapEdges(allEdges,{direct,selected:selected?.id,shortcuts,visibleIds:new Set(visible.map(m=>m.id))}):regional.edges;
 // Lock state is live, while region layout is topology-only.
 const liveEdges=edges.map(e=>allEdges.find(l=>l.key===e.key)||e);
 const routeKey=edges.map(e=>e.key).join('|');
 const routes=useMemo(()=>routeMapEdges(layout,edges),[layout,topology,routeKey]);
 const displayRoutes=useMemo(()=>separateMapRoutes(routes,edges,{cw:CW,ch:CH,pad:PAD,nw:NW,nh:NH}).points,[routes,routeKey]);
 const routePoints=edges.flatMap(e=>routes[e.key]||[]);
 const xs=[...visible.map(m=>layout[m.id][0]),...routePoints.map(p=>p[0])],ys=[...visible.map(m=>layout[m.id][1]),...routePoints.map(p=>p[1])];
 const minX=Math.min(...xs,0),minY=Math.min(...ys,0),maxX=Math.max(...xs,0),maxY=Math.max(...ys,0);
 const left=PAD+minX*CW-46,top=PAD+minY*CH-46,W=(maxX-minX)*CW+NW+92,H=(maxY-minY)*CH+NH+92;
 const center=(id,scale=zoom)=>{const el=box.current;if(!el||!layout[id])return;const p=pos(id);el.scrollLeft=(p.x+NW/2-left)*scale-el.clientWidth/2;el.scrollTop=(p.y+NH/2-top)*scale-el.clientHeight/2;};
 function selectArea(id,navigate){const m=info.maps.find(m=>m.id===id);if(!m)return;setSelectedMap(id);setDetails(true);if(!all&&!direct&&navigate&&m.region!==region){setRegion(m.region);setAutoFit(true);}else if(navigate){focusRequest.current=id;}}
 function goRegion(name){setRegion(name);setAll(false);setDirect(false);setDetails(false);setAutoFit(true);setSelectedMap((here?.region===name?here:info.maps.find(m=>m.region===name))?.id);}
 function fitMap(){setAll(true);setDirect(false);setAutoFit(true);setDetails(false);}
 function zoomTo(value){const el=box.current;if(!el)return;const next=Math.max(.025,Math.min(2.5,value));if(next===zoom)return;setAutoFit(false);zoomAnchor.current={x:(el.scrollLeft+el.clientWidth/2)/zoom,y:(el.scrollTop+el.clientHeight/2)/zoom};setZoom(next);}
 // Before paint: a filter that changes the map's size must not show one frame at the old zoom.
 useLayoutEffect(()=>{const el=box.current;if(!el||!autoFit)return;const fit=()=>{const scale=Math.max(.025,Math.min(1.25,(el.clientWidth-6)/W,(el.clientHeight-6)/H));setZoom(scale);el.scrollLeft=0;el.scrollTop=0;};fit();const observer=new ResizeObserver(fit);observer.observe(el);return()=>observer.disconnect();},[autoFit,W,H]);
 useEffect(()=>{const el=box.current,a=zoomAnchor.current;if(el&&a){el.scrollLeft=a.x*zoom-el.clientWidth/2;el.scrollTop=a.y*zoom-el.clientHeight/2;zoomAnchor.current=null;}if(focusRequest.current){center(focusRequest.current);focusRequest.current=null;}},[zoom,selectedMap,region,direct,all]);
 useEffect(()=>{const el=box.current;if(!el)return;const wheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoomTo(zoom*Math.exp(-e.deltaY*.006));}};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[zoom]);
 const connected=e=>e.from===selected?.id||e.to===selected?.id;
 const edgeLocked=e=>{const outgoing=e.doors.filter(d=>d.from===selected?.id);return outgoing.length?outgoing.every(d=>d.sealed):e.sealed;};
 const chapters=info.maps.filter(m=>m.chapter).sort((a,b)=>a.chapter-b.chapter),{stats}=info;
 const title=direct?'Direct paths':all?'Entire world':region;
 const storyTitle=story.selected==='none'?'No quest tracked':story.selected==='story'?(story.done?'Campaign complete':'Chapter '+story.current+' — '+story.next?.title):story.objectiveName;
 return <div className="wm-atlas">
  <div className="wm-atlas-top"><div><strong>{title}</strong><span>{visible.length} areas · {stats.visited}/{stats.total} discovered</span></div><button type="button" className="wm-detail-toggle" aria-expanded={details} onClick={()=>setDetails(v=>!v)}>{details?'Hide details':'Area details'}</button></div>
  <div className="wm-atlas-toolbar">
   <select aria-label="Map region" value={all?'__world':region||''} onChange={e=>e.target.value==='__world'?fitMap():goRegion(e.target.value)}><option value="__world">Entire world</option>{regions.map(r=><option key={r} value={r}>{r}</option>)}</select>
   <button type="button" onClick={()=>{if(here){goRegion(here.region);setSelectedMap(here.id);}}} disabled={!here}>My location</button>
   <button type="button" onClick={()=>selectArea(story.targetMap,true)} disabled={!story.targetMap}>Tracked objective</button>
   <button type="button" aria-pressed={direct} onClick={()=>{setDirect(v=>!v);setAutoFit(true);}}>{direct?'Show overview':'Direct paths only'}</button>
   <button type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)}>Options {more?'▴':'▾'}</button>
  </div>
  {more&&<div className="wm-atlas-options wm-map-controls"><button type="button" aria-pressed={all} onClick={()=>all?goRegion(region):fitMap()}>{all?'Show campaign':'Show all areas'}</button>{!direct&&<button type="button" aria-pressed={shortcuts} onClick={()=>setShortcuts(v=>!v)}>{shortcuts?'Hide shortcuts':'Show shortcuts'}</button>}<select aria-label="Jump to chapter" value="" onChange={e=>selectArea(e.target.value,true)}><option value="">Jump to chapter</option>{chapters.map(m=><option key={m.id} value={m.id}>Chapter {m.chapter} — {m.name}</option>)}<option value="ascension_tower">Tower of Ascension</option></select>{teammates.map(t=><button key={t.id} onClick={()=>selectArea(t.map,true)}>{t.name}</button>)}</div>}
  <div className="wm-atlas-workspace">
   <div className="wm-map-stage">
    <div className="wm-scroll" ref={box} onPointerDown={e=>{dragged.current=false;if(e.pointerType==='mouse'&&e.button===0)drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:e.currentTarget.scrollLeft,top:e.currentTarget.scrollTop};}} onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId||!(e.buttons&1))return;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>5||dragged.current){dragged.current=true;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.scrollLeft=d.left+d.x-e.clientX;e.currentTarget.scrollTop=d.top+d.y-e.clientY;}}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
     <svg width={W*zoom} height={H*zoom} viewBox={`${left} ${top} ${W} ${H}`} className="wm-svg" aria-label="Campaign world map">
      {liveEdges.slice().sort((a,b)=>Number(connected(a))-Number(connected(b))).map(e=>{
       const points=displayRoutes[e.key].map(p=>p.join(',')).join(' '),shortcut=isShortcutEdge(e),active=connected(e)&&details;
       return <g key={e.key} data-path={e.key} data-shortcut={shortcut?'true':'false'}><title>{e.doors.map(d=>(byId[d.from]?.name||d.from)+' → '+(d.label||byId[d.to]?.name||d.to)+(d.sealed?' (sealed)':'')).join('\n')}</title><polyline points={points} className={active?'wm-link-halo':'wm-link-underpass'}/><polyline points={points} className={'wm-link'+(byId[e.from].visited&&byId[e.to].visited?'':' faint')+(shortcut?' shortcut':'')+(active?' active':'')+(edgeLocked(e)?' sealed':'')}/></g>;
      })}
        {visible.map(m=>{
          const p=pos(m.id),campaign=isCampaignArea(m.id),objective=m.id===story.targetMap,known=all||m.visited||campaign||objective||adjacent.has(m.id)||m.id===selected?.id||teammates.some(t=>t.map===m.id);
          const name=known?m.name:'???',lines=mapNameLines(name);
          const label=m.chapter?'Chapter '+m.chapter+(m.boss?.done?' · Complete':''):m.id==='ascension_tower'?'Endgame':known?m.region:'Undiscovered';
          return <g key={m.id} data-area={m.id} role="button" tabIndex={0} aria-label={'Show paths for '+name} onClick={()=>{if(!dragged.current)selectArea(m.id,false);}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectArea(m.id,false);}}} transform={`translate(${p.x},${p.y})`} className={'wm-node'+(!m.visited?' unknown':'')+(campaign?' campaign':'')+(objective?' objective':'')+(m.here?' here':'')+(selected?.id===m.id?' picked':'')+(!all&&!direct&&m.region!==region?' boundary':'')}>
            <title>{name+' — '+label+(objective?' · Current objective':'')+(m.here?' · You are here':'')}</title>
            <rect width={NW} height={NH} rx="7"/><rect className="wm-node-stripe" x="4" y="9" width="3" height={NH-18} rx="1.5" style={{fill:regionColor(m.region)}}/>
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
    <div className="wm-zoom-controls" aria-label="Map zoom"><button type="button" aria-label="Zoom out" onClick={()=>zoomTo(zoom/1.3)} disabled={zoom<=.025}>−</button><button type="button" aria-label="Reset map zoom" onClick={()=>zoomTo(1)}>{Math.round(zoom*100)}%</button><button type="button" aria-label="Zoom in" onClick={()=>zoomTo(zoom*1.3)} disabled={zoom>=2.5}>+</button><button type="button" onClick={()=>setAutoFit(true)}>Fit view</button><button type="button" onClick={fitMap}>Fit entire map</button></div>
   </div>
   {details&&selected&&<aside className="wm-inspector" aria-label="Area paths"><div className="wm-exits-head"><b>{selected.name}</b><button type="button" aria-label="Close area details" onClick={()=>setDetails(false)}>✕</button></div><p className="wp-help">{selected.here?'You are here':selected.region} · {selected.visited?'Visited':'Unexplored'}</p><div className="wm-exits">{exits.length?exits.map(l=><div key={l.id} className="wm-exit" data-door={l.id} data-destination={l.to}><button type="button" onClick={()=>selectArea(l.to,true)}>{l.sealed?'🔒 ':''}{doorSide(selected,l)?SIDE_ARROW[doorSide(selected,l)]+' ':''}{l.label}{l.internal?' (within this area)':''}</button>{doorSide(selected,l)&&<span className="wm-door-side">{({left:'Left side',right:'Right side',up:'Climb up',down:'Climb down'})[doorSide(selected,l)]}</span>}{l.sealed&&<span>{l.reason||'Sealed'}</span>}</div>):<p className="wp-help">No connected doors.</p>}</div>{selected.boss&&<p className="wp-help">Boss: {selected.boss.name} · {selected.boss.done?'Defeated':'Alive'}</p>}<p className="wp-help">Chests: {selected.opened}/{selected.chests}</p><button type="button" className="wm-detail-toggle" onClick={()=>{goRegion(selected.region);setSelectedMap(selected.id);setDetails(true);}}>Open this region</button></aside>}
  </div>
  <div className="wm-atlas-footer"><span title={story.step||story.goal||''}>◆ {storyTitle}{story.step?' · '+story.step:''}</span><button type="button" onClick={()=>setMore(v=>!v)} title="Map options">☩ {stats.bosses}/{stats.bossTotal} · ▣ {stats.chests}/{stats.chestTotal}</button></div>
  {more&&<div className="wm-atlas-legend">● You · ◆ Objective · ⛩ Waystone · ☠ Boss · ✓ Defeated · dashed shortcut · red sealed · dim unexplored. Rooms are drawn the way their doors lead: a room above is reached by climbing, a room below by going down. {info.abilities.join(' · ')}</div>}
 </div>;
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
function NpcTalk({ world, qid, refresh, onClose, onQuestSave }) {
  const [sync,setSync]=useState('');
  async function persistQuest(){
    if(!onQuestSave)return;
    setSync('saving');
    try{setSync(await onQuestSave()?'':'error');}catch{setSync('error');}
  }
  function changeQuest(action){if(world[action](qid)){refresh();void persistQuest();}}
  const q = world.questInfo(qid);
  return (
    <div className="npc-talk">
      <p className="npc-line">“{q.text}”</p>
      {q.state !== 'done' && <div className="npc-quest"><b>{q.name}</b><span>{q.state === 'offer' ? (q.kind === 'hunt' ? `Slay ${q.count} ${q.type.replace('_', ' ')}s` : q.kind === 'find' ? `Find the ${q.item} ${q.where}` : '') : q.progress}</span></div>}
      {q.state !== 'done' && <div className="npc-reward">Reward: {q.rewards}</div>}
      <div className="npc-btns">
        {q.state === 'offer' && <button className="wp-row on" disabled={sync==='saving'} onClick={() => changeQuest('questAccept')}>Accept</button>}
        {q.state === 'ready' && <button className="wp-row on" disabled={sync==='saving'} onClick={() => changeQuest('questTurnIn')}>Turn in</button>}
        {sync==='saving'&&<small role="status">Saving party quest…</small>}
        {sync==='error'&&<button className="wp-row" onClick={persistQuest}>Retry quest sync</button>}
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
 const item=rows.find(i=>i.uid===selected);
 const chooseTab=t=>{setTab(t);setSelected(null);setMessage('');};
 return <div className="stash-panel">
  <div className="stash-counts"><span>Backpack <b>{info.bagUsed}/{info.bagCap}</b></span><span>Chest <b>{info.used}/{info.cap}</b></span></div>
  <p className="wp-help">Personal storage in Haven. Your items keep their stats, upgrades and sockets. Items assigned to either equipment set are excluded from deposits. {info.level<50?'Unlock 100 storage slots at level 50.':'100-slot storage unlocked.'}</p>
  {info.used>info.cap&&<p className="wp-help">Existing items are safe. Withdraw until you are below capacity before depositing again.</p>}
  <div className="wm-tabs"><button className={tab==='deposit'?'on':''} onClick={()=>chooseTab('deposit')}>Deposit</button><button className={tab==='withdraw'?'on':''} onClick={()=>chooseTab('withdraw')}>Withdraw</button></div>
  <div className="stash-filters"><input aria-label="Search storage items" placeholder="Search gear…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Equipment type" value={slot} onChange={e=>setSlot(e.target.value)}>{[['all','All gear'],['weapon','Weapons'],['head','Head'],['chest','Chest'],['hands','Hands'],['feet','Feet'],['cloak','Cloaks']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  {message&&<p role="status" className="ct-msg">{message}</p>}
  {full&&<p className="wp-help">{tab==='deposit'?'Chest full. Withdraw an item to make room.':'Backpack full. Deposit or salvage an item first.'}</p>}
  <h4 className="visual-gear-section-title">{tab==='deposit'?'Available backpack equipment':'Stored equipment'} · {list.length}</h4>
  <div className="stash-scroll" aria-label="Storage equipment list"><div className="stash-items">{list.map(i=><EquipmentTile key={i.uid} item={i} selected={selected===i.uid} onClick={()=>{setSelected(previous=>previous===i.uid?null:i.uid);setMessage('');}}/>)}{!list.length&&<p className="wp-help">{rows.length?'No matching items.':tab==='deposit'?'No unassigned backpack equipment available.':'No stored equipment yet.'}</p>}</div></div>
  {item&&<section className="stash-selected" aria-label="Selected storage equipment">
    <div className="stash-detail-header">{item.base&&<img className="stash-selected-art" src={itemArt(item,64)} alt=""/>}<div><b style={{color:item.card.col}}>{item.card.name}</b><span>{item.card.sub}</span></div><button type="button" className="chip" aria-label="Close item details" onClick={()=>setSelected(null)}>✕</button></div>
    <div className="stash-detail-stats">{item.card.lines.map((l,i)=><span key={i} style={{color:l.c}}>{l.t}</span>)}</div>
    <button className="stash-action" disabled={!info.available||full||item.equipped||(tab==='deposit'&&item.reserved)} onClick={()=>{const error=world.moveStash(item.uid,tab);setMessage(error||(tab==='deposit'?'Stored safely.':'Returned to backpack.'));if(!error)setSelected(null);refresh(v=>v+1);}}>{tab==='deposit'?'Deposit item':'Withdraw item'}</button>
  </section>}

 </div>;
}
export default function WorldPanel({ world, panel, onClose, onClass, room, onQuestSave }) {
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
  else if (panel.kind === 'npc') { title = panel.name; body = <NpcTalk world={world} qid={panel.quest} refresh={refresh} onClose={onClose} onQuestSave={onQuestSave} />; }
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
      <div className={'picker world-panel' + (panel.kind === 'map' || panel.kind === 'adventures' ? ' wm-panel'+(panel.kind==='map'&&(!panel.tab||panel.tab==='map')?' wm-atlas-dialog':'') : panel.kind==='stash'?' stash-dialog':'')} role="dialog" aria-label={title}>
        <div className="picker-head"><span>{title}</span><button className="picker-x" onClick={panel.onClose || onClose} aria-label="Close">✕</button></div>
        {body}
      </div>
    </div>
  );
}
