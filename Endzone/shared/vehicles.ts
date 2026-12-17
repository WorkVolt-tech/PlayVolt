import {economyDelta,type AthleteBalances} from './athleteEconomy';
// Fictional vehicle models. Prices and lifestyle scores are provisional.
// Comfort and prestige describe assets; they do not directly modify football attributes.
export type Vehicle={id:string;brand:string;model:string;tier:'budget'|'standard'|'premium'|'luxury';body:'compact'|'sedan'|'suv'|'sports'|'supercar'|'luxury';priceCents:number;comfort:number;prestige:number};
export const VEHICLES=[
 {
  "id": "motori-city",
  "brand": "Motori",
  "model": "City",
  "tier": "budget",
  "body": "compact",
  "priceCents": 800000,
  "comfort": 2,
  "prestige": 1
 },
 {
  "id": "motori-touring",
  "brand": "Motori",
  "model": "Touring",
  "tier": "standard",
  "body": "sedan",
  "priceCents": 2200000,
  "comfort": 3,
  "prestige": 2
 },
 {
  "id": "ridgeway-trail",
  "brand": "Ridgeway",
  "model": "Trail",
  "tier": "standard",
  "body": "suv",
  "priceCents": 3800000,
  "comfort": 4,
  "prestige": 2
 },
 {
  "id": "veloce-r6",
  "brand": "Veloce",
  "model": "R6",
  "tier": "premium",
  "body": "sports",
  "priceCents": 7500000,
  "comfort": 3,
  "prestige": 5
 },
 {
  "id": "sterling-executive",
  "brand": "Sterling",
  "model": "Executive",
  "tier": "luxury",
  "body": "sedan",
  "priceCents": 12000000,
  "comfort": 5,
  "prestige": 5
 },
 {
  "id": "veloce-phantom",
  "brand": "Veloce",
  "model": "Phantom",
  "tier": "luxury",
  "body": "supercar",
  "priceCents": 28000000,
  "comfort": 3,
  "prestige": 8
 },
 {
  "id": "sterling-sovereign",
  "brand": "Sterling",
  "model": "Sovereign",
  "tier": "luxury",
  "body": "luxury",
  "priceCents": 45000000,
  "comfort": 6,
  "prestige": 9
 }
] as const satisfies readonly Vehicle[];
export function buyVehicle(b:AthleteBalances,owned:readonly string[],id:string,expectedPrice:number){
 const car=VEHICLES.find(v=>v.id===id);
 if(!car||car.priceCents!==expectedPrice)throw Error('VEHICLE_PRICE_CHANGED');
 if(owned.includes(id))throw Error('ALREADY_OWNED');
 return {balance:economyDelta('lifestyle',b,-car.priceCents,0),owned:[...owned,id]};
}
