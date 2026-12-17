import {type AthleteProgress,type Position,SPECIALIZATION_LEVELS} from './athleteProgress';
// Provisional catalog: unlock rules are authoritative; simulation effects must be integrated separately.
export const ATHLETE_PATHS={"QB":[["Field General","Play Reader","Mastermind"],["Gunslinger","Cannon Arm","Deadeye"],["Scrambler","Escape Artist","Dual Threat"]],"RB":[["Powerhouse","Contact King","Unstoppable Runner"],["Speedster","Acceleration Ace","Lightning Runner"],["Elusive Runner","Cutback Artist","Phantom Runner"]],"FB":[["Lead Blocker","Lane Maker","Pathfinder"],["Short-Yardage Tank","Goal-Line Hammer","Power Anchor"],["Utility Back","Multi-Tool","Backfield Maestro"]],"WR":[["Deep Threat","Vertical Specialist","Skybreaker"],["Route Master","Separation Artist","Route Maestro"],["Possession Receiver","Chain Mover","Sure-Hand Legend"]],"TE":[["Juggernaut","Contact Titan","Iron Receiver"],["Receiving Threat","Seam Specialist","Mismatch Master"],["Protector","Edge Guard","Fortress"]],"OL":[["Iron Wall","Pocket Anchor","Immovable Guard"],["Bulldozer","Lane Crusher","Trench Titan"],["Technician","Footwork Master","Line Maestro"]],"DL":[["Run Stopper","Gap Guardian","Run Fortress"],["Sack Hunter","Pocket Breaker","Pressure King"],["Power Rusher","Bull Rush Ace","Trench Destroyer"]],"LB":[["Enforcer","Impact Specialist","Defensive Hammer"],["Field Commander","Signal Reader","Defense Maestro"],["Coverage Specialist","Zone Reader","Middle Guardian"]],"CB":[["Shutdown Corner","Isolation Ace","Lockdown King"],["Ball Hawk","Turnover Hunter","Air Thief"],["Press Specialist","Release Denier","Boundary Sentinel"]],"S":[["Guardian","Deep Sentinel","Last Line"],["Hitman","Impact Safety","Box Titan"],["Interceptor","Flight Reader","Sky Sentinel"]],"K":[["Long Range","Distance Ace","Range Master"],["Precision","Target Specialist","Pinpoint"],["Clutch Kicker","Pressure Ace","Ice Veins"]],"P":[["Power Punter","Distance Specialist","Field Flipper"],["Placement Artist","Corner Specialist","Pin Master"],["Hang-Time Ace","Coverage Partner","Sky Punter"]]} as const satisfies Record<Position,readonly (readonly [string,string,string])[]>;
export const ATHLETE_SKILLS=[{"name":"Breakaway","positions":["RB","WR","CB","S"],"level":5,"condition":"Open field acceleration","counter":"Pursuit angle and stamina","maxRank":3},{"name":"Iron Grip","positions":["RB","FB","WR","TE"],"level":5,"condition":"Ball security during contact","counter":"Defender strip pressure","maxRank":3},{"name":"Eagle Eye","positions":["QB"],"level":5,"condition":"Read an open passing lane","counter":"Disguised coverage and pressure","maxRank":3},{"name":"Bulldozer","positions":["RB","FB","OL","DL"],"level":10,"condition":"Strength contest at contact","counter":"Leverage and tackling technique","maxRank":3},{"name":"Sticky Hands","positions":["WR","TE","RB","FB"],"level":10,"condition":"Contested catch window","counter":"Coverage and pass disruption","maxRank":3},{"name":"Pocket Escape","positions":["QB"],"level":10,"condition":"Evade pressure with space","counter":"Contain and pursuit","maxRank":3},{"name":"Lockdown","positions":["CB","S","LB"],"level":10,"condition":"Tight coverage on assigned receiver","counter":"Route separation and fatigue","maxRank":3},{"name":"Second Wind","positions":[],"level":15,"condition":"Low stamina recovery between plays","counter":"Recovery cooldown","maxRank":3},{"name":"Clutch Factor","positions":[],"level":25,"condition":"Late close-game composure","counter":"Opponent pressure and fatigue","maxRank":3},{"name":"Field Commander","positions":["QB","LB","S"],"level":25,"condition":"Pre-snap recognition","counter":"Disguise and audibles","maxRank":3},{"name":"Pass Protector","positions":["OL","TE","FB"],"level":5,"condition":"Pass-block leverage","counter":"Rush technique","maxRank":3},{"name":"Gap Crusher","positions":["DL","LB"],"level":5,"condition":"Shed a run block","counter":"Block strength and angle","maxRank":3},{"name":"Sure Tackle","positions":["DL","LB","CB","S"],"level":15,"condition":"Controlled tackle attempt","counter":"Runner evasion and momentum","maxRank":3},{"name":"Route Technician","positions":["WR","TE","RB"],"level":15,"condition":"Precise cut on a route","counter":"Defender reaction","maxRank":3},{"name":"Pinpoint Kick","positions":["K","P"],"level":5,"condition":"Accurate kick or punt placement","counter":"Wind and pressure","maxRank":3},{"name":"Leg Drive","positions":["K","P"],"level":10,"condition":"Kick power","counter":"Fatigue and conditions","maxRank":3},{"name":"Quick Release","positions":["QB"],"level":15,"condition":"Release under pressure","counter":"Pass rush and coverage","maxRank":3},{"name":"Recovery Step","positions":["OL","DL","LB","CB","S"],"level":15,"condition":"Recover after losing leverage","counter":"Opponent speed and stamina","maxRank":3}] as const;
export type AthleteSkill=typeof ATHLETE_SKILLS[number]['name'];
export type AthleteBuild=AthleteProgress&{skills:Partial<Record<AthleteSkill,number>>;specialization:number|null;specializationRank:0|1|2|3};
export function availableSkills(position:Position){return ATHLETE_SKILLS.filter(s=>!s.positions.length||(s.positions as readonly Position[]).includes(position));}
export function unlockAthleteSkill(p:AthleteBuild,name:AthleteSkill):AthleteBuild{
 const skill=availableSkills(p.position).find(s=>s.name===name);
 if(!skill||p.level<skill.level)throw Error('SKILL_LOCKED');
 const rank=p.skills[name]??0;
 if(rank>=skill.maxRank)throw Error('SKILL_CAP');if(p.skillPoints<1)throw Error('INSUFFICIENT_POINTS');
 return {...p,skills:{...p.skills,[name]:rank+1},skillPoints:p.skillPoints-1};
}
export function evolveAthlete(p:AthleteBuild,path:number):AthleteBuild{
 if(!Number.isInteger(path)||path<0||path>=ATHLETE_PATHS[p.position].length||p.specialization!==null&&p.specialization!==path)throw Error('INVALID_PATH');
 if(p.specializationRank===3)throw Error('SPECIALIZATION_LOCKED');
 if(p.level<SPECIALIZATION_LEVELS[p.specializationRank])throw Error('SPECIALIZATION_LOCKED');
 return {...p,specialization:path,specializationRank:(p.specializationRank+1) as 1|2|3};
}

// Match effects are restricted to known, position-eligible, already unlocked skills.
export type MatchSkills=Partial<Record<AthleteSkill,number>>;
export const ACTIVE_MATCH_SKILLS:readonly AthleteSkill[]=ATHLETE_SKILLS.map(s=>s.name);
export function validMatchSkills(position:Position,level:number,value:unknown):value is MatchSkills{
 if(!Number.isInteger(level)||level<1||level>100||!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([name,rank])=>{const s=availableSkills(position).find(s=>s.name===name);return !!s&&level>=s.level&&typeof rank==='number'&&Number.isInteger(rank)&&rank>=1&&rank<=s.maxRank;});
}
export function matchSkillRank(skills:MatchSkills|undefined,name:AthleteSkill){const n=skills?.[name];return typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=3?n:0;}

export type MatchSpecialization={path:number;rank:1|2|3};
export function validMatchSpecialization(level:number,path:unknown,rank:unknown){
 return Number.isInteger(level)&&level>=1&&level<=100&&((path===null&&rank===0)||(typeof path==='number'&&Number.isInteger(path)&&path>=0&&path<=2&&typeof rank==='number'&&Number.isInteger(rank)&&rank>=1&&rank<=3&&level>=SPECIALIZATION_LEVELS[rank-1]));
}
// Role-specific specialization bonuses, measured in rating points per stage.
// Only applied to match-local ratings, never to stored attributes or earned points.
type BoostKey='speed'|'acceleration'|'strength'|'skill'|'agility'|'elusiveness'|'power'|'ballSecurity'|'jumping'|'catching'|'interception'|'composure';
export const SPECIALIZATION_BOOSTS:Record<Position,readonly (readonly BoostKey[])[]>={
 QB:[['skill','composure'],['strength','skill'],['agility','acceleration']],
 RB:[['power','strength'],['speed','acceleration'],['agility','elusiveness']],
 FB:[['strength','skill'],['power','ballSecurity'],['catching','acceleration']],
 WR:[['speed','jumping'],['agility','acceleration'],['catching','ballSecurity']],
 TE:[['strength','ballSecurity'],['catching','jumping'],['strength','skill']],
 OL:[['strength','skill'],['strength','power'],['agility','skill']],
 DL:[['strength','skill'],['acceleration','skill'],['strength','power']],
 LB:[['strength','skill'],['composure','skill'],['acceleration','interception']],
 CB:[['agility','skill'],['interception','jumping'],['strength','acceleration']],
 S:[['speed','skill'],['strength','power'],['interception','jumping']],
 K:[['strength'],['skill'],['composure','skill']],
 P:[['strength'],['skill'],['strength','composure']]
};
export function specializationBoosts(position:Position,profile:MatchSpecialization|undefined):Partial<Record<BoostKey,number>>{
 if(!profile||!validMatchSpecialization(100,profile.path,profile.rank))return {};
 return Object.fromEntries(SPECIALIZATION_BOOSTS[position][profile.path].map(k=>[k,profile.rank*2]));
}
