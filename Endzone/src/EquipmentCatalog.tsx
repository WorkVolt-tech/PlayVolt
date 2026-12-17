import React,{useState} from 'react';
import {MANUFACTURERS,GEAR_CATALOG,EQUIPMENT_SLOTS,RARITIES,canEquip,type EquipmentSlot,type Rarity} from '../shared/equipment';
import type {Position} from '../shared/athleteProgress';
const tierNames={en:['Budget','Standard','Performance','Premium','Luxury'],fr:['Économique','Standard','Performance','Haut de gamme','Luxe']};
const tierIds=['budget','standard','performance','premium','luxury'];
const slotNames={en:['Helmet','Visor','Shoulder pads','Gloves','Cleats','Wrist/arm','Jersey','Pants','Protective gear'],fr:['Casque','Visière','Épaulières','Gants','Crampons','Poignet/bras','Maillot','Pantalon','Protection']};
const rarityNames={en:['Common','Uncommon','Rare','Epic','Legendary'],fr:['Commun','Peu commun','Rare','Épique','Légendaire']};
const rarityColors:Record<Rarity,string>={common:'#a3a3a3',uncommon:'#35b96d',rare:'#5898f5',epic:'#b582f3',legendary:'#e8b34c'};
export function EquipmentCatalog({lang,position,level}:{lang:'en'|'fr';position:Position;level:number}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[slot,setSlot]=useState<EquipmentSlot|'all'>('all'),[brand,setBrand]=useState('all'),[rarity,setRarity]=useState<Rarity|'all'>('all'),[compatible,setCompatible]=useState(true);
 const items=GEAR_CATALOG.filter(g=>(slot==='all'||g.slot===slot)&&(brand==='all'||g.manufacturer===brand)&&(rarity==='all'||g.rarity===rarity)&&(!compatible||g.positions.includes(position)));
 const money=(cents:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:2,minimumFractionDigits:2}).format(cents/100);
 return <section className="coach-allocation"><button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{fr?'Catalogue d’équipement':'Equipment catalog'}</button>{open&&<>
 <p>{fr?'Aperçu du catalogue · monnaie virtuelle uniquement. Les achats et l’équipement en match ne sont pas encore activés.':'Catalog preview · virtual currency only. Purchases and match equipment are not enabled yet.'}</p>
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
 <span>{money(g.priceCents)} {fr?'crédits virtuels':'virtual credits'} · Lv {g.minLevel}</span>
 <span>{Object.entries(g.bonuses).length?Object.entries(g.bonuses).map(([key,value])=>'+'+value+' '+key.replace(/([A-Z])/g,' $1')).join(' · '):(fr?'Cosmétique':'Cosmetic only')}</span>
 <small>{canEquip(g,position,level)?(fr?'Admissible':'Eligible'):(fr?'Niveau ou poste requis':'Level or position required')} · {g.positions.join(', ')}</small>
 </article>})}
 {!items.length&&<p>{fr?'Aucun article correspondant.':'No matching items.'}</p>}
 </div></>}</section>;
}
