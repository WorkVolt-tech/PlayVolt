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
 {id:'apex-crown',name:'Apex Crown',tier:'luxury',focus:'Elite design and prestige'},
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
 gear('apex-visor','apex-crown','Crown Mirror','visor','legendary',all,{},'#dbaf57'),
 gear('apex-jersey','apex-crown','Royal Edition','jersey','common',all,{},'#e1c16e'),
 gear('apex-cleats','apex-crown','Sovereign','cleats','legendary',all,{speed:3,stamina:2},'#edcc79'),
 gear('pocketcraft-grip','pocketcraft','Sure Catch','gloves','rare',hands.filter(p=>p!=='RB'),{catching:3},'#7b69db'),
 gear('pocketcraft-qb','pocketcraft','Precision Grip','gloves','rare',['QB'],{throwAccuracy:3},'#6647b5'),
 gear('pocketcraft-elite','pocketcraft','Command Visor','visor','epic',['QB'],{awareness:4},'#342563'),
 gear('stonewall-ol','stonewall','Anchor Gloves','gloves','rare',['OL'],{passBlocking:2,runBlocking:1},'#ac6443'),
 gear('stonewall-dl','stonewall','Breaker Gloves','gloves','rare',['DL'],{blockShedding:3},'#b45336'),
 gear('stonewall-pads','stonewall','Fortress Pads','shoulder-pads','uncommon',trench,{strength:2},'#8b5e42'),
 gear('arcstrike-cleats','arcstrike','Vector Strike','cleats','epic',kickers,{kickPower:2,consistency:2},'#8dca53'),
 gear('arcstrike-k','arcstrike','True Aim','cleats','legendary',['K'],{kickAccuracy:3,kickPower:2},'#99d859'),
 gear('arcstrike-p','arcstrike','Pin Drop','cleats','legendary',['P'],{placement:3,kickPower:2},'#9edb56')
];
export const MAX_GEAR_BONUS_PER_ATTRIBUTE=6;
export const MAX_GEAR_BONUS_TOTAL=18;
export function gearById(id:string){return GEAR_CATALOG.find(g=>g.id===id);}
export function canEquip(g:Gear,position:Position,level:number){return Number.isInteger(level)&&level>=g.minLevel&&level<=100&&g.positions.includes(position);}
export function validGear(g:Gear){
 if(!MANUFACTURERS.some(b=>b.id===g.manufacturer)||!EQUIPMENT_SLOTS.includes(g.slot)||!RARITIES.includes(g.rarity)||!Number.isSafeInteger(g.priceCents)||g.priceCents<=0||g.minLevel!==levelGate[g.rarity]||!g.positions.length)return false;
 const universal=['stamina','discipline','durability','confidence','intelligence','strength','speed'];
 return g.positions.every(p=>positions.includes(p)&&Object.keys(g.bonuses).every(k=>universal.includes(k)||(positionAttributes[p] as readonly string[]).includes(k)))&&Object.values(g.bonuses).every(n=>Number.isInteger(n)&&n>0)&&Object.values(g.bonuses).reduce((s,n)=>s+n,0)<=caps[g.rarity];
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
