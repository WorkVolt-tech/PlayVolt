import {ROOKIE_AGE_MIN,ROOKIE_AGE_MAX} from './athleteHealth';
export const DEFAULT_ROOKIE_AGE=22;
export const ROOKIE_AGES=Array.from({length:ROOKIE_AGE_MAX-ROOKIE_AGE_MIN+1},(_,i)=>ROOKIE_AGE_MIN+i);
export function validRookieAge(age:unknown):age is number{return typeof age==='number'&&Number.isSafeInteger(age)&&age>=ROOKIE_AGE_MIN&&age<=ROOKIE_AGE_MAX;}
export function supportsRookieAgeOptions(value:unknown):boolean{
 if(!value||typeof value!=='object')return false;
 const p=value as Record<string,unknown>;
 return p.minAge===ROOKIE_AGE_MIN&&p.maxAge===ROOKIE_AGE_MAX&&p.defaultAge===DEFAULT_ROOKIE_AGE;
}
