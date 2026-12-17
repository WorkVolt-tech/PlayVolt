import {positionAttributes,positions,type Position} from './athleteProgress';
// Fictional brands, virtual cents, provisional balance. No payment or persistence in this module.
export const PRICE_TIERS=['budget','standard','performance','premium','luxury'] as const;
export const RARITIES=['common','uncommon','rare','epic','legendary'] as const;
export const EQUIPMENT_SLOTS=['helmet','visor','shoulder-pads','gloves','cleats','wrist-arm','jersey','pants','protective-gear'] as const;
export type PriceTier=typeof PRICE_TIERS[number];
export type Rarity=typeof RARITIES[number];
export type EquipmentSlot=typeof EQUIPMENT_SLOTS[number];
export const MANUFACTURERS=[
 {id:'ironfield',name:'Ironfield',tier:'budget',focus:'Durable essentials'},
 {id:'gridline',name:'Gridline',tier:'standard',focus:'All-round equipment'},
 {id:'velocity-forge',name:'Velocity Forge',tier:'performance',focus:'Speed and agility'},
 {id:'aegis-athletics',name:'Aegis Athletics',tier:'premium',focus:'Protection and control'},
 {id:'apex-crown',name:'Apex Crown',tier:'luxury',focus:'Elite performance and prestige'},
 {id:'pocketcraft',name:'Pocketcraft',tier:'performance',focus:'Passing and receiving'},
 {id:'stonewall',name:'Stonewall',tier:'standard',focus:'Blocking and strength'},
 {id:'arcstrike',name:'Arcstrike',tier:'premium',focus:'Kicking and precision'}
] as const satisfies readonly {id:string;name:string;tier:PriceTier;focus:string}[];
export type ManufacturerId=typeof MANUFACTURERS[number]['id'];
export type Gear={id:string;manufacturer:ManufacturerId;name:string;slot:EquipmentSlot;rarity:Rarity;priceCents:number;minLevel:number;positions:readonly Position[];bonuses:Readonly<Record<string,number>>;color:string};
const all=positions;
const runners=['RB','FB','WR','TE','CB','S'] as const;
const hands=['RB','WR','TE'] as const;
const trench=['OL','DL'] as const;
const kickers=['K','P'] as const;
const slotPrice:Record<EquipmentSlot,number>={helmet:18000,visor:4500,'shoulder-pads':14000,gloves:5500,cleats:9000,'wrist-arm':2500,jersey:6500,pants:5500,'protective-gear':4000};
const tierFactor:Record<PriceTier,number>={budget:1,standard:1.6,performance:2.6,premium:4.2,luxury:7};
const rarityFactor:Record<Rarity,number>={common:1,uncommon:1.5,rare:2.7,epic:5,legendary:9};
const levelGate:Record<Rarity,number>={common:1,uncommon:5,rare:15,epic:35,legendary:60};
const caps:Record<Rarity,number>={common:1,uncommon:2,rare:3,epic:4,legendary:5};
// Luxury lines have a higher stat budget at every rarity, without removing
// exceptional affordable gear or cosmetic editions. Global loadout caps still apply.
export function gearStatBudget(rarity:Rarity,tier:PriceTier){return caps[rarity]+(tier==='luxury'?2:0);}
function gear(id:string,manufacturer:ManufacturerId,name:string,slot:EquipmentSlot,rarity:Rarity,eligible:readonly Position[],bonuses:Record<string,number>,color:string):Gear{
 const brand=MANUFACTURERS.find(b=>b.id===manufacturer)!;
 return {id,manufacturer,name,slot,rarity,positions:eligible,bonuses,minLevel:levelGate[rarity],priceCents:Math.round(slotPrice[slot]*tierFactor[brand.tier]*rarityFactor[rarity]),color};
}
export const GEAR_CATALOG:readonly Gear[]=[
 ...EQUIPMENT_SLOTS.map(slot=>gear('ironfield-'+slot,'ironfield','Essential '+slot.replaceAll('-',' '),slot,'common',all,{},'#a3a9b3')),
 gear('gridline-shell','gridline','Gridline Shell','helmet','uncommon',all,{durability:2},'#526f95'),
 gear('gridline-jersey','gridline','Heritage Jersey','jersey','rare',all,{},'#234c91'),
 gear('gridline-pants','gridline','Flex Pants','pants','uncommon',all,{stamina:1},'#334155'),
 gear('velocity-sprint','velocity-forge','Sprint Edge','cleats','rare',runners,{speed:2,stamina:1},'#36b6d7'),
 gear('velocity-flash','velocity-forge','Flashstep','cleats','epic',runners,{speed:3,stamina:1},'#18cdbb'),
 gear('velocity-arm','velocity-forge','Momentum Sleeve','wrist-arm','uncommon',all,{stamina:1},'#147e8b'),
 gear('aegis-guard','aegis-athletics','Guardian Pads','shoulder-pads','rare',all,{durability:3},'#718096'),
 gear('aegis-titan','aegis-athletics','Titan Shell','helmet','epic',all,{durability:3,discipline:1},'#667085'),
 gear('aegis-impact','aegis-athletics','Impact Shield','protective-gear','epic',all,{durability:4},'#64748b'),
 gear('apex-visor','apex-crown','Crown Mirror','visor','legendary',all,{discipline:4,confidence:3},'#dbaf57'),
 gear('apex-jersey','apex-crown','Royal Edition','jersey','common',all,{},'#e1c16e'),
 gear('apex-cleats','apex-crown','Sovereign','cleats','legendary',all,{speed:4,stamina:3},'#edcc79'),
 gear('pocketcraft-grip','pocketcraft','Sure Catch','gloves','rare',hands.filter(p=>p!=='RB'),{catching:3},'#7b69db'),
 gear('pocketcraft-qb','pocketcraft','Precision Grip','gloves','rare',['QB'],{throwAccuracy:3},'#6647b5'),
 gear('pocketcraft-elite','pocketcraft','Command Visor','visor','epic',['QB'],{awareness:4},'#342563'),
 gear('stonewall-ol','stonewall','Anchor Gloves','gloves','rare',['OL'],{passBlocking:2,runBlocking:1},'#ac6443'),
 gear('stonewall-dl','stonewall','Breaker Gloves','gloves','rare',['DL'],{blockShedding:3},'#b45336'),
 gear('stonewall-pads','stonewall','Fortress Pads','shoulder-pads','uncommon',trench,{strength:2},'#8b5e42'),
 gear('arcstrike-cleats','arcstrike','Vector Strike','cleats','epic',kickers,{kickPower:2,consistency:2},'#8dca53'),
 gear('arcstrike-k','arcstrike','True Aim','cleats','legendary',['K'],{kickAccuracy:3,kickPower:2},'#99d859'),
 gear('arcstrike-p','arcstrike','Pin Drop','cleats','legendary',['P'],{placement:3,kickPower:2},'#9edb56'),
 // Each manufacturer offers all five rarities; specialties and price tiers
 // determine the range and value rather than restricting rarity availability.
 gear('ironfield-grip','ironfield','Workhorse Grip','gloves','uncommon',['RB','FB'],{ballSecurity:2},'#84909c'),
 gear('ironfield-road','ironfield','Roadrunner','cleats','rare',all,{speed:2,stamina:1},'#64748b'),
 gear('ironfield-bastion','ironfield','Bastion Pads','shoulder-pads','epic',all,{durability:3,strength:1},'#647076'),
 gear('ironfield-endurance','ironfield','Endurance Pro','protective-gear','legendary',all,{durability:3,stamina:2},'#78838c'),
 gear('gridline-base','gridline','Base Grip','gloves','common',all,{strength:1},'#4d6387'),
 gear('gridline-pro','gridline','All-Pro Shell','helmet','epic',all,{durability:3,discipline:1},'#486a9e'),
 gear('gridline-unity','gridline','Unity Elite','cleats','legendary',all,{speed:3,stamina:2},'#395c96'),
 gear('velocity-start','velocity-forge','Startline','cleats','common',all,{speed:1},'#2da0b9'),
 gear('velocity-afterburn','velocity-forge','Afterburn','cleats','legendary',runners,{speed:3,stamina:2},'#19c7df'),
 gear('aegis-basic','aegis-athletics','Core Guard','protective-gear','common',all,{durability:1},'#718197'),
 gear('aegis-flex','aegis-athletics','Flex Guard','shoulder-pads','uncommon',all,{durability:2},'#8393ac'),
 gear('aegis-aegis','aegis-athletics','Aegis Prime','helmet','legendary',all,{durability:4,discipline:1},'#546584'),
 gear('apex-sleeve','apex-crown','Imperial Sleeve','wrist-arm','uncommon',all,{stamina:3,strength:1},'#d5b063'),
 gear('apex-command','apex-crown','Regent Grip','gloves','rare',['QB'],{throwAccuracy:4,awareness:1},'#e8c66f'),
 gear('apex-plate','apex-crown','Monarch Pads','shoulder-pads','epic',all,{durability:4,strength:2},'#c8a65c'),
 gear('apex-helmet','apex-crown','Emperor Shell','helmet','legendary',all,{durability:5,discipline:2},'#e5c173'),
 gear('pocketcraft-base','pocketcraft','Practice Grip','gloves','common',['WR','TE'],{catching:1},'#6859b5'),
 gear('pocketcraft-route','pocketcraft','Route Sleeve','wrist-arm','uncommon',['WR','TE'],{routes:2},'#7861c4'),
 gear('pocketcraft-signal','pocketcraft','Signal Master','visor','legendary',['QB'],{awareness:3,throwAccuracy:2},'#493195'),
 gear('stonewall-base','stonewall','Foundry Pads','shoulder-pads','common',all,{strength:1},'#92593c'),
 gear('stonewall-siege','stonewall','Siege Cleats','cleats','epic',['OL'],{footwork:3,strength:1},'#ba7550'),
 gear('stonewall-colossus','stonewall','Colossus Pads','shoulder-pads','legendary',['DL'],{blockShedding:3,strength:2},'#9e4c30'),
 gear('arcstrike-base','arcstrike','First Contact','cleats','common',kickers,{kickPower:1},'#7baf4a'),
 gear('arcstrike-focus','arcstrike','Focus Visor','visor','uncommon',kickers,{composure:2},'#83bd52'),
 gear('arcstrike-control','arcstrike','Control Pro','cleats','rare',kickers,{consistency:2,kickPower:1},'#8cc44e')
];
export const MAX_GEAR_BONUS_PER_ATTRIBUTE=6;
export const MAX_GEAR_BONUS_TOTAL=18;
export function gearById(id:string){return GEAR_CATALOG.find(g=>g.id===id);}
export function canEquip(g:Gear,position:Position,level:number){return Number.isInteger(level)&&level>=g.minLevel&&level<=100&&g.positions.includes(position);}
export function validGear(g:Gear){
 if(!MANUFACTURERS.some(b=>b.id===g.manufacturer)||!EQUIPMENT_SLOTS.includes(g.slot)||!RARITIES.includes(g.rarity)||!Number.isSafeInteger(g.priceCents)||g.priceCents<=0||g.minLevel!==levelGate[g.rarity]||!g.positions.length)return false;
 const universal=['stamina','discipline','durability','confidence','intelligence','strength','speed'];
 const brand=MANUFACTURERS.find(b=>b.id===g.manufacturer)!;
 return g.positions.every(p=>positions.includes(p)&&Object.keys(g.bonuses).every(k=>universal.includes(k)||(positionAttributes[p] as readonly string[]).includes(k)))&&Object.values(g.bonuses).every(n=>Number.isInteger(n)&&n>0)&&Object.values(g.bonuses).reduce((s,n)=>s+n,0)<=gearStatBudget(g.rarity,brand.tier);
}
export type GearLoadout=Partial<Record<EquipmentSlot,string>>;
export function equipmentBonuses(loadout:GearLoadout,owned:readonly string[],position:Position,level:number):Record<string,number>{
 const result:Record<string,number>={};let total=0;
 for(const slot of EQUIPMENT_SLOTS){
  const id=loadout[slot];if(!id)continue;
  const g=gearById(id);if(!g||g.slot!==slot||!owned.includes(id)||!canEquip(g,position,level))throw Error('INVALID_EQUIPMENT');
  for(const [attribute,n] of Object.entries(g.bonuses)){
   const add=Math.min(n,MAX_GEAR_BONUS_PER_ATTRIBUTE-(result[attribute]??0),MAX_GEAR_BONUS_TOTAL-total);
   if(add>0){result[attribute]=(result[attribute]??0)+add;total+=add;}
  }
 }
 return result;
}

 // A roster capture contains only the equipped IDs, verified against inventory
 // by the database FK. Reject unrecognized keys and malformed snapshots.
export function frozenGear(value:unknown,position:Position,level:number):GearLoadout{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID_EQUIPMENT');
 const entries=Object.entries(value);
 if(entries.length>EQUIPMENT_SLOTS.length||entries.some(([slot,id])=>!EQUIPMENT_SLOTS.includes(slot as EquipmentSlot)||typeof id!=='string'||!id))throw Error('INVALID_EQUIPMENT');
 const loadout=Object.fromEntries(entries) as GearLoadout;
 equipmentBonuses(loadout,entries.map(([,id])=>id as string),position,level);
 return loadout;
}
export function effectiveGearAttributes(base:Readonly<Record<string,number>>,loadout:GearLoadout,position:Position,level:number){
 const bonuses=equipmentBonuses(loadout,Object.values(loadout),position,level);
 const attrs={...base};
 for(const [key,n] of Object.entries(bonuses)){
  if(!Object.hasOwn(attrs,key))throw Error('INVALID_EQUIPMENT_ATTRIBUTE');
  attrs[key]=Math.min(100,attrs[key]+n);
 }
 return attrs;
}
export type GearAppearance=Partial<Record<EquipmentSlot,string>>&{skinTone?:string;brands?:Partial<Record<EquipmentSlot,ManufacturerId>>};
export function gearAppearance(loadout:GearLoadout):GearAppearance{
 const appearance:GearAppearance={},brands:NonNullable<GearAppearance['brands']>={};
 for(const slot of EQUIPMENT_SLOTS){
  const id=loadout[slot],g=id?gearById(id):undefined;
  if(g&&g.slot===slot){appearance[slot]=g.color;brands[slot]=g.manufacturer;}
 }
 if(Object.keys(brands).length)appearance.brands=brands;
 return appearance;
}

// AI-only equipment policy. Rating is a roster rating, not earned human XP.
// Budget is a virtual equipment allowance, not a wallet debit or sponsor grant.
// No random match-dependent rolls: identical inputs produce identical equipment.
export function aiEquipmentLevel(rating:number):number{
 if(!Number.isInteger(rating)||rating<0||rating>100)throw Error('INVALID_AI_RATING');
 return rating<55?1:rating<65?5:rating<78?15:rating<90?35:60;
}
export function selectAiEquipment(position:Position,rating:number,budgetCents:number):GearLoadout{
 if(!positions.includes(position)||!Number.isSafeInteger(budgetCents)||budgetCents<0)throw Error('INVALID_AI_EQUIPMENT');
 const level=aiEquipmentLevel(rating);
 const result:GearLoadout={};let remaining=budgetCents;
 const score=(g:Gear)=>Object.entries(g.bonuses).reduce((s,[k,n])=>s+n*((positionAttributes[position] as readonly string[]).includes(k)?2:1),0);
 // Allocate performance upgrades first; fill cosmetic slots only with remaining funds.
 const candidates=GEAR_CATALOG.filter(g=>canEquip(g,position,level)).sort((a,b)=>score(b)-score(a)||a.priceCents-b.priceCents||a.id.localeCompare(b.id));
 for(const g of candidates){
  if(result[g.slot]||g.priceCents>remaining)continue;
  result[g.slot]=g.id;remaining-=g.priceCents;
 }
 return result;
}

// Provisional non-cash AI equipment allowance. No economic debit or sponsor contract.
// Freeze the resulting ratings and appearance when the trusted career session is created.
export function aiEquipmentAllowance(rating:number){
 const level=aiEquipmentLevel(Math.floor(rating));
 return level===1?75000:level===5?150000:level===15?300000:level===35?650000:1400000;
}
export function aiMatchGear(position:Position,rating:number,sponsorGearId?:unknown,ownedGear?:unknown){
 const level=aiEquipmentLevel(Math.floor(rating));
 const loadout=selectAiEquipment(position,Math.floor(rating),aiEquipmentAllowance(rating));
 // Personal ownership replaces the provisional allowance per occupied slot; active team loans take precedence.
 if(ownedGear!=null)Object.assign(loadout,frozenGear(ownedGear,position,level));
 if(sponsorGearId!=null){
  if(typeof sponsorGearId!=='string')throw Error('INVALID_AI_SPONSOR_GEAR');
  const item=gearById(sponsorGearId);
  if(!item||!canEquip(item,position,level))throw Error('INVALID_AI_SPONSOR_GEAR');
  loadout[item.slot]=item.id;
 }
 const bonuses=equipmentBonuses(loadout,Object.values(loadout),position,level);
 return {loadout,bonuses,appearance:gearAppearance(loadout)};
}

// Pure planning for sponsor-funded AI issues. The caller must authorize and debit
// actual sponsor funds atomically before persisting any plan. No ownership mutation.
export type AiSponsorCandidate={slot:number;position:Position;rating:number;depth:number};
export function planAiSponsorGear(brand:ManufacturerId,allowedIds:readonly string[],candidates:readonly AiSponsorCandidate[],availableCents:number,remainingIssues:number){
 if(!MANUFACTURERS.some(m=>m.id===brand)||!Number.isSafeInteger(availableCents)||availableCents<0||!Number.isSafeInteger(remainingIssues)||remainingIssues<0||remainingIssues>32)throw Error('INVALID_AI_SPONSOR_PLAN');
 if(new Set(candidates.map(p=>p.slot)).size!==candidates.length||candidates.some(p=>!Number.isInteger(p.slot)||p.slot<1||p.slot>53||!positions.includes(p.position)||!Number.isFinite(p.rating)||p.rating<1||p.rating>100||!Number.isInteger(p.depth)||p.depth<1||p.depth>53))throw Error('INVALID_AI_SPONSOR_ROSTER');
 let remaining=availableCents;
 const issues:{slot:number;gearId:string;valueCents:number}[]=[];
 for(const p of [...candidates].sort((a,b)=>a.depth-b.depth||b.rating-a.rating||a.slot-b.slot)){
  if(issues.length>=remainingIssues)break;
  const level=aiEquipmentLevel(Math.floor(p.rating)),base=aiMatchGear(p.position,p.rating).loadout;
  const value=(g:Gear|undefined)=>g?Object.entries(g.bonuses).reduce((sum,[k,n])=>sum+n*((positionAttributes[p.position] as readonly string[]).includes(k)?2:1),0):0;
  const eligible=GEAR_CATALOG.filter(g=>g.manufacturer===brand&&allowedIds.includes(g.id)&&canEquip(g,p.position,level)&&g.priceCents<=remaining&&value(g)>value(gearById(base[g.slot]??''))).sort((a,b)=>(value(b)-value(gearById(base[b.slot]??'')))-(value(a)-value(gearById(base[a.slot]??'')))||a.priceCents-b.priceCents||a.id.localeCompare(b.id));
  const item=eligible[0];if(!item)continue;
  issues.push({slot:p.slot,gearId:item.id,valueCents:item.priceCents});remaining-=item.priceCents;
 }
 return {issues,totalCents:availableCents-remaining,remainingCents:remaining};
}
