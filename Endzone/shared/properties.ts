import {economyDelta,type AthleteBalances} from './athleteEconomy';
// Fictional property listings; provisional balancing. Scores are descriptive until lifestyle integration.
export type Property={id:string;name:string;nameFr:string;tier:'budget'|'standard'|'premium'|'luxury';body:'apartment'|'condo'|'house'|'penthouse'|'mansion';priceCents:number;comfort:number;prestige:number;stability:number};
export const PROPERTIES=[
 {
  "id": "cedar-studio",
  "name": "Cedar Studio",
  "nameFr": "Studio Cedar",
  "tier": "budget",
  "body": "apartment",
  "priceCents": 4500000,
  "comfort": 2,
  "prestige": 1,
  "stability": 2
 },
 {
  "id": "cedar-flat",
  "name": "Cedar Apartment",
  "nameFr": "Appartement Cedar",
  "tier": "standard",
  "body": "apartment",
  "priceCents": 9500000,
  "comfort": 4,
  "prestige": 2,
  "stability": 4
 },
 {
  "id": "harbor-condo",
  "name": "Harbor Condo",
  "nameFr": "Condo Harbor",
  "tier": "standard",
  "body": "condo",
  "priceCents": 18000000,
  "comfort": 5,
  "prestige": 4,
  "stability": 5
 },
 {
  "id": "maple-house",
  "name": "Maple Family House",
  "nameFr": "Maison familiale Maple",
  "tier": "premium",
  "body": "house",
  "priceCents": 32000000,
  "comfort": 8,
  "prestige": 4,
  "stability": 8
 },
 {
  "id": "skyline-penthouse",
  "name": "Skyline Penthouse",
  "nameFr": "Penthouse Skyline",
  "tier": "luxury",
  "body": "penthouse",
  "priceCents": 85000000,
  "comfort": 8,
  "prestige": 9,
  "stability": 6
 },
 {
  "id": "crest-estate",
  "name": "Crest Mansion",
  "nameFr": "Manoir Crest",
  "tier": "luxury",
  "body": "mansion",
  "priceCents": 240000000,
  "comfort": 10,
  "prestige": 10,
  "stability": 9
 }
] as const satisfies readonly Property[];
export function buyProperty(b:AthleteBalances,owned:readonly string[],id:string,expectedPrice:number){
 const property=PROPERTIES.find(p=>p.id===id);
 if(!property||property.priceCents!==expectedPrice)throw Error('PROPERTY_PRICE_CHANGED');
 if(owned.includes(id))throw Error('ALREADY_OWNED');
 return {balance:economyDelta('lifestyle',b,-property.priceCents,0),owned:[...owned,id]};
}
