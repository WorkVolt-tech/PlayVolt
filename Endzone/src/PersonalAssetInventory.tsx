import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {PERSONALITIES,lifestyleMood,lifestyleInputs,type Personality} from '../shared/lifestyleMood';
import {validPersonalAssets,type PersonalAssets,type PersonalAsset} from '../shared/personalAssets';
const personalityNames={en:['Ambitious','Humble','Flashy','Family-oriented','Workaholic','Materialistic'],fr:['Ambitieux','Humble','Flamboyant','Familial','Bourreau de travail','Matérialiste']};
type LifestyleSnapshot=PersonalAssets&{personality?:Personality};
export function PersonalAssetInventory({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[data,setData]=useState<LifestyleSnapshot|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[vehicle,setVehicle]=useState(''),[residence,setResidence]=useState(''),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
 const lock=useRef(false);
 function apply(s:LifestyleSnapshot){setData(s);setVehicle(s.primaryVehicle??'');setResidence(s.primaryResidence??'');}
 useEffect(()=>{if(!open)return;let alive=true;setLoading(true);void(async()=>{try{const {data,error}=await db.rpc('endzone_personal_assets',{p_slot:slot});if(alive){if(!error&&validPersonalAssets(data))apply(data);else setData(null);}}catch{if(alive)setData(null);}finally{if(alive)setLoading(false);}})();return()=>{alive=false;};},[open,slot,reload]);
 useEffect(()=>{const refresh=(e:Event)=>{if((e as CustomEvent<number>).detail===slot)setReload(n=>n+1);};window.addEventListener('endzone-wallet-updated',refresh);return()=>window.removeEventListener('endzone-wallet-updated',refresh);},[slot]);
 const dirty=!!data&&(vehicle!==(data.primaryVehicle??'')||residence!==(data.primaryResidence??''));
 async function save(){
  if(!data||!dirty||loading||lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{const r=await db.rpc('endzone_select_lifestyle',{p_slot:slot,p_vehicle:vehicle||null,p_property:residence||null,p_revision:data.revision});if(r.error||!validPersonalAssets(r.data)){setNotice(fr?'Sélection non confirmée. Actualisation.':'Selection unconfirmed. Refreshing.');setReload(n=>n+1);return;}
   apply(r.data);setNotice(fr?'Sélection enregistrée.':'Selection saved.');window.dispatchEvent(new CustomEvent('endzone-lifestyle-updated',{detail:slot}));
  }catch{setNotice(fr?'Sélection non confirmée. Actualisation.':'Selection unconfirmed. Refreshing.');setReload(n=>n+1);}
  finally{lock.current=false;setBusy(false);}
 }
 async function choosePersonality(p:Personality){
  if(!data||loading||lock.current||dirty)return;lock.current=true;setBusy(true);setNotice('');
  try{const r=await db.rpc('endzone_choose_personality',{p_slot:slot,p_personality:p,p_revision:data.revision});if(r.error||!validPersonalAssets(r.data)){setNotice(fr?'Choix non confirmé. Actualisation.':'Choice unconfirmed. Refreshing.');setReload(n=>n+1);return;}apply(r.data);window.dispatchEvent(new CustomEvent('endzone-lifestyle-updated',{detail:slot}));}catch{setReload(n=>n+1);}finally{lock.current=false;setBusy(false);}
 }
 const personality=data?.personality&&PERSONALITIES.includes(data.personality)?data.personality:null;
 const mood=data&&personality?lifestyleMood(personality,lifestyleInputs(data)):null;
 const moodLabels=fr?['Bonheur','Confiance','Ego','Stress','Ambition','Satisfaction']:['Happiness','Confidence','Ego','Stress','Ambition','Satisfaction'];
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 const name=(a:PersonalAsset)=>fr?a.nameFr:a.name;
 const card=(a:PersonalAsset,active:boolean)=><article className="coach-item" key={a.id}><div><strong>{name(a)}</strong>{active&&<small> · {fr?'Principal':'Primary'}</small>}<p>{fr?'Prix payé':'Purchase price'}: {a.paidCents===0?(fr?'Cadeau de commandite':'Sponsor gift'):money(a.paidCents)}</p><small>{fr?'Confort':'Comfort'} {a.comfort}/10 · {fr?'Prestige':'Prestige'} {a.prestige}/10{a.stability!==undefined?' · '+(fr?'Stabilité':'Stability')+' '+a.stability+'/10':''}</small></div></article>;
 return <section className="coach-allocation"><button aria-expanded={open} disabled={busy} onClick={()=>setOpen(x=>!x)}>{fr?'Mes biens personnels':'My personal assets'}</button>{open&&<>
 {loading?<p role="status">{fr?'Chargement…':'Loading…'}</p>:!data?<p>{fr?'Activation de la base requise ou données indisponibles.':'Database activation required or assets unavailable.'}</p>:<>
 <p>{data.vehicles.length} {fr?'véhicules':'vehicles'} · {data.properties.length} {fr?'propriétés':'properties'}</p>
 <small>{fr?'Total des achats (sans estimation de revente)':'Total purchase cost (not resale value)'}: {money([...data.vehicles,...data.properties].reduce((n,a)=>n+a.paidCents,0))}</small>
 <p>{fr?'Choisissez un véhicule principal et une résidence principale. Les autres biens restent dans votre inventaire.':'Choose one primary vehicle and one primary residence. Other assets remain in your inventory.'}</p>
 <label>{fr?'Véhicule principal':'Primary vehicle'}<select disabled={busy} value={vehicle} onChange={e=>setVehicle(e.target.value)}><option value="">{fr?'Aucun':'None'}</option>{data.vehicles.map(a=><option key={a.id} value={a.id}>{name(a)}</option>)}</select></label>
 <label>{fr?'Résidence principale':'Primary residence'}<select disabled={busy} value={residence} onChange={e=>setResidence(e.target.value)}><option value="">{fr?'Aucune':'None'}</option>{data.properties.map(a=><option key={a.id} value={a.id}>{name(a)}</option>)}</select></label>
 <button disabled={busy||!dirty} onClick={()=>void save()}>{fr?'Enregistrer':'Save primary assets'}</button>
 <h4>{fr?'Garage':'Garage'}</h4>{data.vehicles.length?data.vehicles.map(a=>card(a,a.id===data.primaryVehicle)):<small>{fr?'Aucun véhicule acheté.':'No vehicles purchased.'}</small>}
 <h4>{fr?'Propriétés':'Properties'}</h4>{data.properties.length?data.properties.map(a=>card(a,a.id===data.primaryResidence)):<small>{fr?'Aucune propriété achetée.':'No properties purchased.'}</small>}
 {personality&&mood?<><h4>{fr?'Personnalité et humeur':'Personality and mood'}</h4><label>{fr?'Personnalité':'Personality'}<select disabled={busy||dirty} value={personality} onChange={e=>void choosePersonality(e.target.value as Personality)}>{PERSONALITIES.map((p,i)=><option key={p} value={p}>{personalityNames[lang][i]}</option>)}</select></label>{Object.values(mood).map((n,i)=><div key={moodLabels[i]} className="coach-item"><span>{moodLabels[i]}</span><progress value={n} max={100}/><strong>{n}/100</strong></div>)}<small>{fr?'Effets de match après activation de la base; aucun changement permanent aux attributs.':'Match effects after database activation; no permanent attribute changes.'}</small></>:<small>{fr?'Activation de la personnalité requise.':'Personality activation required.'}</small>}
 </>}{notice&&<p role="status">{notice}</p>}<button disabled={busy||loading} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></>}</section>;
}
