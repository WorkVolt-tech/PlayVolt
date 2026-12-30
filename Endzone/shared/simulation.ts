import type {GearAppearance} from './equipment';
import {matchSkillRank,type MatchSkills} from './athleteSkills';
import {direction,opponent,yardsToGo,type Match,type Result,type Team,type FumbleBoundary,type Penalty,type UnpenalizedResult} from './football';

export type Offense='inside-run'|'short-pass'|'play-action'|'rpo'|'read-option'|'counter-run'|'reverse'|'end-around'|'jet-sweep'|'flea-flicker'|'halfback-pass'|'double-pass'|'hook-lateral'|'wildcat'|'statue-of-liberty'|'fake-punt'|'fake-field-goal';
export const DEFENSES=['zone','man','blitz','run-contain','deep-coverage'] as const;
export type Defense=typeof DEFENSES[number];
export function isDefense(value:unknown):value is Defense{return (DEFENSES as readonly unknown[]).includes(value);}
export function availableDefenses(m:Match):readonly Defense[]{return m.phase==='scrimmage'?DEFENSES:['zone','man'];}
export type Role='K'|'P'|'QB'|'RB'|'OL'|'WR'|'TE'|'DL'|'LB'|'CB'|'S';
export type Point={x:number;y:number};
export type Rating={skills?:MatchSkills;clutch?:number;speed:number;acceleration:number;strength:number;skill:number;/** Step 137: 0–100, read for quarterbacks getting out of the pocket. */experience?:number;/** Step 137: a quarterback's own awareness (`skill` also counts his accuracy). */awareness?:number;discipline?:number;composure?:number;temperament?:number;frustration?:number;/** Personality (Step 53): only a QB's ambition and respect are read, for forced throws. */ambition?:number;respect?:number;agility?:number;elusiveness?:number;power?:number;ballSecurity?:number;fatigue?:number;jumping?:number;catching?:number;interception?:number;/** Step 140: how well he picks his chase angle (a linebacker's Pursuit, a safety's Awareness); `skill` when absent. */pursuit?:number};
export type CarrierMove='juke'|'double-juke'|'spin'|'stiff-arm'|'truck'|'hurdle'|'leap'|'flip'|'forward-dive';
/** Step 132, display only: what a player does after a touchdown (`at` = the tick he starts, `seed` 0–1 varies his rhythm). */
export type Cheer={kind:'spike'|'arms'|'dance'|'jump'|'pump'|'clap'|'dejected';at:number;seed:number};
export type Athlete=Point&{cheer?:Cheer;appearance?:GearAppearance;/** Display only: facing in degrees while standing still (huddles face their middle). */face?:number;id:string;team:Team;role:Role;vx:number;vy:number;rating:Rating;contactPose?:'block'|'blocked'|'shed'|'tackle'|'down'|'stumble'|'miss'|'dive'|'dive-miss'|'strip';contactTarget?:string;ballPose?:'throw'|'receive'|'handoff'|'kick'|'jump-catch'|'one-hand-catch'|'dive-catch'|'deflect'|'recover'|'hold';ballPoseUntil?:number;ballPoseAngle?:number;movePose?:CarrierMove;moveStart?:number;moveUntil?:number;moveSide?:number;moveAngle?:number;elevation?:number;airStart?:number;airUntil?:number;airPeak?:number;landingUntil?:number;/** Step 139: he is on the ground from `downStart` and back on his feet at `downUntil`; `downAngle` = the way he lies, degrees. */downStart?:number;downUntil?:number;downAngle?:number};
export type Ball=Point&{holder:string|null;flight:boolean;loose?:boolean;height?:number};
export type Frame={tick:number;players:Omit<Athlete,'rating'>[];ball:Ball};
export type SimEvent={tick:number;kind:CarrierMove|'audible'|'onside-kick'|'onside-bounce'|'onside-muff'|'onside-recovery'|'fake-kick'|'fake-kick-run'|'fake-kick-pass'|'fake-pass'|'direct-snap'|'hard-count'|'motion'|'motion-trail'|'statue-handoff'|'hook-lateral'|'hook-receive'|'double-lateral'|'double-receive'|'jet-handoff'|'flea-lateral'|'flea-return'|'counter-cut'|'reverse-handoff'|'end-around-handoff'|'option-keep'|'option-pass'|'scramble'|'fake-handoff'|'deflection'|'snap'|'handoff'|'throw'|'forced-throw'|'throwaway'|'catch'|'interception'|'incomplete'|'tackle'|'sack'|'touchdown'|'out-of-bounds'|'safety'|'whistle'|'kick'|'return'|'kick-made'|'kick-missed'|'kick-blocked'|'kick-recovery'|'touchback'|'fumble'|'recovery'|'penalty';foul?:Penalty;moveSucceeded?:boolean;catchStyle?:CatchStyle;contested?:boolean;tipped?:boolean;player?:string;spot:number};
export type Contact={a:string;b:string;intensity:number};
export type Replay={contacts?:Contact[];seed:number;frames:Frame[];events:SimEvent[];result:Result;endReason:SimEvent['kind'];
 /** Owner request 2026-12-21: pre-snap motion frames (negative ticks, before frames[0] = the snap). */
 motion?:Frame[];
 /** Step 117: the QB changed the play at the line (called play → the play run). */
 audible?:{from:string;to:string}};
export type Options={offense:Offense;defense:Defense;seed:number;/** Step 74: the play clock ran out — whistle before the snap (5-yd delay of game on the offense). */delayOfGame?:boolean;ratings?:Record<string,Partial<Rating>>;trackContacts?:boolean;
 /** Step 59b: overrides the game-state alignment seed (the realism harness varies it per seed on one fixed down). */
 alignmentSeed?:number;
 /** Step 101: overrides the situational defensive package (coach control, measurements). */
 defensePackage?:DefensePackage;
 /** Step 115: the offensive coach's formation (plays from scrimmage; default shotgun). */
 offenseFormation?:OffenseFormation;
 /** Step 117: the QB may check out of a called run at the line (callers pass it unless the coach turned audibles off). */
 audibles?:boolean};
export const FIELD_WIDTH=160/3;
export const TICK_SECONDS=0.1;
const MAX_TICKS=150;
/** Step 137: a man running with the ball past the line (or on a return) is never stopped by the clock on the play; this
 * is only a safety stop. A 100-yd run takes about 14 s, and plays used to be whistled dead at 12.5–15 s with the
 * runner alone near the goal line. */
export const RUN_OUT_TICKS=320;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const defaults:Record<Role,Rating>={
 K:{speed:56,acceleration:55,strength:75,skill:78},P:{speed:55,acceleration:55,strength:78,skill:75},
 QB:{speed:65,acceleration:65,strength:55,skill:75},RB:{speed:82,acceleration:85,strength:68,skill:76},
 OL:{speed:47,acceleration:58,strength:85,skill:73},WR:{speed:88,acceleration:85,strength:50,skill:78},
 TE:{speed:72,acceleration:70,strength:72,skill:72},DL:{speed:60,acceleration:72,strength:84,skill:73},
 LB:{speed:76,acceleration:77,strength:75,skill:75},CB:{speed:87,acceleration:86,strength:55,skill:76},
 S:{speed:82,acceleration:80,strength:63,skill:76}
};
export function rng(seed:number){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)>>>0;let z=x;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return ((z^z>>>14)>>>0)/4294967296;};}
function rating(role:Role,custom?:Partial<Rating>):Rating{
 const r={discipline:70,composure:70,...defaults[role],...custom};
 for(const v of [r.discipline,r.composure,r.temperament,r.frustration,r.ambition,r.respect,r.agility,r.elusiveness,r.power,r.ballSecurity,r.fatigue,r.jumping,r.catching,r.interception,r.pursuit])if(v!==undefined&&(!Number.isFinite(v)||v<0||v>100))throw new Error('INVALID_RATING');
 for(const k of ['speed','acceleration','strength','skill'] as const)if(!Number.isFinite(r[k])||r[k]<1||r[k]>100)throw new Error('INVALID_RATING');
 return r;
}
type Slot=[Role,number,number]; // role, yards forward from line, lateral offset
const offensive:Slot[]=[['QB',-4,0],['RB',-6,2],['OL',-.6,-4],['OL',-.6,-2],['OL',-.6,0],['OL',-.6,2],['OL',-.6,4],['WR',-.3,-19],['WR',-.3,19],['WR',-1,-11],['TE',-1,7]];
/**
 * Step 115 (P06, coaching depth): offensive formations and personnel, picked by the offensive coach. Slots keep their
 * numbers and duties (O1 QB, O2 back, O3–O7 line, O8–O11 the four eligible receivers), so every play's routes and
 * assignments still work; a formation changes where they line up and who fills a slot — the trade-off it makes.
 * - shotgun (11 personnel: 1 back, 1 tight end, 3 receivers; the original formation): QB 4 yd back.
 * - under-center: the same personnel with the QB under the center and the back 5.5 yd deep behind him — the QB
 *   drops back to throw (play-action sells better), hands off 2.5 yd deep on runs.
 * - heavy (12 personnel): a second tight end in place of the slot receiver, in line next to the left tackle.
 *   Tight ends block fully on runs (receivers only stalk) but run routes slower.
 * - spread (10 personnel): a fourth receiver in place of the tight end, in the right slot — faster routes,
 *   only a stalk block on runs.
 * Legality is the same in every formation (7 on the line, 4 in the backfield — checked by shared/rules.test.ts).
 */
/** Step 115: from under center the QB turns and hands off about 2.5 yd deep (the shotgun mesh is 4.5 yd). */
const UNDER_CENTER_MESH=2.5;
export type OffenseFormation='shotgun'|'under-center'|'heavy'|'spread';
export const OFFENSE_FORMATIONS=['shotgun','under-center','heavy','spread'] as const satisfies readonly OffenseFormation[];
export function isOffenseFormation(v:unknown):v is OffenseFormation{return (OFFENSE_FORMATIONS as readonly unknown[]).includes(v);}
/**
 * Step 115: the formation an offense left on Auto lines up in (the coach AI and timed-out calls use it too):
 * heavy in short yardage and at the goal line, spread on 3rd & 8+, shotgun otherwise. From the game state only,
 * so every client and the server agree.
 */
export function autoFormation(m:Match):OffenseFormation{
 if(m.phase!=='scrimmage')return 'shotgun';
 const toGo=yardsToGo(m),goal=direction(m.possession)>0?100-m.ball:m.ball;
 if(toGo<=1||goal<=2)return 'heavy';
 if(m.down===3&&toGo>=8)return 'spread';
 return 'shotgun';
}
const formationSlots:Record<OffenseFormation,Slot[]>={
 shotgun:offensive,
 'under-center':offensive.map((s,i)=>i===0?['QB',-1,0]:i===1?['RB',-5.5,0]:s),
 heavy:offensive.map((s,i)=>i===9?['TE',-1,-6.5]:s),
 spread:offensive.map((s,i)=>i===10?['WR',-1,9]:s),
};
const defensive:Slot[]=[['DL',.8,-4],['DL',.8,-1.4],['DL',.8,1.4],['DL',.8,4],['LB',4,-7],['LB',4,0],['LB',4,7],['CB',3,-19],['CB',3,19],['S',11,-9],['S',11,9]];
/**
 * Step 101 (P06, coaching depth): defensive personnel packages. The defense substitutes by situation, like a real
 * staff: base 4-3 on early downs, short yardage, near the goal, on 4th down and on tries; nickel (a third corner over
 * the slot receiver in place of a linebacker) on passing downs; dime (also a sixth defensive back for a second
 * linebacker) on 3rd & long. Slots keep their numbers and duties (D5–D7 are the box, D8+ the secondary), so the
 * extra backs play the linebacker's assignment with a back's speed and coverage and a back's weaker tackling and
 * strength — the trade-off a package makes. Decided from the game state only, so every client and the server agree.
 */
export type DefensePackage='base'|'base34'|'nickel'|'dime';
/**
 * Step 116 (P06): base 3-4 — three down linemen (ends ±3.5, a nose over the center), a standing outside linebacker
 * rushing off the right edge (slot D4 keeps the rusher's duty) and three linebackers behind (D5 the left outside
 * linebacker, shallow and wide; D6–D7 the inside pair). A coach's choice only: Auto never picks it; nickel and dime
 * keep their four-man fronts.
 */
export const DEFENSE_PACKAGES=['base','base34','nickel','dime'] as const satisfies readonly DefensePackage[];
export function isDefensePackage(v:unknown):v is DefensePackage{return (DEFENSE_PACKAGES as readonly unknown[]).includes(v);}
/** Step 102: a coach may pick the package only on a down from scrimmage (not a try or a kick). */
export function packageAllowed(m:Match){return m.phase==='scrimmage';}
export function defensePackage(m:Match):DefensePackage{
 if(m.phase!=='scrimmage'||m.down>=4)return 'base';
 const toGo=yardsToGo(m),goal=direction(m.possession)>0?100-m.ball:m.ball;
 if(goal<=5||toGo<=2)return 'base';
 if(m.down===3&&toGo>=8)return 'dime';
 if(m.down===3&&toGo>=4||m.down===2&&toGo>=8||toGo>=15)return 'nickel';
 return 'base';
}
const packageSlots:Record<DefensePackage,Slot[]>={
 base:defensive,
 base34:[['DL',.8,-3.5],['DL',.8,0],['DL',.8,3.5],['LB',1.5,5],['LB',3,-6],['LB',4,-2],['LB',4,2.5],...defensive.slice(7)],
 nickel:defensive.map((s,i)=>i===4?['CB',3,-11]:s), // over the slot receiver, pressed like the outside corners
 dime:defensive.map((s,i)=>i===4?['CB',5,-11]:i===5?['LB',4.5,0]:i===6?['S',6.5,8]:s),
};
/**
 * Step 59: per-snap alignment variety, deterministic per seed (FNV hash, no RNG draw). Defensive linemen shade
 * ±0.4 yd wide; linebackers ±0.8 deep / ±1.2 wide; defensive backs ±1.5 / ±1.5; receivers vary their split ±1.5 yd.
 * Varied defenders stay at least a yard off the ball; linemen keep their depth; QB, back and offensive line are
 * untouched (snap mechanics).
 */
/**
 * Step 59: edge contain. When the ball carrier is wider than an edge defender (on the defender's side of the field),
 * the defender aims a yard and a half outside and ahead of him to turn him back inside; otherwise null (normal pursuit).
 */
export function containPoint(p:Point,c:Point&{vx:number;vy:number},center:number,d:number):Point|null{
 const side=Math.sign(p.y-center)||1;
 if((c.y-p.y)*side<=0)return null;
 return {x:clamp(c.x+c.vx*.35+d*1.5,-10,110),y:clamp(c.y+c.vy*.35+side*1.5,0,FIELD_WIDTH)};
}
/** Step 59: depth (yd past the line) of the deepest receiver — the deep safety stays 3 yd over the top of him. */
export function deepest(receivers:Point[],ball:number,d:number){return Math.max(0,...receivers.map(r=>(r.x-ball)*d));}
/** Step 59b: alignment seed from the game state (known before the call, identical for both online clients). */
export function alignmentSeed(m:Match){return Math.floor(shedHash(m.possession+'|'+m.down,String(m.ball),m.playNumber)*4294967296);} // no phase: a two-point try runs as a scrimmage play
/** Step 59b: the formation players line up in after the reset — the base formation with this snap's alignment variety. */
export function snapFormation(m:Match,ratings?:Options['ratings']){
 const players=formation(m,ratings);
 if(m.phase==='scrimmage'||m.phase==='try')varyAlignment(players.slice(0,11),players.slice(11),m.ball,direction(m.possession),alignmentSeed(m));
 return players;
}
export function varyAlignment(off:Athlete[],def:Athlete[],ball:number,d:number,seed:number){
 const v=(id:string,k:string)=>shedHash(id,k,seed)*2-1;
 def.forEach((p,i)=>{
  const [dx,dy]=i<4?[0,.4]:i<7?[.8,1.2]:[1.5,1.5];
  if(dx>0)p.x=ball+d*Math.max(1,(p.x-ball)*d+v(p.id,'align-x')*dx); // linemen keep their depth
  p.y=clamp(p.y+v(p.id,'align-y')*dy,1,FIELD_WIDTH-1);
 });
 for(const p of off.slice(7))p.y=clamp(p.y+v(p.id,'align-y')*1.5,1.5,FIELD_WIDTH-1.5);
}
export function formation(m:Match,ratings?:Options['ratings'],pkg:DefensePackage=defensePackage(m),form:OffenseFormation='shotgun'):Athlete[]{
 const d=direction(m.possession),center=FIELD_WIDTH/2;
 return [...formationSlots[form].map((s,i)=>({s,i,team:m.possession,prefix:'O'})),...packageSlots[pkg].map((s,i)=>({s,i,team:opponent(m.possession),prefix:'D'}))].map(({s:[role,x,y],i,team,prefix})=>{
   const id=prefix+(i+1);
   return {id,role,team,x:clamp(m.ball+x*d,-9,109),y:center+y,vx:0,vy:0,rating:rating(role,ratings?.[id])};
 });
}
export function breakawayScale(p:Athlete,threats:Athlete[]){
 const rank=matchSkillRank(p.rating.skills,'Breakaway'),fatigue=p.rating.fatigue??0;
 return rank&&fatigue<65&&threats.every(q=>dist(p,q)>4)?1+rank*.025*(1-fatigue/100):1;
}
/**
 * Pursuit angle (Step 55): aim where the ball carrier will be, not where he is. The pursuer
 * leads the carrier along his current velocity to the true interception time (Step 57; it was two
 * refinement passes capped at 1.2 s), capped at 2.5 s. Read quality scales with skill (vision/awareness proxy: 15–100%).
 * Within 2.5 yd he goes straight at the carrier so contact and tackles are unchanged.
 * Deterministic: no random draw.
 */
/** Earliest time (s, ≤ cap) at which a chaser at `speed` can meet a target moving at constant velocity; cap if never. */
export function interceptTime(p:Point,c:{x:number;y:number;vx:number;vy:number},speed:number,cap:number){
 const rx=c.x-p.x,ry=c.y-p.y,a=c.vx*c.vx+c.vy*c.vy-speed*speed,b=2*(rx*c.vx+ry*c.vy),k=rx*rx+ry*ry;
 let t:number;
 if(Math.abs(a)<1e-9)t=b<0?-k/b:cap;
 else{const disc=b*b-4*a*k;if(disc<0)t=cap;else{const r1=(-b-Math.sqrt(disc))/(2*a),r2=(-b+Math.sqrt(disc))/(2*a);const pos=[r1,r2].filter(x=>x>=0);t=pos.length?Math.min(...pos):cap;}}
 return clamp(t,0,cap);
}
/** Step 57: where to put the ball — the receiver's position plus his velocity × flight time, the lead capped at `cap` yd. */
export function leadPoint(p:{x:number;y:number;vx:number;vy:number},seconds:number,cap:number):Point{
 const lx=p.vx*seconds,ly=p.vy*seconds,l=Math.hypot(lx,ly),k=l>cap?cap/l:1;
 return {x:p.x+lx*k,y:p.y+ly*k};
}
/**
 * Step 57: pace for a receiver working to the catch point — just fast enough to get there as the ball does
 * (25–100% of top speed), so he settles under it instead of arriving early and coasting past.
 */
export function arrivalScale(p:Athlete,to:Point,seconds:number){
 const top=3.1+p.rating.speed*.055;
 // Step 61: pacing only works when he is already heading for the spot — turning hard (> 60°) takes full effort, or
 // his momentum carries him past it.
 const dx=to.x-p.x,dy=to.y-p.y,d=Math.hypot(dx,dy),v=Math.hypot(p.vx,p.vy);
 if(d>.3&&v>1&&(dx*p.vx+dy*p.vy)/(d*v)<.5)return 1;
 return clamp(dist(p,to)/Math.max(TICK_SECONDS,seconds)/top,.25,1);
}
/**
 * Step 57: how open a target is for a throw — the smaller of his separation from the nearest defender and how close
 * any defender sits to the throwing lane (+0.5 yd), ignoring rushers within 3 yd of the passer (the ball goes over them).
 */
export function throwWindow(passer:Point,target:Point,defenders:Point[]){
 let open=99;
 for(const q of defenders){open=Math.min(open,dist(q,target));if(dist(q,passer)>=3)open=Math.min(open,segmentDistance(q,passer,target)+.5);}
 return open;
}
/** Step 57: ticks before a defender breaks on a thrown ball (2–5, sharper with skill). */
export function breakReaction(skill:number){return Math.round(clamp(5-(skill-30)/20,2,5));}
/** Step 140: how much of the true meeting point he sees (owner: "they seem to run straight to the player where they might
 * miss"). An average man used to see a quarter of it and ended up running behind the carrier. */
export const PURSUIT={base:.4,perPoint:.0125,min:.35,near:2.5,nearLead:.2};
export function pursuitRead(r:Rating){return clamp(PURSUIT.base+((r.pursuit??r.skill)-50)*PURSUIT.perPoint,PURSUIT.min,1);}
export function pursuitPoint(p:Athlete,c:Athlete):Point{
 const speed=3.1+p.rating.speed*.055,read=pursuitRead(p.rating);
 if(dist(p,c)<PURSUIT.near){
  // Close in he goes at the man himself — unless he is running away from him: then he still cuts off the next few steps.
  const away=(c.x-p.x)*c.vx+(c.y-p.y)*c.vy>0;if(!away||PURSUIT.nearLead===0)return c;
  const t=Math.min(PURSUIT.nearLead,interceptTime(p,c,speed,PURSUIT.nearLead))*read;
  return {x:clamp(c.x+c.vx*t,-10,110),y:clamp(c.y+c.vy*t,0,FIELD_WIDTH)};
 }
 // Step 57: true interception — the earliest time t (≤2.5 s) at which he can reach where the carrier will be,
 // |c + v·t − p| = speed·t. With no meeting point (a faster carrier pulling away) he aims the full 2.5 s ahead. (2 s and 3 s each blew up one run — see HANDOFF.)
 const t=interceptTime(p,c,speed,2.5);
 const lead=t*read;
 return {x:clamp(c.x+c.vx*lead,-10,110),y:clamp(c.y+c.vy*lead,0,FIELD_WIDTH)};
}
/**
 * Man coverage (Step 56): mirror the receiver — aim where he is heading (read quality 20–100% by
 * skill, up to 0.55 s ahead) and stay a yard on top of him (downfield, `d` = offense direction).
 */
export function manCoveragePoint(p:Athlete,r:Athlete,d:number):Point{
 const lead=.55*clamp((p.rating.skill-30)/60,.2,1);
 return {x:clamp(r.x+r.vx*lead+d,-10,110),y:clamp(r.y+r.vy*lead,0,FIELD_WIDTH)};
}
/**
 * Zone coverage (Step 56): hold the zone spot until a receiver enters it (within 7 yd), then break on
 * the one closest to the spot, staying a yard on top of him and shading back toward the zone
 * (Step 57: never more than 4 yd from the spot).
 */
export function zoneCoveragePoint(spot:Point,receivers:Athlete[],d:number):Point{
 const inZone=receivers.filter(r=>dist(r,spot)<7).sort((a,b)=>dist(a,spot)-dist(b,spot)||a.id.localeCompare(b.id));
 const r=inZone[0];if(!r)return spot;
 // Step 57: he squeezes the receiver but stays in his area — at most 4 yd from his spot — so zones have soft spots.
 const want={x:r.x+r.vx*.4+d*1.2,y:r.y*.7+spot.y*.3},gap=dist(want,spot),k=gap>4?4/gap:1;
 return {x:clamp(spot.x+(want.x-spot.x)*k,-10,110),y:clamp(spot.y+(want.y-spot.y)*k,0,FIELD_WIDTH)};
}
/** Fraction of a catcher's speed kept through the catch (Step 56): 0.3–0.6 by catching skill, less when contested. */
export function catchGather(p:Athlete,contested:boolean){
 return clamp(.3+((p.rating.catching??p.rating.skill)-40)/200,.3,.6)*(contested?.7:1);
}
/**
 * QB read (Step 56). Returns the separation (yd) a target needs for the QB to throw this tick, or
 * null to keep holding. Before the release tick he only throws under pressure (a free rusher within
 * 3.5 yd, from tick 8) — hot, to anyone if he spots it (`hotRead`), else only to a 1 yd window (Step 57). From the release tick he wants 2.5 yd of separation,
 * relaxing by 0.25 yd a tick; past release+10 (+0–3 by skill) he throws to the best option.
 */
/** Whether the QB spots the hot read this play — Step 60: 60% at skill 50, +0.4%/point (40–90%; was 70%, 55–90%). Hash, no RNG draw. */
/**
 * Step 60: a QB who misses the hot read under pressure needs a real opening (2.5 yd) before he throws — with nobody that
 * open, the rush gets home. (It was 1 yd, which someone nearly always had: no sacks at all.)
 */
export const MISSED_READ_WINDOW=2.5;
/** Step 73: `bonus` — a six-man blitz is the easiest pressure to see before the snap (BLITZ_HOT_SPOT). */
/** Step 87: throwaways. Once past his normal release, a QB with an unblocked rusher inside THROWAWAY.radius yd and
 * nobody open throws the ball out of bounds beyond his nearest-sideline receiver (decided once per play: base chance
 * + perSkill per skill point above 50). Without it he held the ball until the rush arrived — play-action was sacked
 * 16% of the time (NFL ~7%). */
/** Step 88: on an inside run the three linebackers (def 4–6) used to charge from the snap, as if they knew the call —
 * man and zone held it to ~2.3 yd. Now each one fires on a run blitz at the snap on LB_FIRE.chance of plays (seeded per
 * linebacker and play) and otherwise reads the handoff before flowing to the ball. */
export const LB_FIRE={chance:.35} as const;
/** Step 93: intentional grounding. Tackle box ±`box` yd from the ball (the tackles line up at ±4); chance a pressured
 * QB in the box throws it away with no receiver in the area: base − perSkill per skill point above 50, within min–max.
 * Otherwise his throwaway lands `short` yd in front of the receiver with the most room (legal). */
export const GROUNDING={box:5,base:.45,perSkill:.004,min:.03,max:.4,short:2.5} as const;
export const THROWAWAY={radius:2.5,base:.5,perSkill:.008,beyond:3} as const;
export const BLITZ_HOT_SPOT=.2;
/** Step 86: sight adjustment — on the short pass, when the QB reads the blitz (the same hot-read roll he throws on), the
 * receivers cut their routes HOT_ROUTE.cut yd shorter (never under HOT_ROUTE.min) and turn back for the quick throw.
 * The full-depth routes ran into tight Cover 1 man as the hurried ball arrived: 47% of short passes fell incomplete. */
export const HOT_ROUTE={cut:3,min:3} as const;
export function hotReadSpotted(qb:Athlete,seed:number,bonus=0){return shedHash(qb.id,'hot-read',seed)<clamp(.6+bonus+(qb.rating.skill-50)*.004,.4,.95);}
export function qbReadPlan(tick:number,release:number,pressure:number,skill:number,hotRead=true):number|null{
 // A QB who spots the hot read throws it to anyone (0 window); one who misses it needs MISSED_READ_WINDOW (Step 60).
 if(pressure<3.5&&tick>=8)return hotRead?0:MISSED_READ_WINDOW;
 if(tick<release)return null;
 const patience=10+Math.round(clamp((skill-50)/15,0,3));
 if(tick>=release+patience)return 0;
 return Math.max(.5,2.5-(tick-release)*.25);
}
/**
 * Step 137 (owner 2026-12-29: "I do not see the QB running with the ball, away from danger, or because there's too much
 * pressure or no open players"): on a pass the quarterback leaves the pocket when a free rusher is near, or when nobody
 * has come open, and there is grass to run to. Behind the line he still throws to a man who is clearly open; past it he
 * is a runner. The chance is by his craft (escapeCraft), decided once for each reason by a deterministic hash.
 */
export const SCRAMBLE={radius:5.5,from:9,pressure:.15,covered:.25,perPoint:.012,min:.02,max:.75,room:1.5,keep:-.5,ahead:2.5,rushing:.45,waiting:.2,throwOpen:3.2,runOpen:5.5,hurried:1.2,late:4,slip:.45} as const;
/** How good he is at getting away (0 = an average starter): mostly his awareness, then his experience and
 * the Pocket Escape skill; his legs only help a little (owner: "qb escaping should mostly come with experience/skills",
 * "more like awareness"). Throwing accuracy does not count; without an awareness of his own, his skill stands in. */
export function escapeCraft(r:Rating){
 const legs=(r.speed+(r.agility??r.acceleration))/2;
 return ((r.awareness??r.skill)-75)*1.2+((r.experience??40)-40)*.25+matchSkillRank(r.skills,'Pocket Escape')*7+(legs-65)*.15-(r.fatigue??0)*.1;
}
export function scrambleChance(r:Rating,reason:'pressure'|'covered'){
 return clamp(SCRAMBLE[reason]+escapeCraft(r)*SCRAMBLE.perPoint,SCRAMBLE.min,SCRAMBLE.max);
}
/** How much harder he is to bring down behind the line while he is getting away. */
export const scrambleSlip=(r:Rating)=>clamp(SCRAMBLE.slip+escapeCraft(r)*.01,.05,.6);
/** 0–100 from a player's age and the matches he has played (a 21-year-old debutant 0, a 30-year-old about 55 plus his matches). */
export const playerExperience=(age=25,matches=0)=>clamp((age-21)*6+matches*1.5,0,100);
/** The best way out for the quarterback, or null: a line he can run along to `ahead` yards past the line of scrimmage before any free
 * defender gets there (`room` = the yards the nearest one is still short of him at the worst point). */
export function scrambleLane(qb:Point,line:number,forward:number,free:readonly (Point&{vx?:number})[],room:number=SCRAMBLE.room):Point|null{
 let best:Point|null=null;
 for(const y of [0,-4,4,-8,8,-12,12,-16,16]){
  const to={x:line+forward*SCRAMBLE.ahead,y:qb.y+y};if(to.y<2||to.y>FIELD_WIDTH-2)continue;
  const length=dist(qb,to);let clear=9;
  // A defender coming at him (`rushing`) or waiting past the line (`waiting`) who can meet him on the way closes the lane.
  for(let u=1;u<=5;u++){const at={x:qb.x+(to.x-qb.x)*u/5,y:qb.y+(to.y-qb.y)*u/5};for(const q of free)clear=Math.min(clear,dist(q,at)-(length*u/5+.5)*(q.x*forward>line*forward+1&&(q.vx??0)*forward>-2.5?SCRAMBLE.waiting:SCRAMBLE.rushing));}
  clear-=Math.abs(y)*.04;
  if(clear>room){room=clear;best=to;}
 }
 return best;
}
/**
 * Step 139 (owner 2026-12-30: "after a dive or anything, he's able to get back up way too quick and still tackle the other
 * player"): a man who dives past the carrier, is run over, or lays out for a ball is on the ground. He slides to a stop and
 * gets up in about two seconds (agility, freshness and Recovery Step help); until then he cannot run, block, tackle, catch
 * or pick up a ball, nobody blocks him, and the others step around him. A missed diver used to be running again a tenth of
 * a second later. A carrier on the ground is down as soon as he is touched.
 */
export const GET_UP={base:21,min:14,max:28,agility:.08,fatigue:.05,recoveryStep:2,/** share of it after a diving catch: he lands ready to rise */catch:.7,/** ticks on his feet before he can tackle again */ready:2};
export const grounded=(p:Athlete)=>p.downUntil!==undefined;
export function getUpTicks(r:Rating){return Math.round(clamp(GET_UP.base-((r.agility??r.acceleration)-70)*GET_UP.agility+(r.fatigue??0)*GET_UP.fatigue-matchSkillRank(r.skills,'Recovery Step')*GET_UP.recoveryStep,GET_UP.min,GET_UP.max));}
/** Puts him on the ground, lying toward `toward` (or the way he moves). Returns the tick he is up again. */
export function goDown(p:Athlete,tick:number,toward?:Point,share=1){
 const dx=toward?toward.x-p.x:p.vx,dy=toward?toward.y-p.y:p.vy;
 clearAirborne(p);p.downStart=tick;p.downUntil=tick+Math.round(getUpTicks(p.rating)*share);p.downAngle=Math.atan2(dy,dx)*180/Math.PI;
 return p.downUntil;
}
/** A missed tackle: a diver, or a man run over, ends up on the ground; otherwise he stays on his feet, off balance. Returns the tick he may tackle again. */
export function missTackle(defender:Athlete,carrier:Athlete,tick:number,dive:boolean,move?:CarrierMove){
 return dive||move==='truck'?goDown(defender,tick,carrier)+GET_UP.ready:tick+6;
}
/** A made tackle that jars the ball loose leaves both men on the ground. */
export function fallTogether(carrier:Athlete,tackler:Athlete,tick:number){
 const away={x:2*carrier.x-tackler.x,y:2*carrier.y-tackler.y};goDown(tackler,tick,carrier);goDown(carrier,tick,away);
}
/** The men on the ground count as occupied: they threaten nobody and nobody blocks them. */
export function markGrounded(players:readonly Athlete[],engaged:Set<string>){for(const p of players)if(grounded(p))engaged.add(p.id);}
export function step(p:Athlete,target:Point,scale=1){
 if(grounded(p)){p.vx*=.55;p.vy*=.55;p.x=clamp(p.x+p.vx*TICK_SECONDS,-10,110);p.y=clamp(p.y+p.vy*TICK_SECONDS,-.25,FIELD_WIDTH+.25);return;}
 const dx=target.x-p.x,dy=target.y-p.y,len=Math.hypot(dx,dy);
 const speed=Math.min((3.1+p.rating.speed*.055)*scale,len/TICK_SECONDS);
 const airborne=(p.elevation??0)>0;
 const desiredX=len?dx/len*speed:0,desiredY=len?dy/len*speed:0;
 const ax=desiredX-p.vx,ay=desiredY-p.vy,al=Math.hypot(ax,ay);
 const recovery=p.contactPose==='shed'||p.contactPose==='miss'?matchSkillRank(p.rating.skills,'Recovery Step')*.05:0;
 const maxDelta=(2+p.rating.acceleration*.10)*TICK_SECONDS*(airborne?.22:p.landingUntil!==undefined?.5:1)*(1+recovery);
 const factor=al?Math.min(1,maxDelta/al):0;
 p.vx+=ax*factor;p.vy+=ay*factor;
 p.x=clamp(p.x+p.vx*TICK_SECONDS,-10,110);p.y=clamp(p.y+p.vy*TICK_SECONDS,-.25,FIELD_WIDTH+.25);
}
export type BlockMemory=Map<string,{ticks:number;escape:number;last:number;cooldownUntil?:number;shedRoll?:boolean}>;
export function resetContactPoses(players:Athlete[]){for(const p of players){delete p.contactPose;delete p.contactTarget;}}
export const isAerialMove=(kind:CarrierMove)=>kind==='hurdle'||kind==='leap'||kind==='flip';
export function clearAirborne(p:Athlete){delete p.elevation;delete p.airStart;delete p.airUntil;delete p.airPeak;delete p.landingUntil;}
export function advanceAirborne(players:Athlete[],tick:number){
 for(const p of players){
  if(p.airUntil!==undefined&&p.airStart!==undefined){
   if(tick>=p.airUntil){const flip=p.movePose==='flip';clearAirborne(p);p.landingUntil=tick+(flip?5:3);p.vx*=flip?.55:.78;p.vy*=.65;p.contactPose='stumble';}
   else p.elevation=(p.airPeak??.75)*Math.sin(Math.PI*(tick-p.airStart)/(p.airUntil-p.airStart));
  }
  if(p.landingUntil!==undefined&&tick>=p.landingUntil)delete p.landingUntil;
  if(p.downUntil!==undefined&&tick>=p.downUntil){delete p.downStart;delete p.downUntil;delete p.downAngle;p.vx=0;p.vy=0;}
 }
}
/** Deterministic 0–1 value from the pair and tick (FNV-1a). */
// Step 59: FNV-1a plus a murmur3 fmix32 finalizer. Without it, keys differing only in their last characters (seed 1 vs 2)
// hashed to nearly the same value, so per-seed variety was ~0.03 yd and per-tick rolls were correlated.
export function shedHash(a:string,b:string,tick:number){let h=2166136261;const s=a+'|'+b+'|'+tick;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;}
export function contestBlock(b:Athlete,target:Athlete,tick:number,memory:BlockMemory,engaged:Set<string>,record:(a:Athlete,b:Athlete,intensity:number)=>void,context:'run'|'pass'|'kick'='run',carrier?:Point){
 if(grounded(b)||grounded(target))return;
 const key=b.id+':'+target.id,previous=memory.get(key);
 // Step 55: after a shed the same blocker cannot instantly re-grab that defender.
 if(previous?.cooldownUntil!==undefined&&tick<previous.cooldownUntil){target.contactPose='shed';return;}
 const state=previous&&previous.last===tick-1?previous:{ticks:0,escape:0,last:tick};
 state.last=tick;state.ticks++;
 const leverage=b.rating.strength+b.rating.skill*.45-target.rating.strength-target.rating.skill*.35+matchSkillRank(b.rating.skills,'Bulldozer')*3-matchSkillRank(target.rating.skills,'Bulldozer')*3+(context==='pass'?matchSkillRank(b.rating.skills,'Pass Protector')*3:0)-(context==='run'?matchSkillRank(target.rating.skills,'Gap Crusher')*3:0);
 // Step 55: shedding to the ball. The first time the carrier comes within 2.2 yd, the defender gets one
 // chance to break off and make the play: 18% − 0.8% per leverage point, 4–45%. Decided once per block
 // with a deterministic hash (no shared RNG draw, so replays stay reproducible).
 // Step 59: a receiver's stalk block in open field is weaker — it holds half as long and is shed to the ball twice as often.
 const stalk=b.role==='WR'&&context==='run';
 // Step 80: winning at the snap. On a run, a defender's first block in the opening SNAP_WIN_TICKS can be beaten at once
 // (seeded per play: SNAP_WIN − 0.3% per leverage point, 2–30%) — he is free for a moment and into the backfield. Blocks
 // used to hold almost every time at the line, so inside runs lost yards 0–2% of the time (NFL ~10%).
 if(context==='run'&&!previous&&!stalk&&tick<=SNAP_WIN_TICKS&&shedHash(target.id,'snap-win',blockSeed)<clamp(SNAP.win-leverage*SNAP.perLeverage,.02,.3)){
  state.ticks=0;state.escape=SNAP.escape;state.cooldownUntil=tick+SNAP.escape+4;b.contactPose='block';target.contactPose='shed';b.contactTarget=target.id;target.contactTarget=b.id;record(b,target,.45);memory.set(key,state);return;
 }
 if(carrier&&state.escape===0&&state.shedRoll===undefined&&dist(target,carrier)<2.2)state.shedRoll=shedHash(b.id,target.id,tick)<clamp((.18-leverage*.008)*(stalk?2:1),.04,stalk?.7:.45);
 if(carrier&&state.shedRoll&&state.escape===0&&dist(target,carrier)<2.2){
  state.ticks=0;state.escape=0;state.cooldownUntil=tick+8;target.contactPose='shed';b.contactPose='block';memory.set(key,state);return;
 }
 if(state.escape>0){state.escape--;b.contactPose='block';target.contactPose='shed';if(state.escape===0)state.cooldownUntil=tick+8;}
 else if(state.ticks>=Math.round(clamp(12+leverage*.22,4,30)*(stalk?.5:1))){
  state.ticks=0;state.escape=5+matchSkillRank(target.rating.skills,'Recovery Step');b.contactPose='block';target.contactPose='shed';
 }else{
  b.contactPose='block';target.contactPose='blocked';engaged.add(target.id);
  // Step 55: drive block — when sealing for a ball carrier, push the defender away from the carrier
  // at up to 1.2 yd/s depending on leverage (no push when the defender is stronger).
  if(carrier){const ax=target.x-carrier.x,ay=target.y-carrier.y,al=Math.hypot(ax,ay)||1,push=clamp(.05+leverage*.003,RUN_PUSH_MIN,.15);
   target.x=clamp(target.x+ax/al*push,-10,110);target.y=clamp(target.y+ay/al*push,-.25,FIELD_WIDTH+.25);}
 }
 b.contactTarget=target.id;target.contactTarget=b.id;
 record(b,target,.45);memory.set(key,state);
}
// Shared deterministic blocking: unique assignments, contact leverage and visible separation.
/**
 * Step 63: zone run scheme for the offensive line in the first SCHEME_TICKS of a designed run. A lineman with a defensive
 * lineman across from him (the DL's nearest lineman by lateral distance) blocks that man; an uncovered lineman helps on
 * the nearest DL (double team) for COMBO_TICKS, then climbs to the nearest linebacker nobody has. Returns blocker → target.
 */
export const SCHEME_TICKS=14,COMBO_TICKS=6;
export function zoneScheme(line:Athlete[],front:Athlete[],sinceSnap:number):Map<string,Athlete>{
 const dl=front.filter(p=>p.role==='DL'),lb=front.filter(p=>p.role!=='DL'),plan=new Map<string,Athlete>(),covered=new Set<string>();
 const pairs:[number,Athlete,Athlete][]=[];for(const q of dl)for(const b of line)pairs.push([Math.abs(q.y-b.y),b,q]);
 pairs.sort((a,b)=>a[0]-b[0]||a[1].id.localeCompare(b[1].id));
 const taken=new Set<string>();
 for(const [,b,q] of pairs)if(!plan.has(b.id)&&!taken.has(q.id)){plan.set(b.id,q);taken.add(q.id);covered.add(b.id);}
 const climbed=new Set<string>();
 for(const b of line){if(covered.has(b.id))continue;
  if(sinceSnap<COMBO_TICKS&&dl.length){plan.set(b.id,dl.reduce((x,y)=>dist(b,x)<=dist(b,y)?x:y));continue;}
  const free=lb.filter(q=>!climbed.has(q.id));if(!free.length)continue;
  const t=free.reduce((x,y)=>dist(b,x)<=dist(b,y)?x:y);climbed.add(t.id);plan.set(b.id,t);}
 return plan;
}
export function blockAssignments(blockers:Athlete[],defenders:Athlete[],carrier:Point,forward:number,record:(a:Athlete,b:Athlete,intensity:number)=>void,engaged:Set<string>,memory:BlockMemory=new Map(),tick=0,plan?:Map<string,Athlete>){
 const remaining=defenders.filter(p=>!engaged.has(p.id));
 // Step 63: scheme assignments first (double teams may share a target), then everyone else nearest-first.
 for(const b of blockers){const t=plan?.get(b.id);if(!t)continue;
  const sx=carrier.x-t.x,sy=carrier.y-t.y,sl=Math.hypot(sx,sy)||1;step(b,{x:t.x+sx/sl*.65,y:t.y+sy/sl*.65},.93);
  if(dist(b,t)<1.85)contestBlock(b,t,tick,memory,engaged,record,'run',carrier);
  const k=remaining.indexOf(t);if(k>=0)remaining.splice(k,1);}
 for(const b of [...blockers].filter(b=>!plan?.has(b.id)).sort((a,b)=>dist(a,carrier)-dist(b,carrier))){
  const candidates=remaining.filter(p=>dist(b,p)<18&&(p.x-carrier.x)*forward>-5);
  if(!candidates.length){step(b,{x:carrier.x+forward*5,y:b.y},.82);continue;}
  candidates.sort((a,c)=>dist(b,a)+dist(a,carrier)*.35-dist(b,c)-dist(c,carrier)*.35);
  const target=candidates[0];remaining.splice(remaining.indexOf(target),1);
  // Step 55: wall off — set up between the defender and the ball carrier rather than straight in front.
  const sx=carrier.x-target.x,sy=carrier.y-target.y,sl=Math.hypot(sx,sy)||1;
  step(b,{x:target.x+sx/sl*.65,y:target.y+sy/sl*.65},.93);
  if(dist(b,target)<1.85){
   contestBlock(b,target,tick,memory,engaged,record,'run',carrier);
  }
 }
}
// Shared contact outcome: ratings determine the chance; the caller owns the seeded RNG.
export function tackleReach(carrier:Athlete,defender:Athlete,gathering=false,afterCatch=false){
 const distance=dist(carrier,defender),dx=carrier.x-defender.x,dy=carrier.y-defender.y;
 const closing=distance>0?(defender.vx*dx+defender.vy*dy)/distance:0;
 // Step 62: a defender running stride for stride just behind (keeping pace at full speed) lunges for the ankles — he
 // used to trail a breakaway 2–3 yd back all the way to the end zone without ever being allowed to dive.
 const pace=Math.hypot(defender.vx,defender.vy);
 // Step 69: a receiver still securing the catch (`gathering`, GATHER_TICKS after it) is wrapped up out to 1.9 yd — the
 // defender breaking on the ball used to arrive in a dive and miss half the time.
 // Step 68: the long lunge is for a trailer (carrier running away from him); a defender meeting him head-on
 // used to launch from 3 yd and miss, so he closes to wrap-up range instead.
 const trailing=distance>0?(carrier.vx*dx+carrier.vy*dy)/distance:0;
 return distance<=1.25||distance<=1.9&&gathering||afterCatch&&distance<=THROW.afterCatchReach&&closing>=THROW.afterCatchClosing?'normal':distance<=1.9&&closing>=3.5?'dive':distance<=LUNGE_REACH&&closing>=0&&pace>=5&&trailing>=TRAIL_LUNGE?'dive':null;
}
/** Step 62: how far a trailing defender at full speed can lunge for a shoestring tackle (yd). Step 65: 2.4 → 3 — trailers hovered at 2.5 yd for 30 ticks behind breakaways. */
export const INT_BASE=.04,SHIELD_FACTOR=.3,SHIELD_REACH=2.5,LEAD_WINDOW=true,CAP_PENALTY=3,ZONE_CARRY=2,ZONE_QUARTER=7,ZONE_MAX_DEPTH=25,READ_CRASH=1.5,KEY_BITE=.45,KEY_COMMIT_TICKS=6,KEEP_PATH_TICKS=16,KEY_BITE_CONTAIN=.25,LUNGE_REACH=3,TRAIL_LUNGE=0,GATHER_TICKS=4,DIVE_CONTACT=1,DIVE_SLIDE_FRAMES=4;
/** Step 137: closer than this a missed tackler still got a hand on the carrier. Beyond it he only dived past: the runner
 * breaks stride to avoid him but does not stumble, and there is no contact, strip or foul (he used to stumble with the
 * tackler up to 3 yd away). */
export const TOUCH_RANGE=1.3;
/** Step 139: with a missed diver out of the play for two seconds, a dive misses a little less often than before (.16 → .12)
 * and costs the runner more of his stride (keeps 35% instead of 72%), so that the others can close. Runs keep about 4.3 yd. */
export const DIVE_RISK=.12,DIVE_BREAK=.35,DIVE_AT_PASSER=.04;
export function attemptTackle(carrier:Athlete,defender:Athlete,roll:number,dive=false,moveModifier=0){
 const chance=clamp(.6+(defender.rating.strength+defender.rating.skill-carrier.rating.strength-carrier.rating.skill)*.004-(dive?DIVE_RISK:0)-moveModifier-((carrier.elevation??0)>.4&&dive?.12:0)+(carrier.landingUntil!==undefined?.08:0)+matchSkillRank(defender.rating.skills,'Sure Tackle')*.025-matchSkillRank(carrier.rating.skills,'Bulldozer')*.018,.15,.9);
 // Step 139: a carrier on the ground only has to be touched.
 const made=roll<chance||grounded(carrier),touched=made||dist(carrier,defender)<=TOUCH_RANGE;
 if(touched)carrier.contactPose=made?'down':'stumble';defender.contactPose=dive?(made?'dive':'dive-miss'):(made?'tackle':'miss');
 if(touched)carrier.contactTarget=defender.id;defender.contactTarget=carrier.id;
 if(made){clearAirborne(carrier);carrier.vx=0;carrier.vy=0;defender.vx=0;defender.vy=0;}
 else{const keep=dive?DIVE_BREAK:.72;carrier.vx*=keep;carrier.vy*=keep;defender.vx*=.25;defender.vy*=.25;}
 return made;
}
/**
 * Step 127 (owner report 2026-12-29: "the players were nowhere near my player and he still got tackled"): a made tackle
 * is finished by contact. The carrier used to drop on the tick the defender launched, up to 3 yd away, and the diver
 * slid in afterwards (on kick returns never). Now he stays on his feet and covers his last yards to `toX` while the
 * defender closes the gap, and goes down when he is reached (DIVE_CONTACT). The others run out their stride.
 * The tackle roll and the spot are decided before; this only plays them out. `record` stores one frame per tick.
 */
export function wrapUp(carrier:Athlete,tackler:Athlete,toX:number,players:readonly Athlete[],record:()=>void){
 const from={x:carrier.x,y:carrier.y},start={x:tackler.x,y:tackler.y},to={x:toX,y:carrier.y},gap=dist(start,to);
 const n=gap<=DIVE_CONTACT+(tackler.contactPose==='dive'?0:.25)?0:Math.min(DIVE_SLIDE_FRAMES,Math.max(1,Math.ceil((gap-DIVE_CONTACT)/.9)));
 if(!n){carrier.x=toX;return;}
 const reached={x:to.x+(start.x-to.x)/gap*DIVE_CONTACT,y:to.y+(start.y-to.y)/gap*DIVE_CONTACT};
 // A man already diving forward is on his way down by himself.
 const upright=!forwardDiving(carrier);
 if(upright){delete carrier.contactPose;delete carrier.contactTarget;carrier.vx=(toX-from.x)/(n*TICK_SECONDS);}
 for(let k=1;k<=n;k++){
  const u=k/n;carrier.x=from.x+(to.x-from.x)*(1-(1-u)**2); // he slows down as he is caught
  tackler.x=start.x+(reached.x-start.x)*u;tackler.y=start.y+(reached.y-start.y)*u;
  for(const p of players)if(p!==carrier&&p!==tackler){
   p.vx*=.8;p.vy*=.8;const next={x:clamp(p.x+p.vx*TICK_SECONDS,-10,110),y:clamp(p.y+p.vy*TICK_SECONDS,-.25,FIELD_WIDTH+.25)};
   if(players.every(q=>q===p||dist(q,next)>=1.08||dist(q,next)>=dist(q,p))){p.x=next.x;p.y=next.y;}
  }
  if(k===n){carrier.vx=0;carrier.contactPose='down';carrier.contactTarget=tackler.id;}
  record();
 }
}
// Contextual moves are attempted only at genuine tackle range. No position
// teleportation or immunity; the defender still gets a bounded tackle roll.
export type MoveMemory=Map<string,{until:number;attempts:number}>;
// A deliberate forward dive is a commitment to go down, not an evasive leap.
// It is selected only with a reachable marker and imminent pursuit.
export const FORWARD_DIVE_TICKS=5;
export const forwardDiving=(p:Athlete)=>p.movePose==='forward-dive';
export function shouldForwardDive(p:Athlete,threats:Athlete[],forward:number,target:number){
 const remaining=(target-p.x)*forward,speed=p.vx*forward;
 if(forwardDiving(p)||grounded(p)||p.airUntil!==undefined||p.landingUntil!==undefined||p.contactPose||speed<3.5||Math.abs(p.vy)>speed*.75||(p.rating.fatigue??0)>=85||p.x<=0||p.x>=100||p.y<2.5||p.y>FIELD_WIDTH-2.5)return false;
 if(remaining<=0||remaining>speed*.34)return false;
 return threats.some(q=>q.team!==p.team&&dist(p,q)>1.65&&dist(p,q)<3.6&&
  // Defender in the path, or a pursuer closing from the side/behind.
  ((q.x-p.x)*forward>0||((q.vx-p.vx)*(p.x-q.x)+(q.vy-p.vy)*(p.y-q.y))>0));
}
export function startForwardDive(p:Athlete,tick:number){
 p.movePose='forward-dive';p.moveStart=tick;p.moveUntil=tick+FORWARD_DIVE_TICKS;
 p.vy*=.65;p.moveAngle=Math.atan2(p.vy,p.vx)*180/Math.PI;
}
export function stepForwardDive(p:Athlete){
 // Use the actual remaining momentum. Separation and tackle attempts still run.
 p.x=clamp(p.x+p.vx*TICK_SECONDS,-10,110);p.y=clamp(p.y+p.vy*TICK_SECONDS,-.25,FIELD_WIDTH+.25);
 p.vx*=.85;p.vy*=.85;
}
export function landForwardDive(p:Athlete,tick:number){
 p.moveUntil=tick;delete p.contactTarget;p.contactPose='down';p.vx=0;p.vy=0;clearAirborne(p);
}
export function cancelForwardDive(p:Athlete){
 if(!forwardDiving(p))return;
 delete p.movePose;delete p.moveStart;delete p.moveUntil;delete p.moveAngle;
}
export function chooseCarrierMove(carrier:Athlete,defender:Athlete,tick:number,forward:number,memory:MoveMemory,roll:()=>number,dive=false):{kind:CarrierMove;modifier:number;side:number}|null{
 const prior=memory.get(carrier.id);
 const speed=Math.hypot(carrier.vx,carrier.vy),fatigue=carrier.rating.fatigue??0;
 if(forwardDiving(carrier)||grounded(carrier)||(carrier.elevation??0)>0||carrier.landingUntil!==undefined||(prior?.until??0)>tick||(prior?.attempts??0)>=3||speed<2.4||fatigue>=90||carrier.x<=0||carrier.x>=100||carrier.y<2||carrier.y>FIELD_WIDTH-2||!tackleReach(carrier,defender))return null;
 const agility=carrier.rating.agility??carrier.rating.acceleration,elusiveness=carrier.rating.elusiveness??carrier.rating.skill,power=carrier.rating.power??carrier.rating.strength;
 const leverage=(defender.x-carrier.x)*forward,side=defender.y>=carrier.y?-1:1;
 if(roll()>=clamp(.16+(Math.max(elusiveness,power)-50)*.006-fatigue*.002,.05,.46))return null;
 let kind:CarrierMove;
 const jump=carrier.rating.jumping??agility;
 if(dive&&leverage>.35&&Math.abs(defender.y-carrier.y)<1.15&&speed>=3.5&&jump>=75&&fatigue<65&&roll()<.40){
  kind=jump>=90&&agility>=88&&fatigue<35&&roll()<.06?'flip':jump>=86&&roll()<.28?'leap':'hurdle';
 }else if(dive)kind=agility>=78?'spin':'juke';
 else if(leverage>0&&power>=78&&power>elusiveness+5)kind='truck';
 else if(leverage>-.4&&power>=66&&Math.abs(defender.y-carrier.y)>.45&&power>=elusiveness-8)kind='stiff-arm';
 else if(agility>=83&&elusiveness>=80&&roll()<.24)kind='double-juke';
 else if(agility>=72&&Math.abs(defender.y-carrier.y)<.7)kind='spin';
 else kind='juke';
 const physical=kind==='truck'||kind==='stiff-arm',aerial=isAerialMove(kind),skill=physical?power:aerial?jump*.7+agility*.3:elusiveness*.6+agility*.4;
 const opponentSkill=physical?defender.rating.strength:defender.rating.skill;
 const modifier=clamp(.09+(skill-opponentSkill)*.0025-fatigue*.0015-(kind==='double-juke'?.035:0)+(physical?matchSkillRank(carrier.rating.skills,'Bulldozer')*.018:0),-.08,.23);
 memory.set(carrier.id,{until:tick+(aerial?18:12),attempts:(prior?.attempts??0)+1});
 return {kind,modifier,side};
}
export function applyCarrierMove(carrier:Athlete,defender:Athlete,move:NonNullable<ReturnType<typeof chooseCarrierMove>>,made:boolean,tick:number,forward:number){
 carrier.movePose=move.kind;carrier.moveStart=tick;carrier.moveUntil=tick+6;carrier.moveSide=move.side;carrier.moveAngle=forward===1?0:180;
 if(made)return; // down pose takes precedence in the renderer
 if(isAerialMove(move.kind)){
  const duration=move.kind==='flip'?9:move.kind==='leap'?8:6;
  carrier.moveUntil=tick+duration;carrier.airStart=tick;carrier.airUntil=tick+duration;carrier.airPeak=move.kind==='flip'?1.15:move.kind==='leap'?1:.75;carrier.elevation=.12;
  carrier.vx=forward*Math.max(1.8,Math.abs(carrier.vx));carrier.vy*=.5;return;
 }
 const physical=move.kind==='truck'||move.kind==='stiff-arm';
 if(physical){carrier.vx=forward*Math.max(Math.abs(carrier.vx),1.6);defender.vx*=.55;defender.vy*=.55;}
 else{carrier.vy=clamp(carrier.vy+move.side*(move.kind==='double-juke'?2.4:1.8),-5,5);}
}
export function moveFumbleRisk(carrier:Athlete,move:ReturnType<typeof chooseCarrierMove>){
 if(!move)return forwardDiving(carrier)?clamp(.008-((carrier.rating.ballSecurity??carrier.rating.skill)-50)*.00007,0,.012):(carrier.elevation??0)>0?.012:0;
 return clamp(.002+((carrier.rating.fatigue??0)*.00007)+(isAerialMove(move.kind)?.01:move.kind==='double-juke'||move.kind==='spin'?.003:0)-((carrier.rating.ballSecurity??carrier.rating.skill)-50)*.00007,0,.02);
}
// Contact-driven fumble and strip rates. Step 58: cut to about a third — they compound over every attempt in a pile,
// and runs fumbled ~10% of the time (NFL: about 1% of carries).
/**
 * Step 58: yards a tackled carrier falls forward — 0.3 base, +0.12 per yd/s of downhill speed, ±0.015 per point of
 * strength over the tackler, 0–2 yd. Deterministic (no draw).
 */
export function fallForward(carrier:Athlete,tackler:Athlete,forward:number){
 return clamp(.3+Math.max(0,carrier.vx*forward)*.12+(carrier.rating.strength-tackler.rating.strength)*.015,0,2);
}
/** Where a tackled carrier comes down after falling forward: never in the end zone he is running to. */
export function fallSpot(carrier:Athlete,tackler:Athlete,forward:number){
 const fall=fallForward(carrier,tackler,forward);
 return forward>0?Math.min(99.5,Math.max(carrier.x,carrier.x+fall)):Math.max(.5,Math.min(carrier.x,carrier.x-fall));
}
export function fumbleChance(carrier:Athlete,defender:Athlete,dive=false){
 return clamp(.008+(defender.rating.strength+defender.rating.skill-carrier.rating.strength-carrier.rating.skill)*.0002+(dive?.003:0)-matchSkillRank(carrier.rating.skills,'Iron Grip')*.0015,.002,.03);
}
export function stripChance(carrier:Athlete,defender:Athlete){
 return clamp(.003+(defender.rating.skill-carrier.rating.skill)*.0001+(defender.rating.strength-carrier.rating.strength)*.00006-matchSkillRank(carrier.rating.skills,'Iron Grip')*.0006,.0005,.012);
}
// Locate the first actual exit from the playable rectangle, including end zones.
export function looseBallExit(from:Point,to:Point,team:Team,originX:number){
 const hits:{t:number;axis:'x'|'y';edge:number}[]=[];
 for(const [axis,edge] of [['x',-10],['x',110],['y',0],['y',FIELD_WIDTH]] as const){
  const delta=to[axis]-from[axis];
  if(!delta)continue;
  if((edge===-10||edge===0)?to[axis]>edge:to[axis]<edge)continue;
  const t=(edge-from[axis])/delta;if(t>=0&&t<=1)hits.push({t,axis,edge});
 }
 hits.sort((a,b)=>a.t-b.t);
 const hit=hits[0];if(!hit)return null;
 const x=from.x+(to.x-from.x)*hit.t,y=from.y+(to.y-from.y)*hit.t;
 const boundary:FumbleBoundary|undefined=x<=0||x>=100?{team,kind:(x<=0)===(team==='home')?'safety':'touchback'}:undefined;
 const spot=boundary?clamp(x,0,100):direction(team)*(x-originX)>0?originX:x;
 return {x:clamp(x,-10,110),y:clamp(y,0,FIELD_WIDTH),spot:clamp(spot,0,100),boundary};
}
// Independent foul RNG preserves ordinary gameplay randomness. Rates are provisional
// per pre-snap opportunity or first actual blocking contact, not per animation tick.
/** Hard count (owner request 2026-12-21): pre-snap foul multipliers when the QB uses it. */
export const HARD_COUNT_DEFENSE=3,HARD_COUNT_OFFENSE=1.25;
/**
 * Whether the QB uses a hard count this snap: 45% when 2 yd or less to gain (or goal to go inside the 3), else 12%.
 * Deterministic per play seed (hash, no RNG draw).
 */
/** Pre-snap motion pace (yd/s). */
export const MOTION_YPS=8,MOTION_ROTATE=.25,MOTION_READ_TICKS=2,JET_MESH_GAP=2,JET_EDGE=14,JET_DEPTH=2,AROUND_DEPTH=5.5;
/**
 * Owner request 2026-12-21: whether and how a play uses pre-snap motion — 35% of base plays (inside/counter run,
 * short pass, play-action, RPO, read-option). Runs: `zip` (slot/TE in tight on his side, an extra blocker). Passes:
 * `across` (in front of the QB), `orbit` (behind the back) or `out` (back motions wide). Deterministic (hash, no RNG draw).
 */
export function planMotion(offense:Offense,seed:number):{who:'slot'|'te'|'rb';kind:'zip'|'across'|'orbit'|'out'|'jet'|'around'}|null{
 // Step 64: the jet sweep is built on jet motion — the slot is at full speed across the formation when the ball is snapped.
 if(offense==='jet-sweep')return {who:'slot',kind:'jet'};
 // Step 66: the end-around too — a deeper loop behind the quarterback, at speed when the ball is snapped.
 if(offense==='end-around')return {who:'slot',kind:'around'};
 if(!['inside-run','counter-run','short-pass','play-action','rpo','read-option'].includes(offense))return null;
 if(shedHash('offense','motion',seed)>=.35)return null;
 const pick=shedHash('offense','motion-who',seed),pass=offense==='short-pass'||offense==='play-action'||offense==='rpo';
 // Motion fits the call: on runs the slot or tight end zips in tight on his side as an extra blocker; on passes he goes
 // across in front of the QB or orbits behind the back, or the back motions out wide.
 if(!pass)return {who:pick<.5?'slot':'te',kind:'zip'};
 if(pick<.3&&offense==='short-pass')return {who:'rb',kind:'out'}; // play-action and RPO need the back for the fake
 return {who:pick<.65?'slot':'te',kind:shedHash('offense','motion-path',seed)<.5?'across':'orbit'};
}
export function hardCountUsed(m:Match,seed:number){
 const toGain=Math.abs(m.lineToGain-m.ball);
 return shedHash(m.possession,'hard-count',seed)<(toGain<=2?.45:.12);
}
export function foulChance(r:Rating,contact=false){
 const discipline=r.discipline??70,composure=r.composure??70;
 return clamp((contact?.0015:.0007)+(100-discipline)*(contact?.00011:.000055)+(100-composure)*.000025,.0003,contact?.016:.009);
}
// Contextual personal-foul risk, sampled once per player per play.
/** Chance a QB forces a throw to the deepest receiver instead of the most open: 0 unless ambition exceeds respect by more than 10; at most 12%. */
export function selfishThrowChance(r:Rating){return r.ambition===undefined||r.respect===undefined?0:clamp((r.ambition-r.respect-10)/250,0,.12);}
export function personalFoulChance(r:Rating){
 return clamp(.0008+(100-(r.discipline??70))*.00009+(100-(r.composure??70))*.00005+(100-(r.temperament??70))*.00004+(r.frustration??0)*.00005,.0005,.025);
}
/** Step 61: within this distance of the catch point, the intended receiver and defenders may share space. */
export const CONTEST_RADIUS=2.5;
/** Step 62: speed a carrier keeps each tick he squeezes past a blocked defender. */
export const SQUEEZE_KEEP=.95,RUN_PUSH_MIN=.02;
/** Step 61: the QB's read of how much separation a target loses per second the ball is in the air; pass speed (yd/s). */
export const FLIGHT_CLOSE_YPS=3,PASS_SPEED=23; // Step 67: 2 → 3 (play-action vs zone threw 12% interceptions)
/** Step 67: openness bonus per yard downfield when ranking targets (was 0.07 — it pulled the ball deep). */
export const QB_DEPTH_BONUS=.02;
export function separatePlayers(players:Athlete[],carrierId?:string|null,contest?:{id:string;to:Point}|null,occupied?:ReadonlySet<string>){
 // Opposing and friendly bodies cannot occupy the same centre; retain tackle reach.
 // Step 55: a ball carrier slides past his own teammates — the teammate is moved aside and the
 // carrier keeps his momentum. Contact with opponents is unchanged.
 for(let pass=0;pass<2;pass++)for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  const a=players[i],b=players[j],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),gap=1.08;
  if(len>=gap||Math.abs((a.elevation??0)-(b.elevation??0))>.6)continue;
  // Step 139: a man on the ground stays where he fell; the one on his feet steps around him.
  if(grounded(a)||grounded(b)){
   if(grounded(a)&&grounded(b))continue;
   const up=grounded(a)?b:a,flat=up===a?b:a,side=up.y>=flat.y?1:-1;
   up.y=clamp(up.y+side*Math.min(.3,gap-len),-.25,FIELD_WIDTH+.25);continue;
  }
  // Step 61: with a pass in the air, the intended receiver and defenders near the catch point contest the same spot
  // instead of shoving each other out of catch range (the catch contest decides who wins the ball).
  if(contest&&a.team!==b.team&&(a.id===contest.id||b.id===contest.id)&&dist(a.id===contest.id?a:b,contest.to)<CONTEST_RADIUS)continue;
  const nx=len>1e-6?dx/len:0,ny=len>1e-6?dy/len:1,shift=(gap-len)/2;
  // Step 62: …and past defenders tied up in a block (`occupied`) — they can still tackle him, but no longer wall him off
  // (runs used to stall in a pile of blocked bodies at the line).
  const other=a.id===carrierId?b:a;
  const slide=carrierId&&(a.id===carrierId||b.id===carrierId)&&(a.team===b.team||occupied?.has(other.id))?(a.id===carrierId?'a':'b'):null;
  if(slide){const o=slide==='a'?b:a,c=slide==='a'?a:b,sign=slide==='a'?1:-1;o.x=clamp(o.x+sign*nx*shift*2,-10,110);o.y=clamp(o.y+sign*ny*shift*2,-.25,FIELD_WIDTH+.25);
   if(o.team!==c.team){c.vx*=SQUEEZE_KEEP;c.vy*=SQUEEZE_KEEP;} // squeezing past a blocked defender costs speed
   continue;}
  a.x=clamp(a.x-nx*shift,-10,110);a.y=clamp(a.y-ny*shift,-.25,FIELD_WIDTH+.25);
  b.x=clamp(b.x+nx*shift,-10,110);b.y=clamp(b.y+ny*shift,-.25,FIELD_WIDTH+.25);
  const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
  if(closing>0){a.vx-=nx*closing*.5;a.vy-=ny*closing*.5;b.vx+=nx*closing*.5;b.vy+=ny*closing*.5;}
 }
}
export type CatchStyle='normal'|'jump'|'one-hand'|'dive';
export function passHeight(progress:number){const t=clamp(progress,0,1);return Math.max(.18,1.45*(1-t)+.18*t+1.65*Math.sin(Math.PI*t));}
/** Step 72: base catch chance for a receiver (0.37 → 0.41; uncontested balls were caught ~60% of the time) and the
 * depth of the outside routes on the short pass (9 → 7 yd: completions averaged ~17 yd against zone). */
export const CATCH_BASE=.41,SHORT_OUT_DEPTH=7;
/** Step 79: an open receiver (no defender within OPEN_RADIUS yd) adds OPEN_BONUS to his catch chance (cap OPEN_CAP).
 * Ball placement (THROW) now carries most incompletions: spread grows per yard of air and under pressure (an unblocked
 * rusher within `pressureRadius`), and a share of throws miss outright by `missMin`–`missMin+missSpan` yd. After the catch,
 * a defender within `afterCatchReach` yd wraps up the receiver (pass catchers only — runs keep the 1.25-yd reach). */
export const COUNTER_BITE=.4,COUNTER_BITE_TICKS=8;
/** Step 82: Cover-1 "spin" — against the blitz, the deep safeties rotate with motion behind the quarterback (around/orbit)
 * by SPIN_RATE × its sideways travel (zone and deep coverage keep MOTION_ROTATE; jet and other motions leave the blitz
 * still). The end-around's runner used to get outside every blitzer with the single safety stuck in the middle. */
export const SPIN_RATE=1.25;
export const RUN_READ={base:10,perSkill:.08,min:3,max:12} as const;
// Step 84: in deep coverage the three linebackers read the read-option mesh from 4 yd over the box (squeezed to 60% of
// their drop spacing: ±7 yd, the zone box spots) instead of dropping 7 yd at the snap — the keep never met anyone.
export const MESH_READ={depth:4,squeeze:.6} as const;
export const SNAP_WIN_TICKS=6;export const SNAP={win:.14,perLeverage:.003,escape:6} as const;
let blockSeed=0;
export const OPEN_RADIUS=2,OPEN_BONUS=.25,OPEN_CAP=.96,FIGHT_REACH=3,FIGHT_FACTOR=.35;
export const THROW={pressureRadius:3,spreadPerYard:.02,pressureSpread:1.1,missBase:.04,missPerPoint:.003,missPerYard:.014,missPressure:.04,missMin:2.2,missSpan:2.5,afterCatchReach:1.8,afterCatchClosing:0} as const;
export function catchOpportunity(p:Athlete,ball:Point&{height?:number},defense:boolean){
 if(grounded(p))return null;
 const range=dist(p,ball),height=ball.height??.18,skill=(defense?p.rating.interception:p.rating.catching)??p.rating.skill;
 const fatigue=p.rating.fatigue??0,vertical=1.65+(p.elevation??0);
 if(ball.y<0||ball.y>FIELD_WIDTH||ball.x< -10||ball.x>110||p.y<0||p.y>FIELD_WIDTH||p.x< -10||p.x>110||height>vertical||height<.10)return null;
 let style:CatchStyle=(p.elevation??0)>.15?'jump':'normal';
 let penalty=style==='jump'?.07:0;
 if(range>1.45){
  if(range<=2.15&&skill>=80&&fatigue<80&&height>=.85){style='one-hand';penalty=.23;}
  else if(range<=2.3&&height<=.8&&fatigue<80&&Math.hypot(p.vx,p.vy)>=2&&(p.vx*(ball.x-p.x)+p.vy*(ball.y-p.y))>0){style='dive';penalty=.28;}
  else return null;
 }
 const chance=clamp((defense?INT_BASE:CATCH_BASE)+skill*.005-range*.11-penalty-fatigue*.0015+(p.rating.clutch??0)*.015,.04,.94);
 return {player:p,style,chance,priority:skill*.012-range*.45+(p.elevation??0)*.35};
}
export function contestCatch(receiver:Athlete|Athlete[],defenders:Athlete[],ball:Point&{height?:number},roll:()=>number,shielded:(p:Athlete)=>boolean=()=>false,intended?:Athlete){
 const rec=(Array.isArray(receiver)?receiver:[receiver]).map(p=>catchOpportunity(p,ball,false)).filter((p):p is NonNullable<typeof p>=>p!==null).sort((a,b)=>b.priority-a.priority||a.player.id.localeCompare(b.player.id))[0];
 // Step 78: a defender coming from behind the receiver (`shielded`) has to reach around him — mostly a breakup, rarely a pick.
 const defense=defenders.map(p=>{const c=catchOpportunity(p,ball,true);return c&&shielded(p)?{...c,chance:c.chance*SHIELD_FACTOR}:c;}).filter((p):p is NonNullable<typeof p>=>p!==null).sort((a,b)=>b.priority-a.priority||a.player.id.localeCompare(b.player.id))[0];
 // Step 79: an open receiver (no defender within OPEN_RADIUS) catches a reachable ball far more surely — real receivers
 // drop ~5% of catchable uncontested balls; the shared formula gave them only ~60-67%.
 const open=!!rec&&!defenders.some(q=>dist(q,rec.player)<OPEN_RADIUS);
 if(rec&&open)rec.chance=Math.min(OPEN_CAP,rec.chance+OPEN_BONUS);
 // Step 79: the intended receiver just out of reach of the ball (within FIGHT_REACH) still fights for it — mostly a
 // breakup. Defenders trailing in man used to pick off ~40% of the balls thrown a step past the receiver.
 if(defense&&!rec&&intended&&dist(intended,ball)<FIGHT_REACH)defense.chance*=FIGHT_FACTOR;
 const contested=!!rec&&!!defense;
 const candidates=[rec,defense].filter((p):p is NonNullable<typeof p>=>p!=null).sort((a,b)=>b.priority-a.priority||a.player.id.localeCompare(b.player.id));
 // One shared possession contest, at most one catch; a failed attempt never awards possession automatically.
 for(const candidate of candidates){const bonus=contested?(candidate===rec?matchSkillRank(candidate.player.rating.skills,'Sticky Hands')*.035:matchSkillRank(candidate.player.rating.skills,'Lockdown')*.025):0;if(roll()<clamp(candidate.chance-(contested?.18:0)+bonus,.03,open&&candidate===rec?OPEN_CAP:.94))return {...candidate,contested};}
 return null;
}
// One legal defensive touch redirects the live forward pass; no automatic possession.
export type TippedFlight={from:Point;to:Point;start:number;duration:number;height:number};
export function deflectionChance(p:Athlete,ball:Point&{height?:number}){
 if(grounded(p))return 0;
 const h=ball.height??0,r=dist(p,ball);
 if(ball.x< -10||ball.x>110||ball.y<0||ball.y>FIELD_WIDTH||h<.45||h>1.9+(p.elevation??0)||r>1.5||p.y<0||p.y>FIELD_WIDTH||p.x< -10||p.x>110)return 0;
 const skill=p.rating.interception??p.rating.skill;
 return clamp(.07+skill*.003+(p.elevation??0)*.08-r*.09-(p.rating.fatigue??0)*.001+matchSkillRank(p.rating.skills,'Lockdown')*.015,.015,.42);
}
export function redirectPass(ball:Point&{height?:number},from:Point,tick:number,roll:()=>number):TippedFlight{
 const dx=ball.x-from.x,dy=ball.y-from.y,len=Math.hypot(dx,dy)||1;
 const angle=Math.atan2(dy/len,dx/len)+(roll()-.5)*2.8;
 const travel=2+roll()*4;
 return {from:{x:ball.x,y:ball.y},to:{x:ball.x+Math.cos(angle)*travel,y:ball.y+Math.sin(angle)*travel},start:tick,duration:6+Math.floor(roll()*5),height:ball.height??.5};
}
export function tippedHeight(f:TippedFlight,progress:number){
 const t=clamp(progress,0,1);
 return Math.max(.12,f.height*(1-t)+.12*t+1.05*Math.sin(Math.PI*t));
}
type Flight={from:Point;to:Point;target:string;start:number;duration:number;passer?:string;tip?:TippedFlight;/** Step 87: a throwaway — out of bounds past the line, played by nobody. */away?:boolean};
export function simulateScrimmage(m:Match,o:Options):Replay{
 blockSeed=o.seed;
 if(m.phase!=='scrimmage'||m.ball<=0||m.ball>=100)throw new Error('INVALID_PHASE');
 if(!['inside-run','short-pass','play-action','rpo','read-option','counter-run','reverse','end-around','jet-sweep','flea-flicker','halfback-pass','double-pass','hook-lateral','wildcat','statue-of-liberty','fake-punt','fake-field-goal'].includes(o.offense)||!isDefense(o.defense)||!Number.isInteger(o.seed)||o.seed<0||o.seed>0xffffffff)throw new Error('INVALID_OPTIONS');
 const missRandom=rng((o.seed^0x41434355)>>>0);
 const random=rng(o.seed),players=formation(m,o.ratings,o.defensePackage,o.offenseFormation),off=players.slice(0,11),def=players.slice(11);
 const designedRun=['inside-run','counter-run','read-option'].includes(o.offense); // Step 63: zone scheme up front
 const qb=off[0],rb=off[1],line=off.slice(2,7),receivers=off.slice(7),d=direction(m.possession),goal=d===1?100:0,own=100-goal,center=FIELD_WIDTH/2;
 const playAction=o.offense==='play-action',option=o.offense==='rpo'||o.offense==='read-option',passing=['short-pass','play-action','rpo','flea-flicker','halfback-pass','double-pass','hook-lateral'].includes(o.offense);
 const fakePunt=o.offense==='fake-punt',fakeFG=o.offense==='fake-field-goal',fakeKick=fakePunt||fakeFG;
 // Step 59: per-snap alignment variety (disguise, splits). Step 59b: it comes from the game state, not the play seed,
 // so players take these spots during the reset after the previous play (`snapFormation`) and the snap follows the call.
 if(!fakeKick)varyAlignment(off,def,m.ball,direction(m.possession),o.alignmentSeed??alignmentSeed(m));
 const halfback=o.offense==='halfback-pass',doublePass=o.offense==='double-pass',hook=o.offense==='hook-lateral';
 const wildcat=o.offense==='wildcat',statue=o.offense==='statue-of-liberty';
 // A legal backfield direct snap, with the quarterback split wide off the line.
 if(wildcat){rb.x=clamp(m.ball-d*4.5,-9,109);rb.y=center;qb.x=clamp(m.ball-d*1.8,-9,109);qb.y=center+14;}
 if(statue){receivers[2].x=clamp(m.ball-d*4,-9,109);receivers[2].y=center-4;}
 let statueFakeTick:number|null=null;
 let kickFakeTick:number|null=null,kickDecision:'run'|'pass'|null=null;
 if(fakeKick){
  qb.role=fakePunt?'P':'K';qb.rating=rating(qb.role,o.ratings?.O1);qb.x=clamp(m.ball-d*(fakePunt?14:9),-9,109);qb.y=center+(fakeFG?2:0);
  if(fakeFG){rb.x=clamp(m.ball-d*7,-9,109);rb.y=center;}
  for(const [i,p] of def.entries()){if(fakePunt&&i>=6){p.x=clamp(m.ball+d*(i===10?42:20+(i-6)*4),-9,109);p.y=5+(i-6)*(FIELD_WIDTH-10)/4;}else if(fakeFG){p.x=clamp(m.ball+d*(i<7?1.2:3),-9,109);p.y=center+(i-5)*3.2;}}
 }
 const fakeCarrier=fakeFG?rb:qb;
 const hookReceiver=receivers[0],trailer=receivers[2];let hookCatchTick:number|null=null,hookUsed=false,forwardThrown=false;
 const counter=o.offense==='counter-run',reverse=o.offense==='reverse',endAround=o.offense==='end-around',jet=o.offense==='jet-sweep',flea=o.offense==='flea-flicker',misdirection=counter||reverse||endAround||jet;
 // Slot receiver aligns closer for the actual exchange; no mid-play teleport.
 if(reverse){receivers[2].x=clamp(m.ball-d*4,-9,109);receivers[2].y=center-3.5;} // jet and end-around: from the slot, in motion (Steps 64, 66)
 if(doublePass){receivers[2].x=clamp(m.ball-d*6.5,-9,109);receivers[2].y=center-3.5;}
 type LateralFlight={from:Point;to:Point;start:number;duration:number;receiver:Athlete;sender:Athlete;kind:'flea'|'double'|'hook'};
 let lateral:LateralFlight|null=null,fleaReturned:number|null=null,doubleReceived:number|null=null;
 const sweep=receivers[2],exchangeRandom=rng((o.seed^0x52554e53)>>>0);
 let firstExchange:number|null=null,secondExchange:number|null=null,counterCut=false,exchangeAborted=false;
 const sellSide=1;let counterRead=false,runSeen=-1;
 let scramble:{to:Point;tick:number;open:boolean}|null=null;const scrambleTried=new Set<string>();
 let optionDecision:'handoff'|'keep'|'pass'|null=null;
 const optionRandom=rng((o.seed^0x4f50544e)>>>0),readRandom=rng((o.seed^0x52454144)>>>0);
 const fakeRandom=rng((o.seed^0x50414354)>>>0),biters=new Map<string,number>();let fakeTick:number|null=null;
 let loose:{vx:number;vy:number;start:number;team:Team;originX:number}|null=null;
 // Defensive alignment depends on the selected defensive call, not on
 // the opponent's hidden offensive call. Special-teams disguises retain their alignment.
 if(!fakeKick){
   if(o.defense==='blitz'){for(const q of def.slice(4,6))q.x=clamp(m.ball+d*1.9,-9,109);}
   if(o.defense==='run-contain'){def[0].y=center-6;def[3].y=center+6;for(const q of def.slice(4,7))q.x=clamp(m.ball+d*2.7,-9,109);}
   if(o.defense==='deep-coverage'){for(const q of def.slice(7,9))q.x=clamp(m.ball+d*6,-9,109);for(const q of def.slice(9))q.x=clamp(m.ball+d*16,-9,109);}
 }
 const snapTarget=wildcat||fakeFG?rb:qb;
 let holder:Athlete|null=snapTarget,flight:Flight|null=null,ball:Ball={x:snapTarget.x,y:snapTarget.y,holder:snapTarget.id,flight:false},tick=0,turned=false,attempted=wildcat,recovered=false;
 const frames:Frame[]=[],events:SimEvent[]=[];
 const foulRandom=rng((o.seed^0x50454e41)>>>0),checkedBlocks=new Set<string>(),checkedPersonal=new Set<string>(),checkedInterference=new Set<string>();
 let foul:Penalty|undefined,opposingFoul:Penalty|undefined,latePassChecked=false;
 const flag=(f:Penalty)=>{if(!foul)foul=f;else if(!opposingFoul&&f.team!==foul.team&&!f.deadBall&&!foul.deadBall)opposingFoul=f;};
 const contactLog=new Map<string,Contact>();
 const recordContact=(a:Athlete,b:Athlete,intensity:number)=>{
 if(intensity===.45&&!turned&&!opposingFoul){const key=a.id+':'+b.id;if(!checkedBlocks.has(key)){checkedBlocks.add(key);if(a.team===m.possession&&foul?.team!==a.team&&foulRandom()<foulChance(a.rating,true))flag({code:(b.vx*a.vx+b.vy*a.vy>0&&((a.x-b.x)*b.vx+(a.y-b.y)*b.vy)<-.5&&foulRandom()<.35)?'illegal-block':'offensive-holding',team:a.team,player:a.id,spot:clamp(a.x,0,100)});if(b.team!==m.possession&&foul?.team!==b.team&&foulRandom()<foulChance(b.rating,true)*.5)flag({code:'defensive-holding',team:b.team,player:b.id,spot:clamp(b.x,0,100)});}}
 if(!o.trackContacts)return;const key=[a.id,b.id].sort().join(':');const previous=contactLog.get(key);if(!previous||previous.intensity<intensity)contactLog.set(key,{a:a.id,b:b.id,intensity});};
 const emit=(kind:SimEvent['kind'],p?:Athlete,spot=ball.x)=>events.push({tick,kind,player:p?.id,spot:clamp(spot,0,100)});
 const gesture=(p:Athlete,pose:NonNullable<Athlete['ballPose']>,target:Point,duration:number)=>{
  p.ballPose=pose;p.ballPoseUntil=tick+duration;p.ballPoseAngle=Math.atan2(target.y-p.y,target.x-p.x)*180/Math.PI;
 };
 const frame=()=>{const f:Frame={tick,players:players.map(({rating:_,...p})=>({...p})),ball:{...ball}};if(frames.at(-1)?.tick===tick)frames[frames.length-1]=f;else frames.push(f);};
 const closeIn=(carrier:Athlete,q:Athlete,toX:number)=>wrapUp(carrier,q,toX,players,()=>{tick++;attach();frame();});
 const attach=()=>{if(holder)ball={x:holder.x,y:holder.y,holder:holder.id,flight:false,height:holder.elevation??0}};
 // Step 74: the whistle came before the snap (false start, offside, delay of game): no play, no time off, nothing to
 // decline. The flinch/whistle frames advance the tick, so tick===0 alone used to miss these and offered a phantom decline.
 let preSnapWhistle=false;
 const finish=(kind:SimEvent['kind'],p?:Athlete,incomplete=false,exit?:ReturnType<typeof looseBallExit>):Replay=>{
   if(p&&holder===p&&forwardDiving(p)&&kind!=='tackle'&&kind!=='sack')landForwardDive(p,tick);
   attach();emit(kind,p);frame();
   const elapsed=Math.max(1,Math.ceil(tick*TICK_SECONDS)),spot=exit?.spot??clamp(ball.x,0,100);
   // Only completed ordinary plays with possession retained and time remaining
   // are eligible for this first dead-ball enforcement slice.
   if(!foul&&!turned&&!exit&&!incomplete&&p&&holder===p&&tick>0&&elapsed<m.seconds&&spot>0&&spot<100&&(m.down<4||(spot-m.lineToGain)*d>=0)&&['tackle','out-of-bounds','sack'].includes(kind)){
     const pursuer=def.filter(q=>dist(q,p)<1.9&&q.id!==p.contactTarget&&Math.hypot(q.vx,q.vy)>1.5).sort((a,b)=>dist(a,p)-dist(b,p))[0];
     if(pursuer&&foulRandom()<personalFoulChance(pursuer.rating)*.6){
       foul={code:'late-hit',team:pursuer.team,player:pursuer.id,spot,deadBall:true};
     }else if((p.rating.frustration??0)>=40&&foulRandom()<personalFoulChance(p.rating)*.5){
       // Separately sample a deliberate retaliatory choice, not an inference from the flag.
       foul={code:'unsportsmanlike',team:p.team,player:p.id,spot,deadBall:true,intent:foulRandom()<clamp(((p.rating.frustration??0)-(p.rating.discipline??70)*.5)/100,.05,.8)?'deliberate':'undetermined'};
     }
   }
   const original:UnpenalizedResult=incomplete?{kind:'incomplete',elapsed}:turned?{kind:'turnover',spot,elapsed,...(exit?.boundary?{fumbleBoundary:exit.boundary}:{})}:{kind:'dead-ball',spot,elapsed,...(exit?.boundary?{fumbleBoundary:exit.boundary}:{})};
   const result:Result=foul&&opposingFoul&&!turned&&tick>0&&original.kind!=='turnover'?{kind:'offsetting',fouls:[foul,opposingFoul],elapsed}:foul?{kind:'penalty',foul,elapsed:tick===0||preSnapWhistle?0:elapsed,...(tick>0&&!preSnapWhistle?{original}:{}),...(foul.deadBall?{play:{kind:'dead-ball' as const,spot,elapsed}}:{})}:original;
   if(foul)events.push({tick,kind:'penalty',player:foul.player,spot:foul.spot,foul});
   if(result.kind==='offsetting'){const f=result.fouls[1];events.push({tick,kind:'penalty',player:f.player,spot:f.spot,foul:f});}
   return {seed:o.seed,frames,events,result,endReason:foul?'penalty':kind,...(motionFrames.length?{motion:motionFrames}:{}),...(o.trackContacts?{contacts:[...contactLog.values()]}:{})};
 };
 const sightAdjust=o.offense==='short-pass'&&o.defense==='blitz'&&hotReadSpotted(off[0],o.seed,BLITZ_HOT_SPOT);
 const lanes=[-19,19,-11,7]; // route lanes (y offset from center); a receiver in motion takes the lane he motioned to
 const route=(p:Athlete,t:number):Point=>{
   if(hook&&p===hookReceiver){const depth=Math.min(8,t*7);return {x:clamp(m.ball+d*(t<1.35?depth:6.7),-8,108),y:center-16};}
   if(hook&&p===trailer)return {x:clamp(hookReceiver.x-d*2.8,-8,108),y:hookReceiver.y+3.5};
   const i=receivers.indexOf(p),side=i===0||i===2?-1:1;
   const depth=Math.max(HOT_ROUTE.min,(i===2?6:i===3?5:o.offense==='short-pass'?SHORT_OUT_DEPTH:9)-(sightAdjust?HOT_ROUTE.cut:0));
   const progress=Math.min(depth,t*6.8);
   // Step 57: on the short pass the routes settle after the break (hitches/outs, 1 yd/s); on play-action the two inside
   // receivers settle as checkdowns while the outside pair push deep (3.5 yd/s), as do all routes on other passes.
   const drift=o.offense==='short-pass'||o.offense==='play-action'&&i>=2?1:3.5;
   return {x:clamp(m.ball+d*(t<depth/6.8?progress:depth+(t-depth/6.8)*drift),-8,108),y:clamp(center+(lanes[i]??0)+(t>depth/6.8?(t-depth/6.8)*side*-4:0),1,FIELD_WIDTH-1)};
 };
 const nearest=(p:Point,group:Athlete[])=>group.reduce((a,b)=>dist(p,a)<=dist(p,b)?a:b);
 let manMatch:Map<string,Athlete>|null=null,blitzMatch:Map<string,Athlete>|null=null;
 let caughtAt:{id:string;tick:number}|null=null;
 let optionKey:Athlete|null=null,keyBites=false,keepTick:number|null=null;
 // Only the current possessor behind the line may release a forward pass.
 const launchForward=(passer:Athlete,targets:Athlete[],minOpen=0)=>{
   if(holder!==passer||turned||recovered||forwardThrown||(passer.x-m.ball)*d>=0||flight||lateral)return false;
   const eligible=targets.filter(p=>p!==passer&&(p.x-m.ball)*d>1);
   if(!eligible.length)return false;
   const recognition=matchSkillRank(passer.rating.skills,'Eagle Eye')+matchSkillRank(passer.rating.skills,'Field Commander');
   // Step 57: separation counts only as far as the throwing lane is clear — a defender sitting under the route takes the
   // ball first (rushers within 3 yd of the passer are thrown over and ignored).
   // Step 78: judge the window toward the catch point — the lead spot the ball is thrown to — not where the receiver
   // stands now. A crosser running past an underneath defender showed a clean lane to his current spot while the ball
   // went through the defender (most interceptions vs zone: a lone defender in front, the receiver 4–7 yd away).
   const leadCap=o.offense==='short-pass'&&passer===qb&&!fakeKick?3:Infinity;
   const catchPoint=(p:Athlete)=>leadPoint(p,Math.max(3,Math.ceil(dist(passer,p)/PASS_SPEED/TICK_SECONDS))*TICK_SECONDS,leadCap);
   const separation=(p:Athlete)=>LEAD_WINDOW?Math.min(throwWindow(passer,p,def),throwWindow(passer,catchPoint(p),def)):throwWindow(passer,p,def);
   // Step 61: when choosing a target, defenders close while a long ball is in the air — count ~2 yd of separation lost
   // per second of flight. (Whether to throw at all still goes by the separation he sees.)
   // Step 77: a defender sitting over the top of the route (within 3 yd across, up to 4 yd deeper) caps it: the ball has
   // to beat him too, so the QB counts that receiver CAP_PENALTY yd less open and checks down.
   const capped=(p:Athlete)=>def.some(q=>Math.abs(q.y-p.y)<3&&(q.x-p.x)*d>0&&(q.x-p.x)*d<4);
   const arriving=(p:Athlete)=>separation(p)-dist(passer,p)/PASS_SPEED*FLIGHT_CLOSE_YPS-(capped(p)?CAP_PENALTY:0);
   const openness=(p:Athlete)=>arriving(p)*(1+recognition*.045)+(p.x-m.ball)*d*QB_DEPTH_BONUS;
   eligible.sort((a,b)=>openness(b)-openness(a));
   // Step 56 progression: with minOpen set, hold the ball while nobody has that much separation.
   if(minOpen>0&&separation(eligible[0])<minOpen)return false;
   const isQB=passer===qb;let p=eligible[0];
   // Selfish play (Step 53): a glory-seeking QB sometimes passes up the open man and forces it to the deepest other receiver.
   // Zero chance means no random draw at all, so replays without these traits are unchanged.
   const forceChance=isQB&&!fakeKick&&eligible.length>1?selfishThrowChance(passer.rating):0;
   if(forceChance>0&&random()<forceChance){p=eligible.slice(1).reduce((a,b)=>(b.x-m.ball)*d>(a.x-m.ball)*d?b:a);emit('forced-throw',passer);}
   const accuracy=isQB&&!fakeKick?passer.rating.skill:clamp(passer.rating.skill*.65+passer.rating.strength*.12,30,78);
   const speed=isQB&&!fakeKick?23:17+passer.rating.strength*.035;
   const duration=Math.max(3,Math.ceil(dist(passer,p)/speed/TICK_SECONDS));
   const error=(100-accuracy)*.045*(isQB&&!fakeKick?1:1.45)*(1-matchSkillRank(passer.rating.skills,'Eagle Eye')*.045)*(1-(passer.rating.clutch??0)*.035);
   // Step 57: on the short pass the QB leads the receiver by at most 3 yd (he is settling, not sprinting deep).
   const aim=leadPoint(p,duration*TICK_SECONDS,o.offense==='short-pass'&&isQB&&!fakeKick?3:Infinity);
   // Step 79: ball placement carries most incompletions, as in real football — the spread grows with the throw's length
   // and under pressure, and a share of throws miss outright (overthrown, behind, at the feet). Drawn from a separate
   // stream so the play's other random draws are unchanged.
   const rush=Math.min(99,...def.filter(q=>!engaged.has(q.id)).map(q=>dist(q,passer))),pressured=rush<THROW.pressureRadius;
   const air=dist(passer,aim),spread=error*(1+air*THROW.spreadPerYard)*(pressured?THROW.pressureSpread:1);
   let ex=(random()-.5)*spread,ey=(random()-.5)*spread;
   const missChance=clamp((THROW.missBase+(100-accuracy)*THROW.missPerPoint+air*THROW.missPerYard+(pressured?THROW.missPressure:0))*(isQB&&!fakeKick?1:1.45),0,.45);
   if(missRandom()<missChance){const a=missRandom()*Math.PI*2,r=THROW.missMin+missRandom()*THROW.missSpan;ex+=Math.cos(a)*r;ey+=Math.sin(a)*r;}
   const target={x:clamp(aim.x+ex,-9,109),y:clamp(aim.y+ey,-.25,FIELD_WIDTH+.25)};
   flight={from:{x:passer.x,y:passer.y},to:target,target:p.id,start:tick,duration,passer:passer.id};
   forwardThrown=true;gesture(passer,'throw',target,6);gesture(p,'receive',passer,Math.max(3,duration+2));attach();emit('throw',passer);holder=null;attempted=true;ball={x:passer.x,y:passer.y,holder:null,flight:true};return true;
 };
 // Step 87: throw it away — past the line and out of bounds beyond the receiver nearest a sideline.
 const throwAway=(passer:Athlete,targets:Athlete[])=>{
   if(holder!==passer||turned||recovered||forwardThrown||(passer.x-m.ball)*d>=0||flight||lateral)return false;
   const out=targets.filter(p=>p!==passer&&(p.x-m.ball)*d>0);if(!out.length)return false;
   // Step 93: inside the tackle box the ball must land near an eligible receiver: he throws at the feet of the one with
   // the most room, unless he panics (GROUNDING roll by skill) and throws it out of bounds anyway — intentional grounding.
   const inBox=Math.abs(passer.y-center)<=GROUNDING.box;
   const grounded=inBox&&shedHash(passer.id,'grounding',o.seed)<clamp(GROUNDING.base-(passer.rating.skill-50)*GROUNDING.perSkill,GROUNDING.min,GROUNDING.max);
   let r=out.reduce((a,b)=>Math.min(b.y,FIELD_WIDTH-b.y)<Math.min(a.y,FIELD_WIDTH-a.y)?b:a);
   let to={x:clamp(Math.max((r.x-m.ball)*d,3)*d+m.ball+d*2,-9,109),y:r.y<center?-THROWAWAY.beyond:FIELD_WIDTH+THROWAWAY.beyond};
   if(inBox&&!grounded){const room=(q:Athlete)=>Math.min(...def.map(z=>dist(z,q)));r=out.reduce((a,b)=>room(b)>room(a)?b:a);
    const back=Math.hypot(r.x-passer.x,r.y-passer.y)||1;to={x:r.x-(r.x-passer.x)/back*GROUNDING.short,y:clamp(r.y-(r.y-passer.y)/back*GROUNDING.short,.5,FIELD_WIDTH-.5)};}
   if(grounded)flag({code:'intentional-grounding',team:passer.team,player:passer.id,spot:clamp(passer.x,0,100)});
   flight={from:{x:passer.x,y:passer.y},to,target:r.id,start:tick,duration:Math.max(3,Math.ceil(dist(passer,to)/23/TICK_SECONDS)),passer:passer.id,away:true};
   forwardThrown=true;gesture(passer,'throw',to,6);attach();emit('throw',passer);emit('throwaway',passer);holder=null;attempted=true;ball={x:passer.x,y:passer.y,holder:null,flight:true};return true;
 };
 const tackleCooldown=new Map<string,number>(),moveMemory:MoveMemory=new Map();
 const moveRandom=rng((o.seed^0x4d4f5645)>>>0),catchRandom=rng((o.seed^0x43415443)>>>0),tipRandom=rng((o.seed^0x54495053)>>>0);
 const checkedTips=new Set<string>();
 const contacts=new Map<string,number>(),engaged=new Set<string>(),blockMemory:BlockMemory=new Map();
 // Owner request 2026-12-21: the hard count — the QB varies his cadence to draw the defense offside (more often on
 // short yardage); his own line is a little jumpier too. Decided by hash (no RNG draw); the foul draws are unchanged.
 // Owner request 2026-12-21: pre-snap motion (recorded as negative-tick frames before the snap).
 const motionFrames:Frame[]=[];
 const triedForBall=new Set<string>(); // defenders who already tried for the ball in flight (Step 61)
 let coverageRead=false; let rbWide=false; // the back motioned out wide: he runs a route down his side instead of returning to the backfield // the motion told the QB man (a defender trailed) or zone (a safety rotated)
 const motionPlan=fakeKick?null:planMotion(o.offense,o.seed);
 if(motionPlan){
   const mover=motionPlan.who==='rb'?rb:receivers[motionPlan.who==='slot'?2:3];
   // Two legs: a step off the line (front of the QB) or around behind the back (orbit), then across. He is moving
   // sideways — never toward the line — at the snap, as the rules require.
   const kind=motionPlan.kind,x0=mover.x,y0=mover.y,side=Math.sign(y0-center)||1;
   const laneX=kind==='around'?m.ball-d*AROUND_DEPTH:kind==='jet'?m.ball-d*JET_DEPTH:kind==='out'?m.ball-d*2.5:m.ball-d*(kind==='zip'?1.2:kind==='across'?1.6:7.5);
   // Jet: he arrives at the snap 2 yd short of the quarterback, still sprinting, so the handoff comes on the run.
   const y1=kind==='jet'||kind==='around'?qb.y+side*JET_MESH_GAP:kind==='out'?clamp(center-side*15,3,FIELD_WIDTH-3):kind==='zip'?center+side*8:center-(y0-center)*.5;
   const turn={x:laneX,y:y0+(y1-y0)*.15};
   const legs:[Point,Point][]=[[{x:x0,y:y0},turn],[turn,{x:laneX,y:y1}]];
   const lengths=legs.map(([a,b])=>dist(a,b)),total=lengths.reduce((a,b)=>a+b,0),ticks=Math.max(10,Math.ceil(total/MOTION_YPS/TICK_SECONDS));
   const at=(u:number)=>{let s=u*total;for(let k=0;k<legs.length;k++){if(s<=lengths[k]||k===legs.length-1){const [a,b]=legs[k],f=lengths[k]?Math.min(1,s/lengths[k]):1;return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};}s-=lengths[k];}return legs[legs.length-1][1];};
   // Defense: in man, the defender across from him trails if he reads it (skill); otherwise he stays and the matchups can
   // cross at the snap.
   const back=def.slice(4),shadow=back.reduce((a,b)=>dist(a,mover)<=dist(b,mover)?a:b);
   const trails=o.defense==='man'&&shedHash(shadow.id,'motion-read',o.seed)<clamp(.3+shadow.rating.skill*.006,.3,.9);
   const start=new Map(back.map(q=>[q.id,{x:q.x,y:q.y}]));const shadowDy=shadow.y-y0;
   for(let k=0;k<=ticks;k++){
     tick=k-ticks-1;if(k===0)emit('motion',mover);const u=k/ticks,pt=at(u),prev=mover.x,prevY=mover.y;
     mover.x=pt.x;mover.y=pt.y;mover.vx=(mover.x-prev)/TICK_SECONDS;mover.vy=(mover.y-prevY)/TICK_SECONDS;
     // Coverage-specific reactions: man trails (if he reads it); zone and deep coverage rotate only the safeties a
     // quarter of the motion; run-contain holds; the blitz spins its safeties with motion behind the QB (Step 82).
     for(const q of back){const s0=start.get(q.id)!;
       if(o.defense==='man'){if(q===shadow&&trails){const ny=clamp(mover.y+shadowDy,1,FIELD_WIDTH-1);q.vy=(ny-q.y)/TICK_SECONDS;q.y=ny;}}
       else if((o.defense==='zone'||o.defense==='deep-coverage'||o.defense==='blitz'&&(kind==='around'||kind==='orbit'))&&def.indexOf(q)>=9){const ny=clamp(s0.y+(mover.y-y0)*(o.defense==='blitz'?SPIN_RATE:MOTION_ROTATE)*Math.min(1,u*1.5),1,FIELD_WIDTH-1);q.vy=(ny-q.y)/TICK_SECONDS;q.y=ny;}}
     if(k===Math.round(ticks*.4)&&trails)emit('motion-trail',shadow);
     coverageRead=trails||o.defense==='zone'||o.defense==='deep-coverage';
     frame();
   }
   motionFrames.push(...frames.splice(0));tick=0;
   for(const q of back){q.vx=0;q.vy=0;}
   mover.vx=0;mover.vy*=kind==='jet'||kind==='around'?1:.7; // still moving sideways at the snap: a running start (jet: full speed)
   if(motionPlan.who!=='rb'&&kind!=='zip'&&kind!=='jet'&&kind!=='around')lanes[receivers.indexOf(mover)]=mover.y-center;
   if(motionPlan.who==='rb')rbWide=true;
 }
 // Step 74: the play clock expired before the snap — the line stays set, the official whistles it dead.
 if(o.delayOfGame){preSnapWhistle=true;foul={code:'delay-of-game',team:m.possession,player:line[2].id,spot:m.ball};frame();tick=4;frame();return finish('whistle',line[2]);}
 const hard=!fakeKick&&hardCountUsed(m,o.seed);
 if(hard)emit('hard-count',qb);
 for(const p of players.filter(p=>['OL','DL'].includes(p.role))){
   const own=p.team===m.possession;
   if(foulRandom()<foulChance(p.rating)*(hard?own?HARD_COUNT_OFFENSE:HARD_COUNT_DEFENSE:1)){
     preSnapWhistle=true;foul={code:own?'false-start':'offside',team:p.team,player:p.id,spot:m.ball};frame();
     // Show the flinch: the offender lurches forward across his stance before the whistle.
     tick=4;p.x+=(own?d:-d)*1.2;p.vx=(own?d:-d)*3;frame();p.vx=0;
     return finish('whistle',p);
   }
 }
 emit('snap',snapTarget);if(wildcat){gesture(rb,'receive',line[2],4);emit('direct-snap',rb);}frame();
 for(tick=1;tick<=RUN_OUT_TICKS;tick++){
   if(tick>MAX_TICKS&&!(holder&&(turned||recovered||(holder.x-m.ball)*d>0)))break;
   const t=tick*TICK_SECONDS;
   engaged.clear();resetContactPoses(players);advanceAirborne(players,tick);markGrounded(players,engaged);
   for(const p of players)if((p.ballPoseUntil??0)<=tick){delete p.ballPose;delete p.ballPoseUntil;delete p.ballPoseAngle;}
   if(loose){
     const next={x:ball.x+loose.vx*TICK_SECONDS,y:ball.y+loose.vy*TICK_SECONDS};
     const exit=looseBallExit(ball,next,loose.team,loose.originX);
     if(exit){ball={x:exit.x,y:exit.y,holder:null,flight:false};turned=loose.team!==m.possession;return finish(exit.boundary?.kind??'out-of-bounds',undefined,false,exit);}
     ball={...next,holder:null,flight:false,loose:true};
     loose.vx*=.83;loose.vy*=.83;
     for(const p of players)step(p,ball,.92);
     separatePlayers(players,holder?.id,flight&&!flight.tip?{id:flight.target,to:flight.to}:null,engaged);
     // First eligible athlete secures the ball; either team can advance.
     const candidates=players.filter(p=>!grounded(p)&&dist(p,ball)<=1.35).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));
     if(tick-loose.start>=3&&candidates.length){
       holder=candidates[0];turned=holder.team!==m.possession;
       gesture(holder,'recover',ball,5);loose=null;attempted=true;recovered=true;
       contacts.clear();tackleCooldown.clear();blockMemory.clear();
       holder.vx=0;holder.vy=0;attach();emit('recovery',holder);
       for(const p of players)if(p.team!==holder.team&&dist(p,holder)<2)tackleCooldown.set(p.id,tick+3);
       frame();continue;
     }
     frame();continue;
   }
   // Assign each lineman a unique nearby defender; contact slows the defender, not teleports either player.
   const waitingKick=fakeKick&&!turned&&!recovered&&holder===fakeCarrier&&kickDecision!=='run'&&!forwardThrown;
   const liveRun=holder!==null&&!waitingKick&&(holder!==qb||recovered||optionDecision==='keep'||fakeKick&&kickDecision==='run');
   if(liveRun&&runSeen<0)runSeen=tick;
   const awaitingHalf=halfback&&!turned&&!recovered&&holder===rb&&firstExchange!==null&&tick-firstExchange<=22;
   const awaitingDouble=doublePass&&!turned&&!recovered&&holder===sweep&&doubleReceived!==null&&tick-doubleReceived<=18;
   const waitingPass=awaitingHalf||awaitingDouble;
   const awaitingHook=hook&&!hookUsed&&!turned&&!recovered&&holder===hookReceiver&&hookCatchTick!==null&&tick-hookCatchTick<=7;
   const awaitingFlea=flea&&!turned&&!recovered&&holder===rb&&firstExchange!==null&&fleaReturned===null&&tick-firstExchange<=22;
   const awaitingReverse=reverse&&!turned&&!recovered&&!exchangeAborted&&holder===rb&&firstExchange!==null&&secondExchange===null&&tick-firstExchange<=26;
   // Step 71: the read-option key — the end widest on the keep side — bites on the mesh (crashes on the back) with a
   // chance set by the QB's sell against his recognition; run-contain edges are coached to stay home.
   if(o.offense==='read-option'&&!optionKey){const front=def.slice(0,4);optionKey=front.reduce((a,b)=>b.y<a.y?b:a);
    const rec=optionKey.rating.skill+matchSkillRank(optionKey.rating.skills,'Field Commander')*6;
    keyBites=readRandom()<clamp(KEY_BITE+(qb.rating.skill-rec)*.006-(o.defense==='run-contain'?KEY_BITE_CONTAIN:0),.08,.75);}
   // The key is the read: nobody blocks him (the scheme used to put a lineman on him).
   const unread=(q:Athlete)=>!(o.offense==='read-option'&&q===optionKey&&!turned&&!recovered);
   const available=def.slice(0,7).filter(q=>unread(q)&&!grounded(q));
   const scheme=designedRun&&!turned&&!recovered&&tick<SCHEME_TICKS?zoneScheme(line,def.slice(0,7).filter(q=>unread(q)&&!grounded(q)),tick):undefined;
   if(scheme&&!(liveRun&&!awaitingFlea&&!waitingPass)){for(const b of line){const t=scheme.get(b.id);if(!t)continue;
     const ai=available.indexOf(t);if(ai>=0)available.splice(ai,1);step(b,{x:t.x-d*.6,y:t.y},.78);if(dist(b,t)<1.65)contestBlock(b,t,tick,blockMemory,engaged,recordContact,'run');}}
   for(const blocker of liveRun&&!awaitingFlea&&!waitingPass||scheme?[]:line){
     if(!available.length)break;
     const target=nearest(blocker,available);available.splice(available.indexOf(target),1);
     step(blocker,{x:target.x-d*.6,y:target.y},.78);
     if(dist(blocker,target)<1.65)contestBlock(blocker,target,tick,blockMemory,engaged,recordContact,passing||waitingKick?'pass':'run');
   }
   if(liveRun&&holder&&!awaitingFlea&&!waitingPass){blockAssignments((turned?def:off).filter(p=>p!==holder&&!(awaitingReverse&&p===sweep)&&!(awaitingHook&&p===trailer)),turned?off:def,holder,turned?-d:d,recordContact,engaged,blockMemory,tick,scheme);}
   for(const p of off){
     if(p===holder&&forwardDiving(p)){stepForwardDive(p);continue;}
     if(flight?.tip&&dist(p,flight.to)<11){step(p,flight.to,.94);continue;}
     // Step 56: the intended receiver tracks the ball once it is thrown (adjusts to the catch point) instead of running his route blind.
     // Step 57: …paced to arrive with the ball (see arrivalScale).
     if(flight&&!flight.tip&&!flight.away&&p.id===flight.target&&!lateral){step(p,flight.to,arrivalScale(p,flight.to,(flight.start+flight.duration*.9-tick)*TICK_SECONDS));continue;}
     if(waitingKick&&p===fakeCarrier){step(p,{x:clamp(m.ball-d*(fakePunt?14:7),-9,109),y:center},.6);continue;}
     if(waitingKick&&fakeFG&&p===qb){step(p,{x:rb.x-d*.8,y:rb.y+1.1},.82);continue;}
     if(statue&&p===sweep&&!turned&&!recovered&&holder===qb&&!attempted){step(p,{x:qb.x-d*1.2,y:qb.y-1.2},.85);continue;}
     if(p===sweep&&!recovered&&!turned&&(awaitingReverse||((reverse||endAround||jet)&&holder===qb&&!attempted))){
       // Receiver loops behind the line into the exchange point, not through the linemen.
       const behind=(p.x-m.ball)*d<=-2;
       const meet=awaitingReverse?{x:rb.x,y:rb.y-.5}:endAround||jet?{x:qb.x,y:qb.y-.5}:{x:m.ball-d*4.5,y:center+.5};
       step(p,behind?meet:{x:m.ball-d*4.5,y:p.y},.98);continue;
     }
     if(doublePass&&p===sweep&&!turned&&!recovered&&doubleReceived===null&&(holder===qb||lateral)){step(p,{x:m.ball-d*6.5,y:center-3.5},.72);continue;}
     if(awaitingHook&&p===trailer){step(p,{x:hookReceiver.x-d*2.8,y:hookReceiver.y+2.5},1);continue;}
     if(lateral?.kind==='hook'&&p===lateral.receiver){step(p,lateral.to,.85);continue;}
     if(liveRun&&!turned&&p!==holder&&!awaitingFlea&&!waitingPass)continue;
     if(line.includes(p)&&!turned&&p!==holder)continue;
     if(p===holder&&(p!==qb||recovered||optionDecision==='keep'||fakeKick&&kickDecision==='run')){
       if(statue&&p===sweep&&secondExchange!==null&&tick-secondExchange<=9){step(p,{x:m.ball+d*5,y:center-8},1);continue;}
       if(awaitingHook){step(p,{x:hookReceiver.x+d*.5,y:hookReceiver.y},.55);continue;}
       if(waitingPass){step(p,{x:m.ball-d*4.5,y:center+(awaitingHalf?3:-4)},.75);continue;}
       if(!turned&&!recovered&&p===rb&&firstExchange!==null){
         const age=tick-firstExchange;
         // Step 81: the linebackers read the counter step itself (the back's first step and the pulling guard), not the cut —
         // read at the cut, the fake fooled nobody: blitzers were already in the backfield and met the back there.
         if(counter&&!counterRead){counterRead=true;for(const q of def.slice(4,7)){if(exchangeRandom()<clamp(COUNTER_BITE+(p.rating.skill-q.rating.skill)*.006,.05,.65))biters.set(q.id,tick+COUNTER_BITE_TICKS);}}
         if(counter&&age<=5){step(p,{x:m.ball-d*3,y:center+sellSide*4},.85);continue;}
         if(counter&&!counterCut){counterCut=true;attach();emit('counter-cut',p);frame();}
         if(counter&&age<=14){step(p,{x:m.ball+d*6,y:center-sellSide*5},1);continue;}
         if(awaitingReverse){step(p,{x:m.ball-d*3.5,y:center+sellSide*2.5},.8);continue;}
         if(awaitingFlea){step(p,{x:m.ball-d*1.8,y:center+1},.8);continue;}
       }
       // Step 71: on a keep the QB attacks the edge outside the read key (who has crashed on the back) before reading
       // lanes; he used to cut back across the formation into the linemen shedding blocks.
       if(o.offense==='read-option'&&p===qb&&keepTick!==null&&tick-keepTick<=KEEP_PATH_TICKS&&!turned&&!recovered){step(p,{x:m.ball+d*3,y:Math.min(center-6,(optionKey?.y??center)-3)},1);continue;}
       if(!turned&&!recovered&&p===sweep&&secondExchange!==null&&tick-secondExchange<=10){step(p,endAround?{x:m.ball+d*1,y:center+Math.sign(p.vy||1)*JET_EDGE}:jet?{x:m.ball+d*1,y:center+Math.sign(p.vy||1)*JET_EDGE}:{x:m.ball+d*6,y:center-8},1);continue;} // Step 64: the jet runs flat to the edge (beyond the tight end), then turns up — it used to angle straight into the end // Step 58: the end-around carries the ball across to the far edge (it used to turn back into the pile at center-8)
       const threats=(turned?off:def).filter(q=>!engaged.has(q.id));
       const forward=threats.filter(q=>(q.x-p.x)*(turned?-d:d)>-1&&(q.x-p.x)*(turned?-d:d)<6);
       // Step 55: read the holes. Five lanes; bodies in the path (either team, blocked or not) count against a lane.
       const bodies=players.filter(q=>q!==p&&(q.x-p.x)*(turned?-d:d)>-.5&&(q.x-p.x)*(turned?-d:d)<8);
       const lane=[-6,-3,0,3,6].map(delta=>({x:p.x+(turned?-d:d)*7,y:clamp(p.y+delta,1,FIELD_WIDTH-1)}));
       // Step 70: only chasers (nobody more than a yard in front) — run straight for the goal line instead of veering away
       // from the man alongside (he cut up to 40° and gave the pursuit the angle).
       const dir=turned?-d:d,chasedOnly=!forward.some(q=>(q.x-p.x)*dir>1),straight=lane[2];
       if(chasedOnly&&!bodies.some(q=>segmentDistance(q,p,straight)<1.25)){step(p,straight,breakawayScale(p,threats));continue;}
       lane.sort((a,b)=>runLaneScore(b,forward,bodies,p)-runLaneScore(a,forward,bodies,p));step(p,lane[0],breakawayScale(p,threats));continue;
     }
     if(turned&&holder){step(p,pursuitPoint(p,holder),engaged.has(p.id)?.18:1);}
     else if(p===qb&&scramble&&holder===qb){
       // Keep reading the way out while he is behind the line.
       if((tick-scramble.tick)%2===0){const lane=scrambleLane(qb,m.ball,d,def.filter(q=>!engaged.has(q.id)),SCRAMBLE.keep);scramble.open=lane!==null;scramble.to=lane??scramble.to;}
       step(p,scramble.to,1);
     }
     else if(p===qb){const mesh=(playAction&&fakeTick===null||option&&optionDecision===null||(flea||halfback)&&firstExchange===null)&&!attempted&&holder===qb&&tick<=12;
       const pocket=statue?{x:m.ball-d*4,y:center}:flea&&firstExchange!==null&&fleaReturned===null?{x:m.ball-d*7.5,y:center}:{x:m.ball-d*(mesh?(o.offenseFormation==='under-center'?UNDER_CENTER_MESH:4.5):passing?5.5:3),y:center+(mesh?.5:0)};const escape=matchSkillRank(p.rating.skills,'Pocket Escape');const threats=def.filter(q=>!engaged.has(q.id));if(holder===qb&&passing&&!mesh&&escape&&threats.some(q=>dist(q,p)<3.5)){const lanes=[-3,0,3].map(y=>({x:pocket.x,y:center+y}));lanes.sort((a,b)=>laneScore(b,threats,p)-laneScore(a,threats,p));step(p,lanes[0],.72+escape*.055);}else step(p,holder===qb||awaitingFlea||lateral?pocket:ball,.72);}
     else if(p===rb){const mesh=holder===qb&&!attempted&&(o.offense==='inside-run'||(counter||reverse||(flea||halfback)&&firstExchange===null)&&!exchangeAborted||playAction&&fakeTick===null&&tick<=10||option&&optionDecision===null&&tick<=12);const sell=playAction&&fakeTick!==null&&tick-fakeTick<=8;step(p,rbWide&&!mesh&&!sell?{x:clamp(m.ball+d*(3+tick*TICK_SECONDS*4),-8,108),y:p.y+(p.y>center?1:-1)*.3}:mesh?{x:qb.x,y:qb.y+0.4}:sell?{x:m.ball+d*4,y:center+1.5}:{x:m.ball+d*3,y:center+5},.92);}
     else step(p,route(p,t),1+(passing&&t>.6?matchSkillRank(p.rating.skills,'Route Technician')*.022:0));
   }
   for(let i=0;i<def.length;i++){
     const p=def[i];
     if(p===holder){
       if(forwardDiving(p)){stepForwardDive(p);continue;}
       const targets=off.filter(q=>q!==p);
       const lanes=[-4,0,4].map(delta=>({x:p.x-d*7,y:clamp(p.y+delta,1,FIELD_WIDTH-1)}));
       lanes.sort((a,b)=>laneScore(b,targets,p)-laneScore(a,targets,p));step(p,lanes[0],breakawayScale(p,targets));continue;
     }
     if(turned){continue;}
     const rushing=(waitingKick?(fakePunt?i<6:true):i<4)||((o.offense==='inside-run'&&(i<4||i<7&&(runSeen>=0||shedHash(p.id,'lb-fire',o.seed)<LB_FIRE.chance)))||misdirection&&i<7)||Boolean(holder&&(holder!==qb||recovered||optionDecision==='keep'));
     // Step 59: the two edge defenders (ends of the line) keep contain on a runner who gets outside them.
     const edge=(i===0||i===3)&&liveRun&&holder&&!turned&&!recovered&&!engaged.has(p.id)?containPoint(p,holder,center,d):null;
     let target:Point;const chase=edge??(holder?pursuitPoint(p,holder):ball);
     if(statue&&!turned&&!recovered&&(biters.get(p.id)??0)>=tick)target={x:m.ball+d*6,y:center+12};
     else if((playAction&&holder===qb&&fakeTick!==null||(misdirection||flea)&&!turned&&!recovered)&&(biters.get(p.id)??0)>=tick)target=counter?{x:m.ball+d*1,y:center+4}:rb;
     else if(waitingKick&&fakePunt&&i>=6)target={x:clamp(m.ball+d*(i===10?42:20+(i-6)*4),-9,109),y:p.y};
     else if(!waitingKick&&o.defense==='blitz'&&!liveRun){
       // Six rushers, fewer underneath defenders. Once the ball is airborne,
       // the remaining coverage reacts to the actual target.
       // Step 73: Cover 1 behind the six-man pressure — the four non-rushers nearest the receivers at the snap play man
       // (paired nearest-first, as in man coverage), the fifth plays deep middle 3 yd over the deepest receiver. The old
       // look manned only the outside pair and left both inside receivers uncovered on every blitz.
       if(!blitzMatch){blitzMatch=new Map();const pool=def.slice(6);const left=[...receivers];
        while(left.length&&pool.length>1){let best:[Athlete,Athlete]|null=null;for(const r of left)for(const q of pool)if(!best||dist(r,q)<dist(best[0],best[1]))best=[r,q];
         blitzMatch.set(best![1].id,best![0]);left.splice(left.indexOf(best![0]),1);pool.splice(pool.indexOf(best![1]),1);}}
       const mine=blitzMatch.get(p.id);
       // Run reads keep the old fits (a hole player at 6 yd, two deep) — man defenders trailing blocking receivers to the line
       // stuffed every run.
       if(!passing){target=i<6?chase:i===6?{x:m.ball+d*6,y:center}:receivers[(i-7)%receivers.length];if(i>=9)target={x:m.ball+d*12,y:center+(i===9?-12:12)};}
       else target=i<6?chase:mine?manCoveragePoint(p,mine,d):{x:m.ball+d*Math.max(12,deepest(receivers,m.ball,d)+3),y:center};
     }
     else if(!waitingKick&&o.defense==='run-contain'){
       // Edge defenders retain outside leverage until the carrier threatens them.
       if((i===0||i===3)&&holder&&dist(p,holder)>3.1){
         const side=i===0?-1:1;
         target={x:holder.x+d*.8,y:clamp(center+side*7+(holder.y-center)*.45,1,FIELD_WIDTH-1)};
       }else if(liveRun||i<4)target=chase;
       // Step 57: the deep four still own zones against a pass (they used to stand at a depth and watch);
       // the three box linebackers stay home for the run.
       else if(i<7)target={x:m.ball+d*3,y:center+(i-5)*6};
       // Step 85: like zone's deep players (Step 77), the deep four carry vertical routes in their area — ZONE_CARRY yd over
       // the deepest receiver within ZONE_QUARTER yd across. At a fixed 6–9 yd, play-action ran free behind them (10.3 yd a play).
       else{const quarter=receivers.filter(r=>Math.abs(r.y-p.y)<ZONE_QUARTER);
        const depth=Math.max(i<9?6:9,Math.min(ZONE_MAX_DEPTH,deepest(quarter,m.ball,d)+ZONE_CARRY));
        target=zoneCoveragePoint({x:m.ball+d*depth,y:p.y},receivers,d);}
     }
     // Step 83: deep coverage is a pass-first shell — its secondary (def 7+) reads the run a beat late, by skill
     // (RUN_READ.base − 0.08 ticks per skill point above 50, RUN_READ.min–max), holding its drops until then. Designed runs
     // only: after a catch the receiver is played at once.
     else if(!waitingKick&&o.defense==='deep-coverage'&&(!liveRun||i>=7&&caughtAt===null&&tick<runSeen+clamp(Math.round(RUN_READ.base-(p.rating.skill-50)*RUN_READ.perSkill),RUN_READ.min,RUN_READ.max))){
       const meshRead=o.offense==='read-option'&&optionDecision===null&&i>=4&&i<7; // Step 84: the box reads the mesh
       target=i<3?chase:{x:m.ball+d*(meshRead?MESH_READ.depth:i<7?7:i<9?11:17),y:center+([-5,-12,0,12,-19,19,-10,10][i-3]??0)*(meshRead?MESH_READ.squeeze:1)};
     }
     else if(rushing)target=chase;
     else if(o.defense==='man'){
      // Step 56: matchups by alignment at the snap (nearest available defender per receiver); extras play deep middle.
      if(!manMatch){manMatch=new Map();const pool=def.slice(4);const left=[...receivers];
       while(left.length&&pool.length){let best:[Athlete,Athlete]|null=null;for(const r of left)for(const q of pool)if(!best||dist(r,q)<dist(best[0],best[1]))best=[r,q];
        manMatch.set(best![1].id,best![0]);left.splice(left.indexOf(best![0]),1);pool.splice(pool.indexOf(best![1]),1);}}
      const mine=manMatch.get(p.id);
      const extras=def.slice(4).filter(q=>!manMatch!.has(q.id));const k=extras.indexOf(p);
      // Unmatched defenders: underneath hook zones first (they cut off motion and sweeps), the last one deep middle,
      // staying 3 yd over the top of the deepest receiver (Step 59).
      target=mine?manCoveragePoint(p,mine,d):zoneCoveragePoint(k===extras.length-1&&extras.length>1?{x:m.ball+d*Math.max(12,deepest(receivers,m.ball,d)+3),y:center}:{x:m.ball+d*4,y:center+(k%2?7:-7)},receivers,d);
     }
     else{
      // Step 77: a deep zone player carries vertical routes in his quarter — his spot sinks to ZONE_CARRY yd over the deepest
      // receiver within ZONE_QUARTER yd of him across the field. At a fixed 10 yd, a route past ~17 yd left his area and
      // ran free behind him (play-action vs zone: 28% explosive).
      const zy=center+([-7,0,7,-19,19,-9,9][i-4]??0),quarter=i>=7?receivers.filter(r=>Math.abs(r.y-zy)<ZONE_QUARTER):[];
      const depth=i<7?5:Math.max(10,Math.min(ZONE_MAX_DEPTH,deepest(quarter,m.ball,d)+ZONE_CARRY));
      target=zoneCoveragePoint({x:m.ball+d*depth,y:zy},receivers,d);
     }
     if(o.offense==='read-option'&&keyBites&&p===optionKey&&optionDecision==='keep'&&keepTick!==null&&tick-keepTick<=KEY_COMMIT_TICKS&&!turned&&!recovered)target={x:m.ball+d*.5,y:center+1.5}; // committed to the dive: he takes the back
     if(o.offense==='read-option'&&optionDecision===null&&p===optionKey)target=keyBites?{x:m.ball+d*.5,y:center+1.5}:{x:m.ball+d*.5,y:center-6}; // bite on the back, or hold the edge for the QB
     // Step 57: breaking on the throw takes a reaction (5 ticks at skill 30 → 2 at 90) — it used to be instant.
     if(flight&&dist(p,flight.to)<9&&tick-flight.start>=breakReaction(p.rating.skill))target=flight.to;
     step(p,target,engaged.has(p.id)?.16:1+(tick<=8?matchSkillRank(p.rating.skills,'Field Commander')*.025:0));
   }
   separatePlayers(players,holder?.id,flight&&!flight.tip?{id:flight.target,to:flight.to}:null,engaged);
   if(waitingKick&&holder===fakeCarrier){
     if(kickFakeTick===null&&tick>=(fakePunt?8:5)){
       kickFakeTick=tick;gesture(qb,'kick',{x:qb.x+d*15,y:center},5);attach();emit('fake-kick',qb);frame();
     }
     if(kickFakeTick!==null&&tick-kickFakeTick>=3&&kickDecision===null){
       const threats=def.filter(q=>!engaged.has(q.id));
       const clear=(p:Point)=>Math.min(12,...threats.map(q=>dist(p,q)));
       const run=clear({x:fakeCarrier.x+d*4,y:fakeCarrier.y+3});
       const open=receivers.filter(p=>(p.x-m.ball)*d>1).reduce((n,p)=>Math.max(n,clear(p)),0);
       kickDecision=open>run+1&&open>2?'pass':'run';attach();emit(kickDecision==='pass'?'fake-kick-pass':'fake-kick-run',fakeCarrier);frame();
     }
     if(kickDecision==='pass'&&kickFakeTick!==null&&tick-kickFakeTick>=4){
       if(!launchForward(fakeCarrier,receivers)&&tick-kickFakeTick>=12){kickDecision='run';attempted=true;optionDecision='keep';attach();emit('fake-kick-run',fakeCarrier);frame();}
     }
     if(kickDecision==='run'){attempted=true;optionDecision='keep';}
   }
   if(holder===qb&&!attempted&&!fakeKick){
     if(statue&&statueFakeTick===null&&tick>=5&&(qb.x-m.ball)*d<0){
       statueFakeTick=tick;gesture(qb,'throw',{x:m.ball+d*10,y:center+15},6);attach();emit('fake-pass',qb);frame();
       for(const q of def.slice(4)){const recognition=q.rating.skill+matchSkillRank(q.rating.skills,'Field Commander')*6;if(exchangeRandom()<clamp(.36+(qb.rating.skill-recognition)*.006-(qb.rating.fatigue??0)*.002,.04,.65))biters.set(q.id,tick+5+Math.floor(exchangeRandom()*7));}
     }
     if(statue&&statueFakeTick!==null&&tick-statueFakeTick>=3&&tick<=19&&(qb.x-m.ball)*d<0&&(sweep.x-m.ball)*d<0&&(qb.x-sweep.x)*d>=.3&&dist(qb,sweep)<=2.25){
       gesture(qb,'handoff',sweep,4);gesture(sweep,'receive',qb,4);holder=sweep;attempted=true;secondExchange=tick;attach();emit('statue-handoff',sweep);frame();
     }
     if(statue&&tick>19&&!attempted){optionDecision='keep';attempted=true;attach();emit('option-keep',qb);frame();}
     if(o.offense==='inside-run'&&tick>=3&&dist(qb,rb)<=2.25){gesture(qb,'handoff',rb,4);gesture(rb,'receive',qb,4);holder=rb;attempted=true;attach();emit('handoff',rb);}
     if((counter||reverse||(flea||halfback)&&firstExchange===null)&&tick>=3&&tick<=18&&dist(qb,rb)<=2.25){
       gesture(qb,'handoff',rb,4);gesture(rb,'receive',qb,4);holder=rb;attempted=true;firstExchange=tick;attach();emit('handoff',rb);frame();
     }
     if((endAround||jet)&&tick>=1&&tick<=(jet?18:32)&&(qb.x-m.ball)*d<0&&(sweep.x-m.ball)*d<0&&dist(qb,sweep)<=2.25){
       gesture(qb,'handoff',sweep,4);gesture(sweep,'receive',qb,4);holder=sweep;attempted=true;secondExchange=tick;attach();emit(jet?'jet-handoff':'end-around-handoff',sweep);frame();
     }
     if(misdirection&&!attempted&&tick>(endAround?32:18)){
       exchangeAborted=true;optionDecision='keep';attempted=true;attach();emit('option-keep',qb);frame();
     }
     if(playAction&&fakeTick===null&&tick>=3&&tick<=10&&dist(qb,rb)<=2.25){
       fakeTick=tick;gesture(qb,'handoff',rb,5);gesture(rb,'receive',qb,5);
       emit('fake-handoff',qb);frame();
       // Only underneath defenders can bite; awareness and Field Commander resist deception.
       for(const p of def.slice(4,7)){
        const recognition=p.rating.skill+matchSkillRank(p.rating.skills,'Field Commander')*6;
        const sell=(qb.rating.skill+rb.rating.skill)/2;
        // Step 57: a linebacker in man coverage has eyes on his receiver — he bites half as often.
        if(fakeRandom()<clamp(.42+(sell-recognition)*.006-(qb.rating.fatigue??0)*.002,.08,.72)*(o.defense==='man'?.5:1))biters.set(p.id,tick+5+Math.floor(fakeRandom()*5));
       }
     }
     if(option&&optionDecision===null&&tick>=4&&(dist(qb,rb)<=2.25||tick>=12)){
       const mesh=dist(qb,rb)<=2.25;
       const threats=def.filter(p=>!engaged.has(p.id));
       const rbLane={x:m.ball+d*3,y:center+1.5};
       const clearance=(p:Point)=>Math.min(10,...threats.map(q=>dist(p,q)));
       const runSpace=clearance(rbLane);
       const open=receivers.filter(p=>(p.x-m.ball)*d>1).reduce((n,p)=>Math.max(n,clearance(p)),0);
       const uncertainty=(optionRandom()-.5)*(1.6-qb.rating.skill*.01);
       if(o.offense==='rpo')optionDecision=mesh&&runSpace>=open+uncertainty?'handoff':'pass';
       // Step 71: read the unblocked end on the keep side (the front defender widest toward qbLane): he crashes on the
       // back (closer to the back's lane than to the QB's) → keep; he stays home → hand off. Comparing open space in two
       // lanes always favoured the emptier outside lane, so the QB kept two times in three into a waiting edge.
       else{const key=optionKey??def[0];
        const toRb=dist(key,rb)||1,crash=(key.vx*(rb.x-key.x)+key.vy*(rb.y-key.y))/toRb;
        optionDecision=mesh&&crash<READ_CRASH+uncertainty*2?'handoff':'keep';}
       if(optionDecision==='keep')keepTick=tick;
       if(optionDecision==='handoff'){gesture(qb,'handoff',rb,4);gesture(rb,'receive',qb,4);holder=rb;attempted=true;attach();emit('handoff',rb);frame();}
       else if(optionDecision==='keep'){attempted=true;emit('option-keep',qb);frame();}
       else{emit('option-pass',qb);frame();}
     }
     // Fake consumes time: if mesh is missed, abort the fake and run a delayed pass.
     const release=flea?(fleaReturned??MAX_TICKS)+5:playAction?Math.max(20,(fakeTick??10)+12):option?13:15;
     if(doublePass&&tick>=4&&tick<=14&&!recovered&&doubleReceived===null&&(qb.x-sweep.x)*d>=1&&(qb.x-m.ball)*d<0&&(sweep.x-m.ball)*d<0&&dist(qb,sweep)<=8){
       const to:Point={x:sweep.x,y:sweep.y};lateral={from:{x:qb.x,y:qb.y},to,start:tick,duration:Math.max(3,Math.ceil(dist(qb,sweep)/17/TICK_SECONDS)),receiver:sweep,sender:qb,kind:'double'};
       gesture(qb,'throw',to,5);gesture(sweep,'receive',qb,6);attach();emit('double-lateral',qb);holder=null;attempted=true;ball={x:qb.x,y:qb.y,holder:null,flight:true,height:1};frame();
     }else if(passing&&!halfback&&!doublePass&&(!option||optionDecision==='pass')){
       // Step 56 QB read: throw on time to an open man; under pressure, throw hot early; otherwise
       // work the progression and hold for separation until the clock in his head runs out.
       const quick=matchSkillRank(qb.rating.skills,'Quick Release'),pressure=Math.min(99,...def.filter(q=>!engaged.has(q.id)).map(q=>dist(q,qb)));
       // A motion that gave the coverage away lets him throw on time: release 2 ticks sooner.
       const plan=qbReadPlan(tick,release-quick-(coverageRead?MOTION_READ_TICKS:0),pressure,qb.rating.skill,hotReadSpotted(qb,o.seed,o.defense==='blitz'?BLITZ_HOT_SPOT:0));
       const reason=pressure<SCRAMBLE.radius&&tick>=SCRAMBLE.from?'pressure':tick>=release+SCRAMBLE.late?'covered':null;
       if(!scramble&&!hook&&reason&&!scrambleTried.has(reason)&&(!option||optionDecision==='pass')){
         // Nobody open yet: a man with SCRAMBLE.throwOpen yards is still thrown to first.
         scrambleTried.add(reason);
         const to=shedHash(qb.id,'scramble-'+reason,o.seed)<scrambleChance(qb.rating,reason)?scrambleLane(qb,m.ball,d,def.filter(q=>!engaged.has(q.id))):null;
         if(to&&!launchForward(qb,[...receivers,rb],SCRAMBLE.throwOpen)){scramble={to,tick,open:true};attach();emit('scramble',qb);frame();}
       }
       if(scramble){
         // Past the line he is a runner. Behind it he keeps the ball while his lane is open, throws to a man who is clearly
         // open, and with the lane closed takes the first man he sees or, outside the pocket, throws it away.
         if((qb.x-m.ball)*d>=-.2){attempted=true;optionDecision='keep';}
         else if(holder===qb&&tick-scramble.tick>=4)launchForward(qb,[...receivers,rb],!scramble.open?SCRAMBLE.hurried:SCRAMBLE.runOpen);
       }
       else if(plan!==null&&holder===qb)launchForward(qb,hook?[hookReceiver]:[...receivers,rb],hook?0:plan); // the hook-and-lateral throw is designed: no progression
       if(!forwardThrown&&!(scramble&&(attempted||scramble.open||tick-scramble.tick<3||Math.abs(qb.y-center)<=GROUNDING.box))&&holder===qb&&!hook&&tick>=release-quick&&pressure<THROWAWAY.radius&&shedHash(qb.id,'throwaway',o.seed)<clamp(THROWAWAY.base+(qb.rating.skill-50)*THROWAWAY.perSkill,0,.9))throwAway(qb,[...receivers,rb]);
     }
     if((halfback||doublePass)&&holder===qb&&tick>18&&!attempted){optionDecision='keep';attempted=true;attach();emit('option-keep',qb);frame();}
   }
   if(awaitingReverse&&holder===rb&&firstExchange!==null&&tick-firstExchange>=3&&(rb.x-m.ball)*d<0&&(sweep.x-m.ball)*d<0&&dist(rb,sweep)<=2.25){
     gesture(rb,'handoff',sweep,4);gesture(sweep,'receive',rb,4);holder=sweep;secondExchange=tick;attach();emit('reverse-handoff',sweep);frame();
     for(const p of def.slice(4,7)){const recognition=p.rating.skill+matchSkillRank(p.rating.skills,'Field Commander')*6;if(exchangeRandom()<clamp(.36+(rb.rating.skill-recognition)*.006-(rb.rating.fatigue??0)*.002,.05,.65))biters.set(p.id,tick+4+Math.floor(exchangeRandom()*5));}
   }
   // Flea flicker: the RB must still possess the ball behind the line and
   // send it backwards to the QB. Treat a missed backward toss as a live loose ball.
   if(awaitingFlea&&holder===rb&&firstExchange!==null&&tick-firstExchange>=7&&(rb.x-qb.x)*d>=1&&(rb.x-m.ball)*d<0&&(qb.x-m.ball)*d<0&&dist(rb,qb)<=8){
     const to:Point={x:qb.x,y:qb.y};lateral={from:{x:rb.x,y:rb.y},to,start:tick,duration:Math.max(3,Math.ceil(dist(rb,qb)/17/TICK_SECONDS)),receiver:qb,sender:rb,kind:'flea'};
     gesture(rb,'throw',to,5);gesture(qb,'receive',rb,6);attach();emit('flea-lateral',rb);holder=null;
     ball={x:rb.x,y:rb.y,holder:null,flight:true,height:1};frame();
     for(const p of def.slice(4,7)){if(exchangeRandom()<clamp(.34+(rb.rating.skill-p.rating.skill)*.006,.05,.65))biters.set(p.id,tick+5);}
   }
   if(awaitingHook&&hookCatchTick!==null&&tick-hookCatchTick>=2&&holder===hookReceiver&&(hookReceiver.x-trailer.x)*d>=1&&dist(hookReceiver,trailer)<=6){
     const to:Point={x:trailer.x,y:trailer.y};lateral={from:{x:hookReceiver.x,y:hookReceiver.y},to,start:tick,duration:Math.max(3,Math.ceil(dist(hookReceiver,trailer)/17/TICK_SECONDS)),receiver:trailer,sender:hookReceiver,kind:'hook'};
     hookUsed=true;gesture(hookReceiver,'throw',to,5);gesture(trailer,'receive',hookReceiver,6);attach();emit('hook-lateral',hookReceiver);holder=null;ball={x:hookReceiver.x,y:hookReceiver.y,holder:null,flight:true,height:1};frame();
   }
   if(lateral){
     const f:LateralFlight=lateral;const progress=clamp((tick-f.start)/f.duration,0,1);
     ball={x:f.from.x+(f.to.x-f.from.x)*progress,y:f.from.y+(f.to.y-f.from.y)*progress,holder:null,flight:true,height:.7+.65*Math.sin(progress*Math.PI)};
     const opponentAtBall=def.filter(p=>!engaged.has(p.id)&&dist(p,ball)<=1.05&&(ball.height??0)<=1.65+(p.elevation??0)).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id))[0];
     if(opponentAtBall&&exchangeRandom()<.12+opponentAtBall.rating.skill*.004){
       holder=opponentAtBall;turned=true;recovered=true;attempted=true;lateral=null;gesture(holder,'receive',f.from,5);attach();emit('recovery',holder);frame();
     }else if(progress>=1){
       lateral=null;
       if(dist(f.receiver,ball)<=1.65&&exchangeRandom()<clamp(.65+f.receiver.rating.skill*.003-(f.receiver.rating.fatigue??0)*.001,.4,.96)){
         holder=f.receiver;if(f.kind==='flea'){attempted=false;fleaReturned=tick;}else if(f.kind==='double'){attempted=true;doubleReceived=tick;}else attempted=true;
         attach();emit(f.kind==='flea'?'flea-return':f.kind==='double'?'double-receive':'hook-receive',f.receiver);frame();
       }else{
         loose={vx:-d*2,vy:0,start:tick,team:m.possession,originX:ball.x};ball={x:ball.x,y:ball.y,holder:null,flight:false,loose:true};emit('fumble',f.sender);frame();continue;
       }
     }else{frame();continue;}
   }
   if(awaitingHalf&&firstExchange!==null&&tick-firstExchange>=8)launchForward(rb,receivers);
   if(awaitingDouble&&doubleReceived!==null&&tick-doubleReceived>=5)launchForward(sweep,[...receivers,rb]);
   if(flight){
     const f:Flight=flight;const progress=clamp((tick-f.start)/f.duration,0,1);
     // A defender arriving after release may make illegal contact with the passer.
     // Exclude immediate contact at release and normal blocks.
     if(!f.tip&&!foul&&!latePassChecked&&tick-f.start>=2&&tick-f.start<=7){
       const passer=off.find(p=>p.id===f.passer)??qb;
       const rusher=def.filter(q=>!engaged.has(q.id)&&dist(q,passer)<=1.35&&Math.hypot(q.vx,q.vy)>1.5).sort((a,b)=>dist(a,passer)-dist(b,passer))[0];
       if(rusher){latePassChecked=true;if(foulRandom()<personalFoulChance(rusher.rating)*.8){
         foul={code:'roughing-passer',team:rusher.team,player:rusher.id,spot:clamp(passer.x,0,100)};
         rusher.contactPose='tackle';rusher.contactTarget=passer.id;passer.contactPose='stumble';passer.contactTarget=rusher.id;
         recordContact(passer,rusher,.75);
       }}
     }
     ball={x:f.from.x+(f.to.x-f.from.x)*progress,y:f.from.y+(f.to.y-f.from.y)*progress,holder:null,flight:true,height:f.tip?tippedHeight(f.tip,progress):passHeight(progress)};
     const intended=off.find(p=>p.id===f.target)!;
     if(f.away){if(progress>=1){flight=null;ball={...ball,x:clamp(ball.x,-10,110),y:clamp(ball.y,0,FIELD_WIDTH),height:0,flight:false};return finish('incomplete',intended,true);}}else{
     const remaining=f.duration-(tick-f.start);
     if(remaining>=2&&remaining<=4){for(const p of [...(f.tip?off:[intended]),...def.filter(q=>!engaged.has(q.id))]){
      const jump=p.rating.jumping??p.rating.acceleration;
      if(p.airUntil===undefined&&p.landingUntil===undefined&&jump>=65&&(p.rating.fatigue??0)<80&&dist(p,f.to)<=2.8&&(f.tip?tippedHeight(f.tip,clamp(progress+.15,0,1)):passHeight(clamp(progress+.15,0,1)))>.9){
       p.airStart=tick;p.airUntil=tick+7;p.airPeak=.35+jump*.006;p.elevation=.08;gesture(p,'jump-catch',ball,7);
      }
     }}
     // Early contact with the intended receiver while the pass is still in flight.
     // Do not flag a normal contested catch at the arrival point.
     if(!f.tip&&!foul&&progress>=.15&&progress<.85){
       const target=off.find(p=>p.id===f.target)!;
       const nearby=def.filter(p=>dist(p,target)<1.2&&dist(p,ball)>2.5&&!engaged.has(p.id));
       for(const q of nearby){
         const key=q.id+':'+target.id;if(checkedInterference.has(key))continue;
         checkedInterference.add(key);
         const dx=target.x-q.x,dy=target.y-q.y;
         if((q.vx-target.vx)*dx+(q.vy-target.vy)*dy>.4&&foulRandom()<foulChance(q.rating,true)*1.2){
           foul={code:'defensive-pass-interference',team:q.team,player:q.id,spot:clamp(target.x,0,100)};break;
         }
         if((target.vx-q.vx)*(-dx)+(target.vy-q.vy)*(-dy)>.4&&foulRandom()<foulChance(target.rating,true)*.45){
           foul={code:'offensive-pass-interference',team:target.team,player:target.id,spot:clamp(target.x,0,100)};break;
         }
       }
     }
     // Only sample a reachable defensive touch once per defender on the original flight.
     if(!f.tip&&progress>=.12&&progress<1){
      const candidates=def.filter(p=>!engaged.has(p.id)&&!checkedTips.has(p.id)&&deflectionChance(p,ball)>0).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));
      const swatter=candidates.find(p=>{checkedTips.add(p.id);return tipRandom()<deflectionChance(p,ball);});
      if(swatter){
       const tip=redirectPass(ball,f.from,tick,tipRandom);
       flight={...tip,target:f.target,passer:f.passer,tip};gesture(swatter,'deflect',ball,5);
       events.push({tick,kind:'deflection',player:swatter.id,spot:clamp(ball.x,0,100),tipped:true});frame();continue;
      }
     }
     if(f.tip&&(ball.x< -10||ball.x>110||ball.y<0||ball.y>FIELD_WIDTH)){
      ball={...ball,x:clamp(ball.x,-10,110),y:clamp(ball.y,0,FIELD_WIDTH),height:0,flight:false};flight=null;return finish('incomplete',intended,true);
     }
     if(progress>=.85){
       const rec=intended;
       // Resolve the descending pass once, when catchable, or when it reaches the ground.
       const eligibleDef=def.filter(p=>!engaged.has(p.id)&&!triedForBall.has(p.id));
       const eligibleOff=f.tip?off:[rec];
       const offCan=eligibleOff.some(p=>catchOpportunity(p,ball,false));
       const catchable=offCan||eligibleDef.some(p=>catchOpportunity(p,ball,true));
       if(catchable||progress>=1){
        const shielded=(q:Athlete)=>!f.tip&&dist(rec,f.to)<SHIELD_REACH&&dist(f.from,q)>dist(f.from,rec)+.5;
        const winner=contestCatch(eligibleOff,eligibleDef,ball,catchRandom,shielded,f.tip?undefined:rec);
        if(winner){
         const p=winner.player,pose=winner.style==='jump'?'jump-catch':winner.style==='one-hand'?'one-hand-catch':winner.style==='dive'?'dive-catch':'receive';
         gesture(p,pose,ball,6);
         if(winner.style==='dive'){goDown(p,tick,ball,GET_UP.catch);p.vx*=.6;p.vy*=.6;}
         // Step 56: securing the catch costs momentum (turn upfield, tuck the ball) — the pursuit gets a beat to close.
         else{const keep=catchGather(p,winner.contested);p.vx*=keep;p.vy*=keep;}
         holder=p;turned=p.team!==m.possession;flight=null;if(hook&&!turned&&p===hookReceiver&&!f.tip&&!grounded(p))hookCatchTick=tick;attach();
         caughtAt={id:p.id,tick};events.push({tick,kind:turned?'interception':'catch',player:p.id,spot:clamp(p.x,0,100),catchStyle:winner.style,contested:winner.contested,tipped:!!f.tip});frame();
        }else if(!offCan&&progress<1){
         // Step 61: a defender's try came up empty before the ball reached the receiver — it carries on to him (each
         // defender gets one try per pass). It used to end the play as incomplete with the ball still in the air.
         for(const q of eligibleDef)if(catchOpportunity(q,ball,true))triedForBall.add(q.id);
        }else{flight=null;ball.flight=false;ball.height=0;return finish('incomplete',rec,true);}
       }
     }
     } // Step 87: end of the non-throwaway flight
   }
   attach();
   if(holder){
     const carrier:Athlete=holder,advanceGoal=turned?own:goal,retreatGoal=turned?goal:own,forward=turned?-d:d;
     if((carrier.x-advanceGoal)*forward>=0)return finish('touchdown',carrier);
     if(carrier.y<=0||carrier.y>=FIELD_WIDTH)return finish('out-of-bounds',carrier);
     const tacklers=turned?off:def;
     for(const q of tacklers){
       if(engaged.has(q.id)||(tackleCooldown.get(q.id)??0)>tick){contacts.delete(q.id);continue;}
       const reach=tackleReach(carrier,q,caughtAt!==null&&caughtAt.id===carrier.id&&tick-caughtAt.tick<=GATHER_TICKS,caughtAt!==null&&caughtAt.id===carrier.id);if(!reach){contacts.delete(q.id);continue;}
       const n=(contacts.get(q.id)??0)+1;contacts.set(q.id,n);
       if(n>=2||reach==='dive'){
         contacts.set(q.id,0);
         const move=chooseCarrierMove(carrier,q,tick,forward,moveMemory,moveRandom,reach==='dive');
         // Step 139: a passer still behind the line sidesteps a dive as often as before.
         const passerSet=carrier===qb&&passing&&!turned&&(carrier.x-m.ball)*d<0;
         const touched=dist(carrier,q)<=TOUCH_RANGE,made=attemptTackle(carrier,q,random(),reach==='dive',(move?.modifier??0)+(scramble&&carrier===qb&&(carrier.x-m.ball)*d<0?scrambleSlip(carrier.rating):0)+(reach==='dive'&&passerSet?DIVE_AT_PASSER:0));
         if(move){applyCarrierMove(carrier,q,move,made,tick,forward);events.push({tick,kind:move.kind,player:carrier.id,spot:clamp(carrier.x,0,100),moveSucceeded:!made});}
         if(made||touched)recordContact(carrier,q,made?.9:.65);
         // Only flag actual contact before a change of possession in this initial enforcement slice.
         if((made||touched)&&!turned&&!opposingFoul&&foul?.team!==q.team&&!checkedPersonal.has(q.id)){
           checkedPersonal.add(q.id);
           if(foulRandom()<personalFoulChance(q.rating)){
             flag({code:foulRandom()<.6?'facemask':'unnecessary-roughness',team:q.team,player:q.id,spot:clamp(carrier.x,0,100)});
           }
         }
         if(!made){tackleCooldown.set(q.id,missTackle(q,carrier,tick,reach==='dive',move?.kind));frame();}
         if(tick<=RUN_OUT_TICKS-4&&carrier.x>0&&carrier.x<100&&carrier.y>0&&carrier.y<FIELD_WIDTH&&random()<((made?fumbleChance(carrier,q,reach==='dive'):reach==='normal'&&touched?stripChance(carrier,q):0)+moveFumbleRisk(carrier,move))){
           clearAirborne(carrier);cancelForwardDive(carrier);if(made){closeIn(carrier,q,carrier.x);fallTogether(carrier,q,tick);}if(!made){q.contactPose='strip';carrier.contactPose='stumble';recordContact(carrier,q,.75);}
           loose={vx:(random()-.5)*8,vy:(random()-.5)*8,start:tick,team:carrier.team,originX:carrier.x};holder=null;ball={x:carrier.x,y:carrier.y,holder:null,flight:false,loose:true};emit('fumble',carrier);frame();break;
         }
         if(made){
           const kind=(carrier.x-retreatGoal)*forward<=0&&!turned?'safety':carrier===qb&&passing&&(!attempted||scramble&&(carrier.x-m.ball)*d<0)?'sack':'tackle';
           // Step 58: forward progress — a tackled carrier falls forward (never into the end zone).
           // Step 70/127: the tackler reaches him, then he goes down.
           closeIn(carrier,q,kind==='tackle'&&!forwardDiving(carrier)?fallSpot(carrier,q,forward):carrier.x);
           return finish(kind,carrier);
         }
       }
     }
     if(holder===carrier){
       if(forwardDiving(carrier)){
         if(tick>=(carrier.moveUntil??tick))return finish('whistle',carrier);
         frame(); // every dive tick is an actual simulated position
       }else if(tick<=RUN_OUT_TICKS-FORWARD_DIVE_TICKS&&!waitingKick&&!waitingPass&&!awaitingFlea&&!awaitingReverse&&!awaitingHook&&
         (turned||forwardThrown||attempted||recovered)&&
         (turned||((carrier.x-m.ball)*forward>=0))){
         const toGain=(m.lineToGain-carrier.x)*forward;
         const target=turned||toGain<=0||((advanceGoal-carrier.x)*forward)<toGain?advanceGoal:m.lineToGain;
         const highValue=target===advanceGoal||m.down>=3||scramble!==null&&carrier===qb;
         const threats=tacklers.filter(q=>!engaged.has(q.id)&&(tackleCooldown.get(q.id)??0)<=tick);
         if(highValue&&shouldForwardDive(carrier,threats,forward,target)){
           startForwardDive(carrier,tick);attach();emit('forward-dive',carrier);frame();
         }
       }
     }
   }
   if(tick%2===0&&frames.at(-1)?.tick!==tick)frame();
 }
 tick--;
 // No fabricated yardage: if the experimental tick cap is reached, use the actual dead-ball spot.
 // A flight not yet complete is an incomplete pass.
 return finish(flight?'incomplete':'whistle',holder??undefined,Boolean(flight));
}
/** Distance from point q to segment a→b. */
function segmentDistance(q:Point,a:Point,b:Point){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;const t=l?clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/l,0,1):0;return Math.hypot(q.x-a.x-dx*t,q.y-a.y-dy*t);}
/**
 * Ball-carrier vision (Step 55): clearance from free defenders at the lane, minus 1.6 per body
 * (either team, blocked or not) within 1.25 yd of the path, minus a small cost for cutting sideways.
 */
export function runLaneScore(target:Point,threats:Athlete[],bodies:Athlete[],from:Point){
 const clearance=threats.length?Math.min(...threats.map(p=>dist(target,p))):8;
 const crowd=bodies.filter(q=>segmentDistance(q,from,target)<1.25).length;
 return Math.min(clearance,8)-crowd*1.6-Math.abs(target.y-from.y)*.12;
}
function laneScore(target:Point,threats:Athlete[],from:Point){
 return (threats.length?Math.min(...threats.map(p=>dist(target,p))):8)-Math.abs(target.y-from.y)*.12;
}
