import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {amountProblem,dollarsToCents,partWaysActions,partWaysFor,partWaysLine,partWaysReason,type PartWaysRequest} from './partWaysView';

/** Step 112: coach and athlete agree to end a contract early at a negotiated buyout. */
export function PartWays({lang,contractId,coach,fullCents,onChanged}:{lang:'en'|'fr';contractId:string;coach:boolean;fullCents:number;onChanged:()=>void}){
 const fr=lang==='fr',[list,setList]=useState<PartWaysRequest[]|null>(null),[form,setForm]=useState<'offer'|'counter'|null>(null),[amount,setAmount]=useState(''),[note,setNote]=useState(''),
  [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0),lock=useRef(false);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 useEffect(()=>{let live=true;db.rpc('endzone_part_ways_list').then(({data,error})=>{if(live)setList(error||!Array.isArray(data)?[]:data as PartWaysRequest[]);},()=>{if(live)setList([]);});return()=>{live=false;};},[reload]);
 const {open,last}=partWaysFor(list??[],contractId);
 const full=open?.fullCents??fullCents,cents=dollarsToCents(amount),problem=form?amountProblem(cents,full,form==='counter'?open?.offerCents??null:null,lang):null;
 async function call(fn:string,args:Record<string,unknown>,done:(r:PartWaysRequest)=>void){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  try{const{data,error}=await db.rpc(fn,args);if(error){setMessage(partWaysReason(error.message,lang));setReload(n=>n+1);return;}done(data as PartWaysRequest);setForm(null);setAmount('');setNote('');setReload(n=>n+1);}
  catch{setMessage(partWaysReason('',lang));}finally{lock.current=false;setBusy(false);}
 }
 const respond=(action:string,amt:number|null=null)=>void call('endzone_part_ways_respond',{p_request:open!.requestId,p_action:action,p_amount:amt},r=>{if(r.status==='accepted')onChanged();});
 if(list===null)return null;
 return <div className="part-ways" style={{display:'grid',gap:4,minWidth:0}}>
  {open?<>
   <small>{partWaysLine(open,lang,money)}</small>
   {open.note&&<small>“{open.note}”</small>}
   <small>{(fr?'Expire le ':'Expires ')+new Date(open.expiresAt).toLocaleString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small>
   {form!=='counter'&&<div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{partWaysActions(open).map(a=>a==='accept'
    ?<button key={a} type="button" className="primary" disabled={busy} onClick={()=>respond('accept')}>{(fr?'Accepter · ':'Accept · ')+money(open.status==='countered'?open.counterCents??0:open.offerCents)}</button>
    :<button key={a} type="button" disabled={busy} onClick={()=>a==='counter'?(setForm('counter'),setAmount(String(Math.round(full/100)))):respond(a)}>{a==='counter'?(fr?'Contre-offre':'Counter'):a==='decline'?(fr?'Refuser':'Decline'):(fr?'Retirer':'Withdraw')}</button>)}</div>}
  </>:coach&&form!=='offer'&&<button type="button" disabled={busy} onClick={()=>{setForm('offer');setAmount(String(Math.round(full/2/100)));setMessage('');}}>{fr?'Proposer de se séparer':'Ask to part ways'}</button>}
  {!open&&last&&<small>{partWaysLine(last,lang,money)}</small>}
  {form&&<>
   <label>{form==='offer'?(fr?'Indemnité proposée ($, au plus ':'Buyout offered ($, up to '):(fr?'Montant demandé ($, au plus ':'Amount asked ($, up to ')}{money(full)})<input type="number" inputMode="numeric" min={0} step={1} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   {form==='offer'&&<label>{fr?'Message (facultatif)':'Note (optional)'}<input maxLength={200} value={note} onChange={e=>setNote(e.target.value)}/></label>}
   {problem?<small>{problem}</small>:<small>{form==='offer'?(fr?'S’il accepte, le contrat prend fin et sa place revient à un joueur IA.':'If he accepts, the contract ends and his spot goes back to a computer player.'):(fr?'L’entraîneur pourra accepter ou retirer sa demande.':'The coach can accept or withdraw.')}</small>}
   <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
    <button type="button" className="primary" disabled={busy||problem!==null} onClick={()=>form==='offer'?void call('endzone_part_ways_offer',{p_contract:contractId,p_amount:cents,p_note:note,p_request:crypto.randomUUID()},()=>{}):respond('counter',cents)}>{(form==='offer'?(fr?'Envoyer · ':'Send · '):(fr?'Contre-offre · ':'Counter · '))+(cents===null?'—':money(cents))}</button>
    <button type="button" disabled={busy} onClick={()=>{setForm(null);setMessage('');}}>{fr?'Annuler':'Cancel'}</button>
   </div>
  </>}
  {message&&<small role="status">{message}</small>}
 </div>;
}
