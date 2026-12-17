export type PersonalAsset={id:string;name:string;nameFr:string;paidCents:number;purchasedAt:string;comfort:number;prestige:number;stability?:number};
export type PersonalAssets={vehicles:PersonalAsset[];properties:PersonalAsset[];primaryVehicle:string|null;primaryResidence:string|null;revision:number};
function validAsset(x:unknown):x is PersonalAsset{
 if(!x||typeof x!=='object')return false;
 const a=x as PersonalAsset;
 return typeof a.id==='string'&&!!a.id&&typeof a.name==='string'&&typeof a.nameFr==='string'&&Number.isSafeInteger(a.paidCents)&&a.paidCents>=0&&typeof a.purchasedAt==='string'&&Number.isFinite(Date.parse(a.purchasedAt))&&[a.comfort,a.prestige].every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&(a.stability===undefined||Number.isInteger(a.stability)&&a.stability>=0&&a.stability<=10);
}
export function validPersonalAssets(v:unknown):v is PersonalAssets{
 if(!v||typeof v!=='object')return false;
 const s=v as PersonalAssets;
 return Array.isArray(s.vehicles)&&Array.isArray(s.properties)&&s.vehicles.every(validAsset)&&s.properties.every(a=>validAsset(a)&&a.stability!==undefined)&&new Set(s.vehicles.map(a=>a.id)).size===s.vehicles.length&&new Set(s.properties.map(a=>a.id)).size===s.properties.length&&Number.isSafeInteger(s.revision)&&s.revision>=0&&(s.primaryVehicle===null||s.vehicles.some(a=>a.id===s.primaryVehicle))&&(s.primaryResidence===null||s.properties.some(a=>a.id===s.primaryResidence));
}
export function activeAssets(s:PersonalAssets){
 if(!validPersonalAssets(s))throw Error('INVALID_ASSETS');
 return {vehicle:s.vehicles.find(v=>v.id===s.primaryVehicle)??null,residence:s.properties.find(p=>p.id===s.primaryResidence)??null};
}
export function selectAssets(s:PersonalAssets,vehicle:string|null,residence:string|null,revision:number):PersonalAssets{
 if(!validPersonalAssets(s))throw Error('INVALID_ASSETS');
 if(s.primaryVehicle===vehicle&&s.primaryResidence===residence)return s;
 if(revision!==s.revision)throw Error('STALE_LIFESTYLE');
 const next={...s,primaryVehicle:vehicle,primaryResidence:residence,revision:s.revision+1};
 if(!validPersonalAssets(next))throw Error('ASSET_NOT_OWNED');
 return next;
}
