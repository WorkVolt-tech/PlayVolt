import {aiEquipmentLevel} from './equipment';
import {VEHICLES} from './vehicles';
import {PROPERTIES} from './properties';
export const LIFESTYLE_PROGRAMS=[
 {
  "brand": "motori",
  "name": "Motori",
  "kind": "vehicle",
  "giftId": "motori-city",
  "minLevel": 5,
  "minMatches": 3,
  "days": 30,
  "cashCents": 100000,
  "budgetCents": 100000000
 },
 {
  "brand": "ridgeway",
  "name": "Ridgeway",
  "kind": "vehicle",
  "giftId": "ridgeway-trail",
  "minLevel": 15,
  "minMatches": 8,
  "days": 60,
  "cashCents": 500000,
  "budgetCents": 300000000
 },
 {
  "brand": "cedar-living",
  "name": "Cedar Living",
  "kind": "property",
  "giftId": "cedar-studio",
  "minLevel": 20,
  "minMatches": 12,
  "days": 60,
  "cashCents": 750000,
  "budgetCents": 400000000
 },
 {
  "brand": "veloce",
  "name": "Veloce",
  "kind": "vehicle",
  "giftId": "veloce-r6",
  "minLevel": 35,
  "minMatches": 20,
  "days": 90,
  "cashCents": 1500000,
  "budgetCents": 800000000
 },
 {
  "brand": "skyline-properties",
  "name": "Skyline Properties",
  "kind": "property",
  "giftId": "skyline-penthouse",
  "minLevel": 60,
  "minMatches": 40,
  "days": 90,
  "cashCents": 4000000,
  "budgetCents": 3000000000
 },
 {
  "brand": "sterling",
  "name": "Sterling",
  "kind": "vehicle",
  "giftId": "sterling-sovereign",
  "minLevel": 60,
  "minMatches": 40,
  "days": 90,
  "cashCents": 3500000,
  "budgetCents": 2000000000
 }
] as const;
export function lifestyleOffers(level:number,matches:number,active:boolean,ownedVehicles:readonly string[],ownedProperties:readonly string[],budgets:Readonly<Record<string,number>>){
 if(!Number.isInteger(level)||level<1||level>100||!Number.isSafeInteger(matches)||matches<0)throw Error('INVALID_SPONSOR_PROFILE');
 return LIFESTYLE_PROGRAMS.map(p=>{const gift=(p.kind==='vehicle'?VEHICLES:PROPERTIES).find(x=>x.id===p.giftId)!;const remaining=budgets[p.brand]??0;const owned=(p.kind==='vehicle'?ownedVehicles:ownedProperties).includes(gift.id);const giftId=!owned&&remaining>=p.cashCents+gift.priceCents?gift.id:null;return {...p,giftId,giftValueCents:giftId?gift.priceCents:0,eligible:!active&&level>=p.minLevel&&matches>=p.minMatches&&remaining>=p.cashCents};});
}

export function aiLifestyleOffers(rating:number,matches:number,active:boolean,ownedVehicles:readonly string[],ownedProperties:readonly string[],budgets:Readonly<Record<string,number>>){
 return lifestyleOffers(aiEquipmentLevel(rating),matches,active,ownedVehicles,ownedProperties,budgets);
}
