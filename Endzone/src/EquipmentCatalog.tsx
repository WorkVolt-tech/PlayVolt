import React,{useState,useEffect,useRef} from 'react';
import {db} from './db';
import {initialEquipmentCreditPrice} from '../shared/athleteEconomy';
import {MANUFACTURERS,GEAR_CATALOG,EQUIPMENT_SLOTS,RARITIES,canEquip,gearById,equipmentBonuses,type GearLoadout,type Gear,type EquipmentSlot,type Rarity} from '../shared/equipment';
import type {Position} from '../shared/athleteProgress';
const tierNames={en:['Budget','Standard','Performance','Premium','Luxury'],fr:['Économique','Standard','Performance','Haut de gamme','Luxe']};
const tierIds=['budget','standard','performance','premium','luxury'];
const slotNames={en:['Helmet','Visor','Shoulder pads','Gloves','Cleats','Wrist/arm','Jersey','Pants','Protective gear'],fr:['Casque','Visière','Épaulières','Gants','Crampons','Poignet/bras','Maillot','Pantalon','Protection']};
const rarityNames={en:['Common','Uncommon','Rare','Epic','Legendary'],fr:['Commun','Peu commun','Rare','Épique','Légendaire']};
const rarityColors:Record<Rarity,string>={common:'#a3a3a3',uncommon:'#35b96d',rare:'#5898f5',epic:'#b582f3',legendary:'#e8b34c'};
type Snapshot={balanceCents:number;credits?:number;creditPrices?:Record<string,number>;revision:number;level:number;position:Position;owned:string[];equipped:GearLoadout;purchases:{gearId:string;paidCents:number;paidCredits?:number;purchasedAt:string}[]};
type Intent={p_slot:number;p_request:string;p_action:'buy'|'equip'|'unequip';p_gear:string;p_revision:number;p_expected_credits:number|null};
function validSnapshot(s:unknown):s is Snapshot{
 const v=s as Snapshot|null;
 return !!v&&Number.isSafeInteger(v.balanceCents)&&v.balanceCents>=0&&Number.isSafeInteger(v.revision)&&Array.isArray(v.owned)&&v.owned.every(id=>!!gearById(id))&&!!v.equipped&&typeof v.equipped==='object'&&Array.isArray(v.purchases)&&Number.isInteger(v.level);
}
export function EquipmentCatalog({lang,position,level,athleteSlot,onWalletChanged}:{lang:'en'|'fr';position:Position;level:number;athleteSlot:number;onWalletChanged?:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[slot,setSlot]=useState<EquipmentSlot|'all'>('all'),[brand,setBrand]=useState('all'),[rarity,setRarity]=useState<Rarity|'all'>('all'),[compatible,setCompatible]=useState(true);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading'),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[view,setView]=useState<'store'|'inventory'|'loadout'>('store'),[confirm,setConfirm]=useState<Gear|null>(null);
 const pending=useRef<Intent|null>(null),locked=useRef(false);
 useEffect(()=>{const refresh=(e:Event)=>{if((e as CustomEvent<number>).detail===athleteSlot)setReload(n=>n+1);};window.addEventListener('endzone-equipment-updated',refresh);window.addEventListener('endzone-wallet-updated',refresh);return()=>{window.removeEventListener('endzone-equipment-updated',refresh);window.removeEventListener('endzone-wallet-updated',refresh);};},[athleteSlot]);
 useEffect(()=>{if(!open)return;let active=true;setStatus('loading');void (async()=>{try{const {data,error}=await db.rpc('endzone_equipment_snapshot',{p_slot:athleteSlot});if(!active)return;if(error||!validSnapshot(data)){setStatus('unavailable');setSnapshot(null);return;}setSnapshot(data);setStatus('ready');}catch{if(active){setSnapshot(null);setStatus('unavailable');}}})();return()=>{active=false;};},[open,athleteSlot,reload]);
 async function command(action:Intent['p_action'],g:Gear){
  if(locked.current||!snapshot||status!=='ready')return;
  if(pending.current&&(pending.current.p_action!==action||pending.current.p_gear!==g.id))return;
  if(action==='buy'&&!pending.current&&(!creditReady||!snapshot.creditPrices?.[g.id]||snapshot.credits!<snapshot.creditPrices[g.id]))return;
  const intent=pending.current??{p_slot:athleteSlot,p_request:crypto.randomUUID(),p_action:action,p_gear:g.id,p_revision:snapshot.revision,p_expected_credits:action==='buy'?snapshot.creditPrices?.[g.id]??null:null};
  pending.current=intent;locked.current=true;setBusy(true);setNotice('');
  try{
   const {p_expected_credits,...args}=intent;
   const {data,error}=action==='buy'?await db.rpc('endzone_equipment_credit_command',intent):await db.rpc('endzone_equipment_command',{...args,p_expected_price:null});
   if(error){if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setConfirm(null);setNotice(error.message);setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez la même action.':'Request unconfirmed. Retry the same action.');return;}
   if(!validSnapshot(data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setConfirm(null);setSnapshot(data);setNotice(fr?'Équipement actualisé.':'Equipment updated.');onWalletChanged?.();
  }catch{setNotice(fr?'Connexion interrompue. Réessayez la même action.':'Connection interrupted. Retry the same action.');}
  finally{locked.current=false;setBusy(false);}
 }
 const creditReady=!!snapshot&&Number.isSafeInteger(snapshot.credits)&&snapshot.credits!>=0&&!!snapshot.creditPrices;
 const price=(g:Gear)=>snapshot?.creditPrices?.[g.id]??initialEquipmentCreditPrice(g.priceCents);
 const credits=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA').format(n);
 const actualPosition=snapshot?.position??position,actualLevel=snapshot?.level??level;
 const items=GEAR_CATALOG.filter(g=>(slot==='all'||g.slot===slot)&&(brand==='all'||g.manufacturer===brand)&&(rarity==='all'||g.rarity===rarity)&&(!compatible||g.positions.includes(actualPosition))&&(view!=='inventory'||snapshot?.owned.includes(g.id)));
 const money=(cents:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:2,minimumFractionDigits:2}).format(cents/100);
 return <section className="coach-allocation"><button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{fr?'Catalogue d’équipement':'Equipment catalog'}</button>{open&&<>
 <p>{fr?'Monnaie virtuelle uniquement. Les équipements sont figés au début des matchs de carrière après activation.':'Virtual currency only. Equipment is frozen at the start of career matches once activated.'}</p>
 {status==='ready'&&snapshot?<p><strong>{creditReady?credits(snapshot.credits!):'—'}</strong> {fr?'crédits disponibles':'credits available'} · {snapshot.owned.length} {fr?'articles possédés':'owned items'}</p>:<p role="status">{status==='loading'?(fr?'Chargement…':'Loading…'):(fr?'Catalogue en lecture seule · activation de la base requise.':'Read-only catalog · database activation required.')}</p>}
 {!creditReady&&status==='ready'&&<small>{fr?'Achats désactivés avant activation du portefeuille de crédits.':'Purchases disabled until credit checkout is activated.'}</small>}
 <div className="coach-tabs">{(['store','inventory','loadout'] as const).map((t,i)=><button key={t} disabled={busy||!!pending.current} aria-pressed={view===t} onClick={()=>{setView(t);setConfirm(null);}}>{(fr?['Boutique','Inventaire','Équipement']:['Store','Inventory','Loadout'])[i]}</button>)}</div>
 {notice&&<p role="status">{notice}</p>}
 <button disabled={busy||!!pending.current} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>
 {pending.current&&!busy&&<button onClick={()=>{const g=gearById(pending.current!.p_gear);if(g)void command(pending.current!.p_action,g);}}>{fr?'Réessayer la demande':'Retry request'}</button>}
 {view==='inventory'&&snapshot&&<details><summary>{fr?'Historique des achats':'Purchase history'}</summary>{snapshot.purchases.map(p=><div className="coach-item" key={p.gearId}><span>{gearById(p.gearId)?.name??p.gearId}<small> · {new Date(p.purchasedAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</small></span><strong>{p.paidCredits?'-'+credits(p.paidCredits)+' '+(fr?'crédits':'credits'):p.paidCents?'-</div>)}</details>}
 {view==='loadout'&&snapshot&&<><p>{fr?'Bonus d’équipement (carrière)':'Equipment bonuses (career)'}: {Object.entries(equipmentBonuses(snapshot.equipped,snapshot.owned,actualPosition,actualLevel)).map(([k,v])=>'+'+v+' '+k).join(' · ')||'—'}</p>
 {EQUIPMENT_SLOTS.map((s,i)=>{const id=snapshot.equipped[s],g=id?gearById(id):undefined;return <div className="coach-item" key={s}><span>{slotNames[lang][i]} · {g?.name??(fr?'Vide':'Empty')}</span>{g&&<button disabled={busy||!!pending.current} onClick={()=>void command('unequip',g)}>{fr?'Retirer':'Unequip'}</button>}</div>})}</>}
 {view!=='loadout'&&<>
 <small>{fr?'Chaque fabricant propose les cinq raretés. Les articles de luxe offrent généralement des bonus supérieurs; certaines éditions restent cosmétiques.':'Every manufacturer offers all five rarities. Luxury gear generally provides stronger bonuses; some editions remain cosmetic.'}</small>
 <div style={{display:'grid',gap:8,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,140px),1fr))'}}>
 <label>{fr?'Fabricant':'Manufacturer'}<select value={brand} onChange={e=>setBrand(e.target.value)}><option value="all">{fr?'Tous':'All'}</option>{MANUFACTURERS.map(b=><option key={b.id} value={b.id}>{b.name} · {tierNames[lang][tierIds.indexOf(b.tier)]}</option>)}</select></label>
 <label>{fr?'Emplacement':'Slot'}<select value={slot} onChange={e=>setSlot(e.target.value as EquipmentSlot|'all')}><option value="all">{fr?'Tous':'All'}</option>{EQUIPMENT_SLOTS.map((s,i)=><option key={s} value={s}>{slotNames[lang][i]}</option>)}</select></label>
 <label>{fr?'Rareté':'Rarity'}<select value={rarity} onChange={e=>setRarity(e.target.value as Rarity|'all')}><option value="all">{fr?'Toutes':'All'}</option>{RARITIES.map((s,i)=><option key={s} value={s}>{rarityNames[lang][i]}</option>)}</select></label>
 </div>
 <label><input type="checkbox" checked={compatible} onChange={e=>setCompatible(e.target.checked)}/>{fr?'Compatible avec mon poste':'Compatible with my position'} ({position})</label>
 <p><small>{items.length} {fr?'articles':'items'}</small></p>
 <div style={{display:'grid',gap:8,maxHeight:420,overflowY:'auto'}}>
 {items.map(g=>{const b=MANUFACTURERS.find(b=>b.id===g.manufacturer)!;return <article key={g.id} style={{border:'1px solid #475569',borderRadius:8,padding:10,display:'grid',gap:4}}>
 <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}><strong>{g.name}</strong><strong style={{color:rarityColors[g.rarity]}}>{rarityNames[lang][RARITIES.indexOf(g.rarity)]}</strong></div>
 <small>{b.name} · {tierNames[lang][tierIds.indexOf(b.tier)]} · {slotNames[lang][EQUIPMENT_SLOTS.indexOf(g.slot)]}</small>
 <span>{credits(price(g))} {fr?'crédits virtuels':'virtual credits'} · Lv {g.minLevel}</span>
 <span>{Object.entries(g.bonuses).length?Object.entries(g.bonuses).map(([key,value])=>'+'+value+' '+key.replace(/([A-Z])/g,' $1')).join(' · '):(fr?'Cosmétique':'Cosmetic only')}</span>
 <small>{canEquip(g,actualPosition,actualLevel)?(fr?'Admissible':'Eligible'):(fr?'Niveau ou poste requis':'Level or position required')} · {g.positions.join(', ')}</small>
 {snapshot&&status==='ready'&&(snapshot.owned.includes(g.id)?<button disabled={busy||!!pending.current||(!canEquip(g,actualPosition,actualLevel)&&snapshot.equipped[g.slot]!==g.id)} onClick={()=>void command(snapshot.equipped[g.slot]===g.id?'unequip':'equip',g)}>{snapshot.equipped[g.slot]===g.id?(fr?'Retirer':'Unequip'):(fr?'Équiper':'Equip')}</button>:<button disabled={busy||!!pending.current||!canEquip(g,actualPosition,actualLevel)||!creditReady||!snapshot.creditPrices?.[g.id]||snapshot.credits!<price(g)} onClick={()=>setConfirm(g)}>{fr?'Acheter':'Buy'}</button>)}
 {confirm?.id===g.id&&<div><p>{fr?'Confirmer l’achat':'Confirm purchase'} · {credits(price(g))} {fr?'crédits':'credits'}</p><button disabled={busy||!!pending.current} onClick={()=>void command('buy',g)}>{fr?'Confirmer':'Confirm'}</button><button disabled={busy||!!pending.current} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></div>}
 </article>})}
 {!items.length&&<p>{fr?'Aucun article correspondant.':'No matching items.'}</p>}
 </div></>}</>}</section>;
}
+money(p.paidCents)+' · '+(fr?'ancien achat':'legacy purchase'):(fr?'Cadeau':'Gift')}</strong></div>)}</details>}
 {view==='loadout'&&snapshot&&<><p>{fr?'Bonus d’équipement (carrière)':'Equipment bonuses (career)'}: {Object.entries(equipmentBonuses(snapshot.equipped,snapshot.owned,actualPosition,actualLevel)).map(([k,v])=>'+'+v+' '+k).join(' · ')||'—'}</p>
 {EQUIPMENT_SLOTS.map((s,i)=>{const id=snapshot.equipped[s],g=id?gearById(id):undefined;return <div className="coach-item" key={s}><span>{slotNames[lang][i]} · {g?.name??(fr?'Vide':'Empty')}</span>{g&&<button disabled={busy||!!pending.current} onClick={()=>void command('unequip',g)}>{fr?'Retirer':'Unequip'}</button>}</div>})}</>}
 {view!=='loadout'&&<>
 <small>{fr?'Chaque fabricant propose les cinq raretés. Les articles de luxe offrent généralement des bonus supérieurs; certaines éditions restent cosmétiques.':'Every manufacturer offers all five rarities. Luxury gear generally provides stronger bonuses; some editions remain cosmetic.'}</small>
 <div style={{display:'grid',gap:8,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,140px),1fr))'}}>
 <label>{fr?'Fabricant':'Manufacturer'}<select value={brand} onChange={e=>setBrand(e.target.value)}><option value="all">{fr?'Tous':'All'}</option>{MANUFACTURERS.map(b=><option key={b.id} value={b.id}>{b.name} · {tierNames[lang][tierIds.indexOf(b.tier)]}</option>)}</select></label>
 <label>{fr?'Emplacement':'Slot'}<select value={slot} onChange={e=>setSlot(e.target.value as EquipmentSlot|'all')}><option value="all">{fr?'Tous':'All'}</option>{EQUIPMENT_SLOTS.map((s,i)=><option key={s} value={s}>{slotNames[lang][i]}</option>)}</select></label>
 <label>{fr?'Rareté':'Rarity'}<select value={rarity} onChange={e=>setRarity(e.target.value as Rarity|'all')}><option value="all">{fr?'Toutes':'All'}</option>{RARITIES.map((s,i)=><option key={s} value={s}>{rarityNames[lang][i]}</option>)}</select></label>
 </div>
 <label><input type="checkbox" checked={compatible} onChange={e=>setCompatible(e.target.checked)}/>{fr?'Compatible avec mon poste':'Compatible with my position'} ({position})</label>
 <p><small>{items.length} {fr?'articles':'items'}</small></p>
 <div style={{display:'grid',gap:8,maxHeight:420,overflowY:'auto'}}>
 {items.map(g=>{const b=MANUFACTURERS.find(b=>b.id===g.manufacturer)!;return <article key={g.id} style={{border:'1px solid #475569',borderRadius:8,padding:10,display:'grid',gap:4}}>
 <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}><strong>{g.name}</strong><strong style={{color:rarityColors[g.rarity]}}>{rarityNames[lang][RARITIES.indexOf(g.rarity)]}</strong></div>
 <small>{b.name} · {tierNames[lang][tierIds.indexOf(b.tier)]} · {slotNames[lang][EQUIPMENT_SLOTS.indexOf(g.slot)]}</small>
 <span>{credits(price(g))} {fr?'crédits virtuels':'virtual credits'} · Lv {g.minLevel}</span>
 <span>{Object.entries(g.bonuses).length?Object.entries(g.bonuses).map(([key,value])=>'+'+value+' '+key.replace(/([A-Z])/g,' $1')).join(' · '):(fr?'Cosmétique':'Cosmetic only')}</span>
 <small>{canEquip(g,actualPosition,actualLevel)?(fr?'Admissible':'Eligible'):(fr?'Niveau ou poste requis':'Level or position required')} · {g.positions.join(', ')}</small>
 {snapshot&&status==='ready'&&(snapshot.owned.includes(g.id)?<button disabled={busy||!!pending.current||(!canEquip(g,actualPosition,actualLevel)&&snapshot.equipped[g.slot]!==g.id)} onClick={()=>void command(snapshot.equipped[g.slot]===g.id?'unequip':'equip',g)}>{snapshot.equipped[g.slot]===g.id?(fr?'Retirer':'Unequip'):(fr?'Équiper':'Equip')}</button>:<button disabled={busy||!!pending.current||!canEquip(g,actualPosition,actualLevel)||snapshot.balanceCents<g.priceCents} onClick={()=>setConfirm(g)}>{fr?'Acheter':'Buy'}</button>)}
 {confirm?.id===g.id&&<div><p>{fr?'Confirmer l’achat':'Confirm purchase'} · {credits(price(g))}</p><button disabled={busy||!!pending.current} onClick={()=>void command('buy',g)}>{fr?'Confirmer':'Confirm'}</button><button disabled={busy||!!pending.current} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></div>}
 </article>})}
 {!items.length&&<p>{fr?'Aucun article correspondant.':'No matching items.'}</p>}
 </div></>}</>}</section>;
}
