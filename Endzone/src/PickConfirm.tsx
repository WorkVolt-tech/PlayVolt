import React,{useEffect,useRef} from 'react';
/** Step 140: a permanent pick, or points on something without effect yet, is read back once before it is made. */
export type PickChoice={title:string;text:string;final:boolean;run:()=>void};
export function PickConfirm({lang,pick,busy,onClose}:{lang:'en'|'fr';pick:PickChoice;busy:boolean;onClose:()=>void}){
 const fr=lang==='fr',box=useRef<HTMLDivElement>(null);
 useEffect(()=>{box.current?.scrollIntoView?.({block:'nearest'});box.current?.focus();},[pick.title]);
 return <div ref={box} tabIndex={-1} className="pick-confirm" role="alertdialog" aria-label={pick.title}><strong>{pick.title}</strong><p>{pick.text}</p>
  {pick.final&&<p>{fr?'Ce choix est définitif : vous ne pourrez pas en changer.':'This choice is final: you cannot change it later.'}</p>}
  <div><button disabled={busy} onClick={()=>{onClose();pick.run();}}>{pick.final?(fr?'Choisir pour de bon':'Choose for good'):(fr?'Dépenser quand même':'Spend anyway')}</button><button className="secondary" disabled={busy} onClick={onClose}>{fr?'Annuler':'Cancel'}</button></div></div>;
}
