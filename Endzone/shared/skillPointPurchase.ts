import {availableSkills,type AthleteBuild} from './athleteSkills';
import {economyDelta,type AthleteBalances} from './athleteEconomy';
export const DEFAULT_SKILL_POINT_CREDITS=50;
export function skillPurchaseCapacity(p:Pick<AthleteBuild,'position'|'level'|'skills'|'skillPoints'>){
 return Math.min(5,Math.max(0,availableSkills(p.position).filter(s=>s.level<=p.level).reduce((n,s)=>n+Math.max(0,s.maxRank-(p.skills[s.name]??0)),0)-p.skillPoints));
}
export function buySkillPoints(p:AthleteBuild,b:AthleteBalances,points:number,price:number){
 if(!Number.isSafeInteger(points)||points<1||points>skillPurchaseCapacity(p)||!Number.isSafeInteger(price)||price<1||price>1000000)throw Error('INVALID_SKILL_PURCHASE');
 return {progress:{...p,skillPoints:p.skillPoints+points},balance:economyDelta('skill_points',b,0,-points*price)};
}
