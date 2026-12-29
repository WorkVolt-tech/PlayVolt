import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {db} from './db';
import type {ZbOverview} from './zoneBowlView';
import {SECTIONS,activityText,badge,pageOf,validActivity,zoneBowlActivity,type Activity} from './activityView';
type Lang='en'|'fr';
/** What is going on in the career; refreshed on page changes, on return to the tab, after presses in a panel, and every minute. */
export function useActivity(enabled:boolean,page:string){
 const [items,setItems]=useState<Activity[]>([]),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),alive=useRef(true),turn=useRef(0);
 const load=useCallback(async()=>{
  if(document.hidden)return;const mine=++turn.current;
  try{
   const {data,error}=await db.rpc('endzone_activity');let next=error?null:validActivity(data);
   if(error&&['PGRST202','42883'].includes(error.code)){const z=await db.rpc('endzone_zb_overview');if(!z.error)next=zoneBowlActivity(z.data as ZbOverview);}
   if(alive.current&&mine===turn.current&&next)setItems(next);
  }catch{/* the badges keep their last state */}
 },[]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clearTimeout(timer.current);};},[]);
 useEffect(()=>{if(enabled)void load();},[enabled,page,load]);
 useEffect(()=>{if(!enabled)return;const again=()=>void load(),every=setInterval(again,60_000);document.addEventListener('visibilitychange',again);return()=>{clearInterval(every);document.removeEventListener('visibilitychange',again);};},[enabled,load]);
 const soon=useCallback(()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>void load(),1500);},[load]);
 return {items,soon};
}
export const ActivityContext=createContext<{items:Activity[];soon:()=>void}>({items:[],soon:()=>{}});
export function Badge({items,lang}:{items:readonly Activity[];lang:Lang}){
 const b=badge(items),fr=lang==='fr';if(!b)return null;
 return <span className={'activity-badge '+b.state}><span aria-hidden="true">{b.state==='action'?(b.count>99?'99+':b.count):''}</span><span className="visually-hidden">{b.state==='action'?(fr?`(${b.count} à faire)`:`(${b.count} waiting for you)`):(fr?'(en cours)':'(in progress)')}</span></span>;
}
/** A panel with its own flag on top when something in it is running or waiting. */
export function WithActivity({section,lang,children}:{section:string;lang:Lang;children:React.ReactNode}){
 const {items,soon}=useContext(ActivityContext),mine=items.filter(a=>a.section===section);
 return <div className={'activity-panel'+(mine.length?' '+(badge(mine)?.state??''):'')} onClick={soon}>
  {section!=='inbox'&&mine.map((a,i)=><p key={i} className={'activity-flag '+a.state}>{activityText(a,lang)}</p>)}{children}</div>;
}
/** The first thing on the overview: everything that is running or waiting, one press away. */
export function GoingOn({role,lang,onGo}:{role:'coach'|'athlete';lang:Lang;onGo:(page:string)=>void}){
 const items=useContext(ActivityContext).items.filter(a=>a.section!=='inbox'),i=lang==='fr'?1:0;
 if(!items.length)return null;
 return <section className="career-panel going-on" aria-label={i?'En cours':'Going on now'}><h3>{i?'En cours':'Going on now'}</h3>
  <ul>{items.map((a,k)=><li key={k}><button type="button" className={a.state} onClick={()=>onGo(pageOf(a,role)!)}><span className={'activity-badge '+a.state} aria-hidden="true">{a.state==='action'?'!':''}</span><span><strong>{SECTIONS[a.section][i]}</strong> {activityText(a,lang)}</span></button></li>)}</ul></section>;
}
