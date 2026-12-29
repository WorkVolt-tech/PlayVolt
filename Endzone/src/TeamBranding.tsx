import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {Crest,GLYPHS} from './art/emblems';
import {defaultBranding,validateBranding,validName,numberColor,EMBLEMS,FIRST_EMBLEMS,type Branding} from '../shared/franchiseBranding';
type Quote={teamCents:number;stadiumCents:number;availableCents:number};
function Jersey({color,trim,style}:{color:string;trim:string;style:Branding['uniform']}){
 return <svg viewBox="0 0 96 96" role="img" aria-label="Jersey preview"><path d="M31 12L8 25 2 46 23 54 26 40V85H70V40L73 54 94 46 88 25 65 12 58 24H38Z" fill={color} stroke={trim} strokeWidth="3"/>{style!=='classic'&&<path d={style==='stripe'?'M36 29V82M60 29V82':'M27 38L68 58M27 46L68 66'} stroke={trim} strokeWidth="5" opacity=".8"/>}<text x="48" y="61" fontWeight="bold" textAnchor="middle" fontSize="28" fill={numberColor(color)}>01</text></svg>;
}
/** Step 134 (owner 2026-12-29): colours and emblem are free; the team and stadium names change for a fee; the rest is fixed. */
export function TeamBranding({lang,name,color,onSaved}:{lang:'en'|'fr';name:string;color:string;onSaved:(name:string,color:string)=>void}){
 const fr=lang==='fr';const [saved,setSaved]=useState(()=>defaultBranding(name,color)),[draft,setDraft]=useState(saved),[rev,setRev]=useState<number|null>(null),[status,setStatus]=useState<'loading'|'ready'|'preview'|'error'>('loading'),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0),[quote,setQuote]=useState<Quote|null>(null);
 const [rename,setRename]=useState<{kind:'team'|'stadium';name:string;confirm:boolean}|null>(null);const lock=useRef(false),request=useRef<{key:string;id:string}|null>(null);
 useEffect(()=>{let active=true;setStatus('loading');void(async()=>{try{
  const [{data,error},price]=await Promise.all([db.rpc('endzone_branding_snapshot'),db.rpc('endzone_rename_quote')]);if(!active)return;
  const q=price.error?null:price.data as Quote|null;setQuote(q&&Number.isSafeInteger(q.teamCents)&&Number.isSafeInteger(q.stadiumCents)?q:null);
  if(error){setStatus(['PGRST202','42883'].includes(error.code)?'preview':'error');return;}
  if(!data||!Number.isSafeInteger(data.revision)||validateBranding(data)){setStatus('error');return;}
  setDraft(data);setSaved(data);setRev(data.revision);setStatus('ready');
 }catch{if(active)setStatus('error');}})();return()=>{active=false;};},[reload]);
 const change=<K extends 'primary'|'secondary'|'away'|'emblem',>(key:K,value:Branding[K])=>setDraft(d=>({...d,[key]:value}));
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 async function save(e:React.FormEvent){e.preventDefault();if(lock.current||status!=='ready'||rev===null||validateBranding(draft))return;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_save_branding',{p_revision:rev,p_name:saved.name,p_primary:draft.primary,p_secondary:draft.secondary,p_away:draft.away,p_emblem:draft.emblem,p_uniform:saved.uniform,p_stadium:saved.stadium,p_theme:saved.theme});if(error||!Number.isSafeInteger(data))throw error??Error('save');
   setRev(data);setSaved({...saved,primary:draft.primary,secondary:draft.secondary,away:draft.away,emblem:draft.emblem});onSaved(saved.name.trim(),draft.primary);setNotice(fr?'Identité enregistrée.':'Team identity saved.');
  }catch{setNotice(fr?'Enregistrement non confirmé. Actualisez avant de réessayer.':'Save not confirmed. Refresh before retrying.');setStatus('error');}finally{lock.current=false;setBusy(false);}}
 async function pay(){
  if(!rename||!quote||lock.current||!validName(rename.name))return;const {kind}=rename,wanted=rename.name.trim(),price=kind==='team'?quote.teamCents:quote.stadiumCents,key=kind+':'+wanted;
  // The same request again after a lost answer is charged once.
  const id=request.current?.key===key?request.current.id:crypto.randomUUID();request.current={key,id};lock.current=true;setBusy(true);setNotice('');
  try{const {error}=await db.rpc('endzone_rename_franchise',{p_request:id,p_kind:kind,p_name:wanted,p_price:price});if(error)throw error;
   request.current=null;setRename(null);if(kind==='team')onSaved(wanted,saved.primary);setNotice((fr?'Nouveau nom enregistré · ':'New name saved · ')+money(price)+(fr?' payés':' paid'));setReload(n=>n+1);
  }catch(e){const m=String((e as {message?:string})?.message??'');setNotice(m==='INSUFFICIENT_OPERATING_BUDGET'?(fr?'Budget insuffisant : l’argent des salaires est réservé.':'Not enough money: what your players are owed is set aside.'):m==='PRICE_CHANGED'?(fr?'Le prix a changé. Actualisez.':'The price changed. Refresh.'):(fr?'Non confirmé. Réessayez : vous ne paierez qu’une fois.':'Not confirmed. Try again: you only pay once.'));}
  finally{lock.current=false;setBusy(false);}
 }
 const invalid=validateBranding(draft),emblems=quote?EMBLEMS:FIRST_EMBLEMS;
 const named=(kind:'team'|'stadium')=>{const price=quote&&(kind==='team'?quote.teamCents:quote.stadiumCents),current=kind==='team'?saved.name:saved.stadium,label=kind==='team'?(fr?'Nom de l’équipe':'Team name'):(fr?'Nom du stade':'Stadium name'),editing=rename?.kind===kind;
  return <div className="branding-name"><small>{label}</small><strong>{current}</strong>
   {price!=null&&!editing&&<button type="button" disabled={busy||status!=='ready'} onClick={()=>{setNotice('');setRename({kind,name:current,confirm:false});}}>{fr?'Changer':'Change'} · {money(price)}</button>}
   {price!=null&&editing&&<div className="branding-rename"><label>{fr?'Nouveau nom':'New name'}<input autoFocus maxLength={40} value={rename.name} onChange={e=>setRename({kind,name:e.target.value,confirm:false})}/></label>
    {quote!.availableCents<price?<p role="alert">{fr?'Il vous faut ':'You need '}{money(price)}{fr?'. Disponible après les salaires : ':'. Available after salaries: '}{money(quote!.availableCents)}.</p>
     :rename.confirm?<p>{fr?'Payer ':'Pay '}{money(price)}{fr?' pour devenir « ':' to become “'}{rename.name.trim()}{fr?' »?':'”?'}</p>:null}
    <div className="branding-actions"><button type="button" disabled={busy||!validName(rename.name)||rename.name.trim()===current.trim()||quote!.availableCents<price} onClick={()=>rename.confirm?void pay():setRename({...rename,confirm:true})}>{rename.confirm?(fr?'Payer et changer':'Pay and change'):(fr?'Continuer':'Continue')}</button><button type="button" disabled={busy} onClick={()=>setRename(null)}>{fr?'Annuler':'Cancel'}</button></div></div>}
  </div>;};
 return <div className="career-panel team-branding"><h3>{fr?'Identité de l’équipe':'Team identity'}</h3><div className="team-branding-preview"><div><Crest b={draft}/><small>{fr?'Logo':'Crest'}</small></div><div><Jersey color={draft.primary} trim={draft.secondary} style={draft.uniform}/><small>{fr?'Domicile':'Home'}</small></div><div><Jersey color={draft.away} trim={draft.secondary} style={draft.uniform}/><small>{fr?'Extérieur':'Away'}</small></div></div><p>{saved.stadium}</p><button onClick={()=>{if(open){setDraft(saved);setRename(null);}setOpen(x=>!x);}} aria-expanded={open}>{open?(fr?'Fermer':'Close'):(fr?'Personnaliser':'Customize')}</button>
  {open&&<><form className="auth-form" onSubmit={save}><div className="branding-colors">{(['primary','secondary','away'] as const).map((key,i)=><label key={key}>{(fr?['Principale','Secondaire','Extérieur']:['Primary','Secondary','Away'])[i]}<input type="color" value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}</div>
   <fieldset className="emblem-picker"><legend>{fr?'Emblème':'Emblem'}</legend>{emblems.map(k=><label key={k} title={GLYPHS[k][lang]}><input type="radio" name="emblem" value={k} checked={draft.emblem===k} onChange={()=>change('emblem',k)}/><Crest b={{...draft,emblem:k}} label={GLYPHS[k][lang]}/></label>)}</fieldset>
   {invalid&&<small role="alert">{invalid==='UNIFORM_CONFLICT'?(fr?'Les couleurs domicile et extérieur doivent différer.':'Home and away colours must differ.'):(fr?'Choix invalide.':'Invalid choice.')}</small>}
   <button className="primary" disabled={busy||status!=='ready'||!!invalid}>{fr?'Enregistrer (gratuit)':'Save (free)'}</button></form>
   <div className="branding-names">{named('team')}{named('stadium')}{!quote&&status==='ready'&&<small>{fr?'Le nom de l’équipe et du stade ne peut pas être changé pour l’instant.':'The team and stadium names can’t be changed right now.'}</small>}</div></>}
  {status==='preview'&&<small>{fr?'Aperçu seulement.':'Preview only.'}</small>}{status==='error'&&<button onClick={()=>{setNotice('');setReload(n=>n+1);}}>{fr?'Actualiser':'Refresh'}</button>}{notice&&<p role="status">{notice}</p>}
 </div>;
}
