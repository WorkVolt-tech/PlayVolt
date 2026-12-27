import React,{useState} from 'react';
import {isAttack,categoryOf,groupsFor,type PlayCategory} from '../shared/playbook';
import type {Play} from '../shared/matchRoom';
import {attackCopy,defenseCopy} from './practiceCopy';
import {PlayDiagram} from './PlayDiagram';
const names={en:{run:'Rushing',pass:'Passing',option:'Options',trick:'Trick plays',special:'Special teams',defense:'Defense'},fr:{run:'Courses',pass:'Passes',option:'Options',trick:'Jeux truqués',special:'Unités spéciales',defense:'Défense'}};
export function PlaybookPicker<P extends Play>({lang,choices,selected,disabled,onChoose,isDisabled,header}:{lang:'en'|'fr';choices:readonly P[];selected?:Play|null;disabled?:boolean;onChoose:(p:P)=>void;isDisabled?:(p:P)=>boolean;header?:React.ReactNode}){
 const [category,setCategory]=useState<PlayCategory|null>(null);
 const [preview,setPreview]=useState<P|null>(null);
 const groups=groupsFor(choices);
 const active=groups.find(g=>g.category===category)??groups.find(g=>selected&&g.category===categoryOf(selected))??groups[0];
 const label=(p:Play)=>isAttack(p)?attackCopy[lang][p]:defenseCopy[lang][p];
 if(!active)return null;
 const shown=choices.filter(p=>categoryOf(p)===active.category);
 const inspected=shown.find(p=>p===preview)??shown.find(p=>p===selected)??shown[0];
 return <div className="playbook-picker" style={{display:'grid',gap:6,minWidth:0,width:'100%'}}>
  {header}
  {groups.length>1&&<div role="group" aria-label={lang==='en'?'Play categories':'Catégories de jeux'} style={{display:'flex',flexWrap:'wrap',gap:4}}>{groups.map(g=><button type="button" key={g.category} aria-pressed={g.category===active.category} onClick={()=>{setCategory(g.category);setPreview(null);}} style={{fontSize:12,padding:'6px 8px',minHeight:32}}>{names[lang][g.category]}</button>)}</div>}
  {selected&&<small>{lang==='en'?'Selected':'Sélection'} : {label(selected)}</small>}
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,105px),1fr))',gap:5}}>{shown.map(p=><button type="button" key={p} aria-pressed={inspected===p} onClick={()=>setPreview(p)} style={{fontSize:13,minHeight:36,whiteSpace:'normal',padding:'6px 8px'}}>{label(p)}</button>)}</div>
  {inspected&&<div style={{display:'grid',gap:4,minWidth:0}}>
   <PlayDiagram play={inspected} lang={lang}/>
   <button type="button" className="playbook-select" disabled={disabled||isDisabled?.(inspected)} onClick={()=>onChoose(inspected)}>{lang==='en'?'Select':'Choisir'} · {label(inspected)}</button>
  </div>}
 </div>;
}
