import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {growthLine,statsLine,rarityCopy,rarityColor} from './scoutingView';
import {draftStatusLine,pickLine,draftOddsLine,type DraftRoom as Room,type DraftPlayer,type DraftRight} from './draftView';
type Slot={slot:number;name:string;position:string;salaryCents:number;human?:boolean;rating?:number|null};
type SignIntent={p_prospect:string;p_slot:number;p_revision:number;p_request:string};
type PickIntent={p_draft:string;p_prospect:string|null;p_request:string};
/** Step 118: the season draft after a ZoneBowl season — pick, pass, then sign or release your drafted players. */
export function DraftRoom({lang,players,revision,onChanged}:{lang:'en'|'fr';players:Slot[];revision:number;onChanged:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[room,setRoom]=useState<Room|null>(null),[status,setStatus]=useState('idle'),[selected,setSelected]=useState<DraftRight|null>(null),[slot,setSlot]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
 const pendingSign=useRef<SignIntent|null>(null),pendingPick=useRef<PickIntent|null>(null),lock=useRef(false);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 const reasons:Record<string,string>={SALARY_CAP:fr?'Plafond salarial dépassé.':'Over the salary cap.',INSUFFICIENT_RESERVED_CASH:fr?'Liquidités réservées insuffisantes.':'Not enough reserved cash.',SEASON_IN_PROGRESS:fr?'Signature possible entre les saisons de ligue.':'Signing is possible between league seasons.',ROSTER_LOCKED:fr?'Effectif verrouillé pendant un match.':'Roster locked during a match.',STALE_ROSTER:fr?'Effectif modifié; réessayez.':'Roster changed; try again.',AI_SLOT_REQUIRED:fr?'Choisissez un joueur IA au même poste.':'Pick a computer player at the same position.',AI_RENEWAL_ACTIVE:fr?'Renouvellement en cours pour ce joueur.':'A renewal is in progress for that player.',PROSPECT_UNAVAILABLE:fr?'Joueur plus disponible.':'Player no longer available.',NOT_YOUR_PICK:fr?'Ce n’est pas votre tour.':'It’s not your pick.',DRAFT_UNAVAILABLE:fr?'Repêchage introuvable.':'Draft not found.'};
 useEffect(()=>{if(!open)return;let live=true;setStatus(s=>s==='ready'?s:'loading');void(async()=>{try{const{data,error}=await db.rpc('endzone_draft_room');if(!live)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code??'')?'missing':'error');return;}
  const r=data as Room;if(!r||!Array.isArray(r.rights)){setStatus('error');return;}setRoom(r);setStatus('ready');}catch{if(live)setStatus('error');}})();return()=>{live=false;};},[open,reload]);
 useEffect(()=>{setSelected(null);setSlot(0);},[revision]);
 async function run<T>(fn:()=>Promise<{data:T|null;error:{message:string}|null}>,done:(d:T)=>void,clear:()=>void,keepOnUnknown:boolean){
  lock.current=true;setBusy(true);setMessage('');
  try{const{data,error}=await fn();
   if(error){const known=reasons[error.message];setMessage(known??(fr?'Action non confirmée; réessayez.':'Not confirmed; try again.'));if(known||!keepOnUnknown)clear();if(known)setReload(n=>n+1);return;}
   clear();done(data as T);setReload(n=>n+1);
  }catch{setMessage(fr?'Action non confirmée; réessayez.':'Not confirmed; try again.');}
  finally{lock.current=false;setBusy(false);}
 }
 function pick(p:DraftPlayer|null){
  if(lock.current||!room?.draft)return;
  const intent=pendingPick.current??{p_draft:room.draft.id,p_prospect:p?.id??null,p_request:crypto.randomUUID()};pendingPick.current=intent;
  void run(()=>db.rpc('endzone_draft_pick',intent) as never,()=>setMessage(p?(fr?'Repêché : ':'Drafted: ')+p.name:(fr?'Choix passé.':'Pick passed.')),()=>{pendingPick.current=null;},true);
 }
 function sign(){
  if(lock.current||(!pendingSign.current&&(!selected||!slot)))return;
  const intent=pendingSign.current??{p_prospect:selected!.id,p_slot:slot,p_revision:revision,p_request:crypto.randomUUID()};pendingSign.current=intent;
  void run(()=>db.rpc('endzone_sign_draftee',intent) as never,(r:{name:string;replaced:string})=>{setMessage((fr?'Signé : ':'Signed: ')+r.name+(fr?' remplace ':' replaces ')+r.replaced);setSelected(null);setSlot(0);onChanged();},()=>{pendingSign.current=null;},true);
 }
 function release(p:DraftRight){
  if(lock.current)return;
  void run(()=>db.rpc('endzone_release_draftee',{p_prospect:p.id}) as never,()=>{setMessage((fr?'Libéré : ':'Released: ')+p.name);if(selected?.id===p.id)setSelected(null);},()=>{},false);
 }
 const card=(p:DraftPlayer,extra?:React.ReactNode)=><div className="coach-item" key={p.id}><div><strong>{p.name} · {p.position} · <span style={{color:rarityColor[p.rarity]}}>{rarityCopy[lang][p.rarity]}</span></strong>
  <p>{p.age} {fr?'ans':'years old'} · {fr?'Note':'Rating'} {p.rating} · {fr?'Salaire recrue ':'Rookie salary '}{money(p.rookieCents)}</p><small style={{display:'block'}}>{statsLine(lang,p.stats)}</small><small style={{display:'block'}}>{growthLine(lang,p.growth)}</small></div>{extra}</div>;
 const d=room?.draft??null,targets=selected?players.filter(p=>!p.human&&p.position===selected.position):[];
 return <section className="coach-allocation draft-room"><button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{fr?'Salle de repêchage':'Draft room'}{room?.draft?.onClock?' ●':''}</button>{open&&<>
  <small>{fr?'Après chaque saison du ZoneBowl, les 8 équipes repêchent de jeunes joueurs : la pire équipe choisit en premier, le champion en dernier. Deux rondes.':'After each ZoneBowl season its 8 teams draft young players: the worst team picks first, the champion last. Two rounds.'}</small>
  {status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}{status==='missing'&&<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>}{status==='error'&&<p role="alert">{fr?'Repêchage indisponible.':'Draft unavailable.'}</p>}
  {status==='ready'&&room&&<>
   {!room.seesGrowth&&<small>{fr?'Au repêchage, la compétence Maître du repêchage révèle aussi la croissance.':'In the draft, the Draft Master skill also shows growth.'}</small>}
   {!d&&<p>{fr?'Le repêchage s’ouvre à la fin de votre saison du ZoneBowl.':'The draft opens when your ZoneBowl season ends.'}</p>}
   {d&&<>
    <p className="draft-status"><strong>{draftStatusLine(lang,d)}</strong></p>
    <details><summary>{fr?'Ordre du repêchage':'Draft order'}</summary>{d.picks.map(p=><p key={p.pick}><small style={p.pick===d.currentPick&&d.status==='open'?{fontWeight:700}:undefined}>{pickLine(lang,p)}</small></p>)}<small>{draftOddsLine(lang,d)}</small></details>
    {d.status==='open'&&<>
     {d.onClock&&<button disabled={busy} onClick={()=>pick(null)}>{pendingPick.current?(fr?'Réessayer':'Retry'):(fr?'Passer ce choix':'Pass this pick')}</button>}
     <small>{d.onClock?(fr?'Choisissez un joueur :':'Pick a player:'):(fr?'Joueurs disponibles (les équipes IA choisissent aussitôt) :':'Players left (computer teams pick at once):')}</small>
     {d.available.map(p=>card(p,d.onClock&&<button disabled={busy||!!pendingPick.current} onClick={()=>pick(p)}>{fr?'Repêcher':'Draft'}</button>))}
    </>}
   </>}
   <h4 style={{margin:'8px 0 2px'}}>{fr?'Vos joueurs repêchés':'Your drafted players'}</h4>
   {!room.rights.length&&<small>{fr?'Aucun pour l’instant.':'None yet.'}</small>}
   {room.rights.length>0&&<small>{fr?'Ils restent à vous jusqu’à ce que vous les signiez ou libériez. Signer remplace un joueur IA au même poste, au salaire recrue.':'They stay yours until you sign or release them. Signing replaces a computer player at the same position, at the rookie salary.'}</small>}
   {room.rights.map(p=>card(p,<div style={{display:'grid',gap:4}}><button disabled={busy||!!pendingSign.current} aria-pressed={selected?.id===p.id} onClick={()=>{setSelected(p);setSlot(0);setMessage('');}}>{fr?'Signer':'Sign'}</button><button disabled={busy||!!pendingSign.current} onClick={()=>release(p)}>{fr?'Libérer':'Release'}</button></div>))}
   {selected&&<div style={{display:'grid',gap:6,padding:'7px 0',minWidth:0}}><label style={{display:'grid',gap:4}}>{fr?'Remplace':'Replaces'} <select style={{maxWidth:'100%'}} value={slot} disabled={busy||!!pendingSign.current} onChange={e=>setSlot(Number(e.target.value))}><option value={0}>{fr?'Choisir un joueur IA':'Pick a computer player'}</option>{targets.map(t=><option key={t.slot} value={t.slot}>{t.name}{t.rating!=null?' · '+t.rating:''} · {money(t.salaryCents)}</option>)}</select></label>
    {!targets.length&&<small>{fr?'Aucun joueur IA à ce poste.':'No computer player at that position.'}</small>}
    {slot>0&&<small>{fr?'Variation de salaire : ':'Salary change: '}{money(selected.rookieCents-(targets.find(t=>t.slot===slot)?.salaryCents??0))}</small>}
    <small>{fr?'Le joueur remplacé devient agent libre.':'The replaced player becomes a free agent.'}</small>
    <button disabled={busy||!slot&&!pendingSign.current} onClick={sign}>{pendingSign.current?(fr?'Réessayer la signature':'Retry signing'):(fr?'Signer ':'Sign ')+selected.name}</button></div>}
   {message&&<p role="status">{message}</p>}
  </>}
 </>}</section>;
}
