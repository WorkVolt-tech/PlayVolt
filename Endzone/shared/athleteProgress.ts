// Shared, pure progression rules. No browser or network writes; callers must authorize grants.
export const LEVEL_CAP=100;
export const ATTRIBUTE_POINTS_PER_LEVEL=5;
export const SKILL_POINTS_PER_LEVEL=2;
export const SPECIALIZATION_LEVELS=[15,35,60] as const;
export const positions=['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P'] as const;
export type Position=typeof positions[number];
const universal=['stamina','discipline','durability','confidence','intelligence','strength','speed'] as const;
export const positionAttributes={
 QB:['throwPower','throwAccuracy','awareness','acceleration'],
 RB:['agility','acceleration','ballSecurity','elusiveness'],
 FB:['blocking','power','ballSecurity','acceleration'],
 WR:['catching','routes','jumping','acceleration'],
 TE:['catching','blocking','routes','jumping'],
 OL:['passBlocking','runBlocking','footwork','awareness'],
 DL:['passRush','blockShedding','tackling','acceleration'],
 LB:['tackling','reaction','pursuit','coverage'],
 CB:['coverage','agility','interception','reaction'],
 S:['awareness','coverage','tackling','reaction'],
 K:['kickPower','kickAccuracy','composure','consistency'],
 P:['kickPower','placement','consistency','composure']
} as const satisfies Record<Position,readonly string[]>;
export type AthleteProgress={position:Position;xp:number;level:number;attributePoints:number;skillPoints:number;attributes:Record<string,number>};
export function xpForLevel(level:number):number{
 if(!Number.isInteger(level)||level<1||level>LEVEL_CAP)throw Error('INVALID_LEVEL');
 const n=level-1;return 100*n+25*n*(n-1);
}
export function levelForXP(xp:number):number{
 if(!Number.isSafeInteger(xp)||xp<0)throw Error('INVALID_XP');
 let lo=1,hi=LEVEL_CAP;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(xpForLevel(mid)<=xp)lo=mid;else hi=mid-1;}return lo;
}
export function createProgress(position:Position):AthleteProgress{
 if(!positions.includes(position))throw Error('INVALID_POSITION');
 // Same 11 attributes and budget per position. Position-specific strengths emerge through allocation.
 const attributes=Object.fromEntries([...universal,...positionAttributes[position]].map(k=>[k,50]));
 return {position,xp:0,level:1,attributePoints:20,skillPoints:0,attributes};
}
export function grantXP(p:AthleteProgress,amount:number):AthleteProgress{
 if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(p.xp+amount)||p.level!==levelForXP(p.xp))throw Error('INVALID_XP');
 const xp=Math.min(xpForLevel(LEVEL_CAP),p.xp+amount),level=levelForXP(xp),levels=level-p.level;
 return {...p,xp,level,attributePoints:p.attributePoints+levels*ATTRIBUTE_POINTS_PER_LEVEL,skillPoints:p.skillPoints+levels*SKILL_POINTS_PER_LEVEL};
}
export function attributeCap(position:Position,key:string):number{
 if((positionAttributes[position] as readonly string[]).includes(key))return 100;
 if((universal as readonly string[]).includes(key))return 95;
 throw Error('INVALID_ATTRIBUTE');
}
export function spendAttributes(p:AthleteProgress,allocation:Record<string,number>):AthleteProgress{
 const attributes={...p.attributes};let total=0;
 for(const [key,n] of Object.entries(allocation)){
  if(!Object.hasOwn(attributes,key)||!Number.isSafeInteger(n)||n<=0)throw Error('INVALID_ALLOCATION');
  if(attributes[key]+n>attributeCap(p.position,key))throw Error('ATTRIBUTE_CAP');
  total+=n;if(!Number.isSafeInteger(total)||total>p.attributePoints)throw Error('INSUFFICIENT_POINTS');
  attributes[key]+=n;
 }
 if(total===0)throw Error('INVALID_ALLOCATION');
 return {...p,attributes,attributePoints:p.attributePoints-total};
}
export function specializationStages(p:AthleteProgress){return SPECIALIZATION_LEVELS.filter(level=>p.level>=level);}
