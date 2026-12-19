// Pure P08 career rules; only an authorized server settlement may persist grants.
export const COACH_LEVEL_CAP=100;
export const COACH_ATTRIBUTES=['offensiveIntelligence','defensiveIntelligence','negotiation','leadership','finance','development','scouting','adaptability'] as const;
export type CoachAttribute=typeof COACH_ATTRIBUTES[number];
export const SKILL_TREES={
 offense:['Play Architect','Audible Master','Route Genius','Clock Commander','Offensive Vision','Unpredictable'],
 defense:['Blitz Master','Defensive Reader','Coverage Architect','Iron Defense','Counter Strategist','Goal Line Guardian'],
 finance:['Budget Planner','Salary Architect','Business Mind','Investment Expert','Contract Specialist','Financial Empire'],
 recruitment:['Talent Spotter','Potential Reader','Negotiator','Hidden Gem','International Scout','Draft Master'],
 development:['Training Specialist','Rookie Developer','Recovery Expert','Position Mentor','Skill Instructor','Superstar Maker'],
 leadership:['Motivator','Team Builder','Discipline Master','Pressure Manager','Locker Room Leader','Championship Mentality'],
 // People Management (Step 48): the owner-requested skills not already covered by leadership.
 people:['Authority','Anger Management','Mediator','Mental Preparation','Mentor','Culture Architect']
} as const;
export type Tree=keyof typeof SKILL_TREES;
export type Skill=typeof SKILL_TREES[Tree][number];
export const SPECIALIZATIONS={
 tactician:['Tactician','Master Strategist','Football Genius'],
 mentor:['Mentor','Talent Architect','Legend Maker'],
 executive:['Executive','Franchise Builder','Empire Builder']
} as const;
export type Path=keyof typeof SPECIALIZATIONS;
export const SPECIALIZATION_LEVELS=[15,35,60] as const;
const skillLevels=[1,5,10,15,25,35] as const;
export const COACH_MILESTONES=[
 [1,25,32],[10,40,36],[20,60,40],[30,85,44],[40,110,48],[50,140,53],
 [60,175,53],[70,210,53],[80,250,53],[90,300,53],[100,350,53]
] as const;
export const STARTING_BALANCE_CENTS=100_000_000_00;
const MILLION_CENTS=100_000_000;
export type CoachProgress={xp:number;level:number;attributePoints:number;skillPoints:number;attributes:Record<CoachAttribute,number>;skills:Partial<Record<Skill,number>>;specialization?:Path;specializationRank:0|1|2|3};
export type FranchiseProgress={xp:number;level:number};
function checkLevel(level:number){if(!Number.isInteger(level)||level<1||level>100)throw Error('INVALID_LEVEL');}
function checkXP(xp:number){if(!Number.isSafeInteger(xp)||xp<0)throw Error('INVALID_XP');}
export function coachXPForLevel(level:number){checkLevel(level);const n=level-1;return 250*n+60*n*(n-1);}
export function franchiseXPForLevel(level:number){checkLevel(level);const n=level-1;return 500*n+100*n*(n-1);}
function levelForXP(xp:number,curve:(level:number)=>number){checkXP(xp);let lo=1,hi=100;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(curve(mid)<=xp)lo=mid;else hi=mid-1;}return lo;}
export function createCoach():CoachProgress{return {xp:0,level:1,attributePoints:20,skillPoints:0,attributes:Object.fromEntries(COACH_ATTRIBUTES.map(a=>[a,50])) as Record<CoachAttribute,number>,skills:{},specializationRank:0};}
export function createFranchiseProgress():FranchiseProgress{return {xp:0,level:1};}
function nextXP(xp:number,level:number,amount:number,curve:(level:number)=>number){checkXP(xp);checkXP(amount);if(level!==levelForXP(xp,curve)||!Number.isSafeInteger(xp+amount))throw Error('INVALID_XP');const next=Math.min(xp+amount,curve(100));return {xp:next,level:levelForXP(next,curve)};}
export function grantCoachXP(p:CoachProgress,amount:number):CoachProgress{const next=nextXP(p.xp,p.level,amount,coachXPForLevel),gained=next.level-p.level;return {...p,...next,attributePoints:p.attributePoints+gained*5,skillPoints:p.skillPoints+gained*2};}
export function grantFranchiseXP(p:FranchiseProgress,amount:number):FranchiseProgress{return nextXP(p.xp,p.level,amount,franchiseXPForLevel);}
export function allocateCoachAttributes(p:CoachProgress,allocation:Partial<Record<CoachAttribute,number>>):CoachProgress{
 const attributes={...p.attributes};let total=0;
 for(const [key,n] of Object.entries(allocation)){if(!COACH_ATTRIBUTES.includes(key as CoachAttribute)||!Number.isSafeInteger(n)||n<=0)throw Error('INVALID_ALLOCATION');const k=key as CoachAttribute;if(attributes[k]+n>100)throw Error('ATTRIBUTE_CAP');total+=n;if(!Number.isSafeInteger(total)||total>p.attributePoints)throw Error('INSUFFICIENT_POINTS');attributes[k]+=n;}
 if(!total)throw Error('INVALID_ALLOCATION');return {...p,attributes,attributePoints:p.attributePoints-total};
}
export function skillDefinition(skill:Skill){
 for(const [tree,names] of Object.entries(SKILL_TREES)){const index=(names as readonly string[]).indexOf(skill);if(index>=0)return {tree:tree as Tree,level:skillLevels[index],maxRank:skill==='Salary Architect'?10:3,previous:index>0?names[index-1]:undefined};}
 throw Error('INVALID_SKILL');
}
export function unlockCoachSkill(p:CoachProgress,skill:Skill):CoachProgress{
 const d=skillDefinition(skill),rank=p.skills[skill]??0;
 if(p.level<d.level||d.previous&&!(p.skills[d.previous]??0))throw Error('SKILL_LOCKED');
 if(rank>=d.maxRank)throw Error('SKILL_CAP');if(p.skillPoints<1)throw Error('INSUFFICIENT_POINTS');
 return {...p,skills:{...p.skills,[skill]:rank+1},skillPoints:p.skillPoints-1};
}
export function specializeCoach(p:CoachProgress,path:Path):CoachProgress{
 if(!Object.hasOwn(SPECIALIZATIONS,path)||p.specialization&&p.specialization!==path)throw Error('INVALID_PATH');
 if(p.specializationRank===3)throw Error('SPECIALIZATION_LOCKED');
 if(p.level<SPECIALIZATION_LEVELS[p.specializationRank])throw Error('SPECIALIZATION_LOCKED');
 return {...p,specialization:path,specializationRank:(p.specializationRank+1) as 1|2|3};
}
export function franchiseLimits(level:number,salaryArchitectRank=0,leagueCapCents?:number){
 checkLevel(level);if(!Number.isInteger(salaryArchitectRank)||salaryArchitectRank<0||salaryArchitectRank>10)throw Error('INVALID_RANK');
 if(leagueCapCents!==undefined&&(!Number.isSafeInteger(leagueCapCents)||leagueCapCents<0))throw Error('INVALID_LEAGUE_CAP');
 const current=[...COACH_MILESTONES].reverse().find(m=>m[0]<=level)!;
 const next=COACH_MILESTONES.find(m=>m[0]>level);
 const baseCapCents=current[1]*MILLION_CENTS,adjustedCapCents=baseCapCents*(100+2*salaryArchitectRank)/100;
 return {baseCapCents,adjustedCapCents,effectiveCapCents:Math.min(adjustedCapCents,leagueCapCents??adjustedCapCents),rosterLimit:current[2],next:next?{level:next[0],capCents:next[1]*MILLION_CENTS,rosterLimit:next[2]}:null};
}
