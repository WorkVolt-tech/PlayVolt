import {activeAssets,type PersonalAssets} from './personalAssets';
// Lifestyle preference is separate from football talent and permanent earned attributes.
export const PERSONALITIES=['ambitious','humble','flashy','family-oriented','workaholic','materialistic'] as const;
export type Personality=typeof PERSONALITIES[number];
export type LifestyleInputs={vehicleComfort:number;vehiclePrestige:number;homeComfort:number;homePrestige:number;homeStability:number};
export type LifestyleMood={happiness:number;confidence:number;ego:number;stress:number;ambition:number;satisfaction:number};
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));
const weights:Record<Personality,readonly [number,number,number,number]>={ambitious:[1,2,1,1],humble:[2,0,2,0],flashy:[0,3,0,3],'family-oriented':[2,0,3,0],workaholic:[1,0,1,0],materialistic:[1,3,1,2]};
export function validLifestyleInputs(v:unknown):v is LifestyleInputs{
 if(!v||typeof v!=='object')return false;
 const x=v as LifestyleInputs;
 return [x.vehicleComfort,x.vehiclePrestige,x.homeComfort,x.homePrestige,x.homeStability].every(n=>Number.isInteger(n)&&n>=0&&n<=10);
}
export function lifestyleInputs(s:PersonalAssets):LifestyleInputs{
 const {vehicle,residence}=activeAssets(s);
 return {vehicleComfort:vehicle?.comfort??0,vehiclePrestige:vehicle?.prestige??0,homeComfort:residence?.comfort??0,homePrestige:residence?.prestige??0,homeStability:residence?.stability??0};
}
export function lifestyleMood(personality:Personality,x:LifestyleInputs):LifestyleMood{
 if(!PERSONALITIES.includes(personality)||!validLifestyleInputs(x))throw Error('INVALID_LIFESTYLE');
 const [comfort,prestige,stability,ego]=weights[personality];
 const c=(x.vehicleComfort+x.homeComfort)/2,p=(x.vehiclePrestige+x.homePrestige)/2,s=x.homeStability;
 const satisfaction=Math.min(24,Math.round((comfort*c+prestige*p+stability*s)/3));
 return {happiness:clamp(50+satisfaction),confidence:clamp(50+Math.min(12,Math.round((c+p)/2))),ego:clamp(30+Math.min(25,Math.round(ego*p))),stress:clamp(50-Math.min(18,Math.round((c+s)/2))),ambition:clamp(personality==='ambitious'||personality==='workaholic'?70:personality==='materialistic'?65:50),satisfaction:clamp(50+satisfaction)};
}
export function lifestyleBehavior(m:LifestyleMood){
 if(![m.happiness,m.confidence,m.ego,m.stress,m.ambition,m.satisfaction].every(n=>Number.isInteger(n)&&n>=0&&n<=100))throw Error('INVALID_MOOD');
 // Small match-local adjustments only, to be used by trusted match initialization.
 return {composure:Math.min(3,Math.max(0,Math.floor((50-m.stress)/5))),confidence:Math.min(3,Math.max(0,Math.floor((m.confidence-50)/4))),egoPressure:Math.min(3,Math.max(0,Math.floor((m.ego-30)/8)))};
}
