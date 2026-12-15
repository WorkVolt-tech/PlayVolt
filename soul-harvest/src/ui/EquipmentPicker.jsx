import React,{useState} from 'react';
import {itemArt} from './itemArt.js';
const types={all:'All gear',weapon:'Weapons',head:'Head',chest:'Chest',hands:'Hands',feet:'Feet',cloak:'Cloaks'};
export function EquipmentTile({item,selected,onClick,extra,disabled=false}){
 const i=item;return <button type="button" className={'visual-gear-tile'+(item.equipped?' worn':'')+(selected?' on':'')} aria-pressed={!!selected} disabled={disabled} data-equipment-uid={item.uid} data-equipped={!!item.equipped} onClick={onClick} title={i.card.name}>
 {i.base&&<img src={itemArt(i,64)} alt=""/>}<span className="visual-gear-text"><b style={{color:i.card.col}}>{i.card.name}</b><span>Lv {i.lv} · {i.slot} · {i.rarity}</span>{i.equipped&&<span className="visual-worn-label">✓ Equipped</span>}{i.sockets?.length>0&&<span>{i.sockets.filter(Boolean).length}/{i.sockets.length} sockets</span>}{i.soul&&<span>Infused soul</span>}{i.reserved&&<span>Saved in equipment set</span>}</span>{extra}</button>;
}
export default function EquipmentPicker({items,uid,onPick}){
 const [query,setQuery]=useState(''),[type,setType]=useState('all'),[source,setSource]=useState('all');
 const it=items.find(i=>i.uid===uid),list=items.filter(i=>(type==='all'||i.slot===type)&&(source==='all'||(source==='equipped')===!!i.equipped)&&[i.card.name,i.base,i.rarity].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase())));
 return <section className="visual-gear-picker" aria-label="Choose equipment"><div className="gear-picker-heading"><b>Equipment · {items.length}</b>{it&&<button className="chip" onClick={()=>onPick('')}>Clear selection</button>}</div>
 <div className="stash-filters"><input type="search" aria-label="Search equipment" placeholder="Search gear…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Equipment type" value={type} onChange={e=>setType(e.target.value)}>{Object.entries(types).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><select aria-label="Equipment location" value={source} onChange={e=>setSource(e.target.value)}><option value="all">All items</option><option value="equipped">Equipped</option><option value="bag">Backpack</option></select></div>
 {it&&<div className="visual-gear-selected"><img src={itemArt(it,96)} alt=""/><div><b style={{color:it.card.col}}>{it.card.name}</b><span>{it.card.sub}</span>{it.card.lines.map((line,i)=><span key={i} style={{color:line.c}}>{line.t}</span>)}</div></div>}
 {list.some(i=>i.equipped)&&<div className="visual-worn-section"><h4>Currently equipped</h4><div className="visual-gear-grid worn-grid">{list.filter(i=>i.equipped).map(i=><EquipmentTile key={i.uid} item={i} selected={i.uid===uid} onClick={()=>onPick(i.uid===uid?'':i.uid)}/>)}</div></div>}
 {list.some(i=>!i.equipped)&&<div><h4 className="visual-gear-section-title">Backpack equipment</h4><div className="visual-gear-grid">{list.filter(i=>!i.equipped).map(i=><EquipmentTile key={i.uid} item={i} selected={i.uid===uid} onClick={()=>onPick(i.uid===uid?'':i.uid)}/>)}</div></div>}
 {!list.length&&<p className="wp-help">No matching equipment.</p>}</section>;
}
