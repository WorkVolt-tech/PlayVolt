// Pure authoritative football rules. The server simulation supplies terminal play events,
// never the client. Absolute field coordinates: home attacks x=100, away attacks x=0.
// Initial slice: fixed direction per team; no penalties, returns on scoring kicks or OT policy yet.
export type Team = 'home'|'away';
/** Exhibition overtime (2025 NFL regular-season rule): who received first, the teams that have had scrimmage possessions
 * in order, and the score when the second team's first possession began. */
export type Overtime={first:Team;drives:Team[];secondStart?:Record<Team,number>};
/** Overtime lasts two thirds of a quarter (the NFL's 10 of 15 minutes). */
export const overtimeSeconds=(quarterSeconds:number)=>Math.max(30,Math.round(quarterSeconds*2/3));
export type Phase = 'kickoff'|'free-kick'|'scrimmage'|'try'|'finished'|'overtime-pending';
export type Down = 1|2|3|4;
export type Quarter = 1|2|3|4;
export type Match = {
 phase:Phase; possession:Team; openingReceiver:Team; ball:number; lineToGain:number;
 down:Down; quarter:Quarter; careerOvertime?:boolean; overtimePeriod?:number; overtime?:Overtime; forfeit?:{loser:Team;actualScore:Record<Team,number>}; medicalNoContest?:true; seconds:number; quarterSeconds:number;
 score:Record<Team,number>; timeouts:Record<Team,number>; playNumber:number;
 /** Step 120: seconds the clock runs between plays (shared/gameClock.ts). Absent: the clock runs during plays only. */
 runoff?:number;
};
export type FumbleBoundary={team:Team;kind:'safety'|'touchback'};
export type PenaltyCode='false-start'|'delay-of-game'|'offside'|'offensive-holding'|'defensive-holding'|'facemask'|'unnecessary-roughness'|'roughing-passer'|'unsportsmanlike'|'late-hit'|'defensive-pass-interference'|'offensive-pass-interference'|'illegal-block'|'roughing-kicker'|'intentional-grounding';
export type Penalty={code:PenaltyCode;team:Team;player:string;spot:number;deadBall?:boolean;intent?:'deliberate'|'undetermined';flagrant?:boolean};
export type UnpenalizedResult =
 | {kind:'dead-ball';spot:number;elapsed:number;fumbleBoundary?:FumbleBoundary}
 | {kind:'incomplete';elapsed:number}
 | {kind:'turnover';spot:number;elapsed:number;fumbleBoundary?:FumbleBoundary}
 | {kind:'punt';spot:number;elapsed:number;kickingRecovery?:boolean;fumbleBoundary?:FumbleBoundary}
 | {kind:'field-goal';made:boolean;missSpot?:number;elapsed:number}
 | {kind:'kickoff';spot:number;elapsed:number;kickingRecovery?:boolean;fumbleBoundary?:FumbleBoundary}
 | {kind:'try';points:0|1|2};
export type Result=UnpenalizedResult|{kind:'offsetting';fouls:[Penalty,Penalty];elapsed:number}|{kind:'penalty';foul:Penalty;elapsed:number;play?:{kind:'dead-ball';spot:number;elapsed:number};original?:UnpenalizedResult};
export type Outcome='offsetting'|'penalty'|'kickoff'|'first-down'|'next-down'|'turnover'|'turnover-on-downs'|'touchdown'|'safety'|'punt'|'field-goal'|'missed-field-goal'|'try'|'touchback';
export type Settlement={match:Match;outcome:Outcome;periodEnded:boolean;/** Step 120: the team that stopped the clock after the play. */timeout?:Team};
export const opponent=(team:Team):Team=>team==='home'?'away':'home';
export const direction=(team:Team)=>team==='home'?1:-1;
const goal=(team:Team)=>team==='home'?100:0;
const own=(team:Team)=>goal(opponent(team));
export const fromOwnGoal=(team:Team,yards:number)=>own(team)+direction(team)*yards;
export const yardsToGo=(m:Match)=>Math.max(0,direction(m.possession)*(m.lineToGain-m.ball));
export const winner=(m:Match):Team|null=>m.phase!=='finished'||m.medicalNoContest||m.score.home===m.score.away?null:m.score.home>m.score.away?'home':'away';
function checkSpot(spot:number){
 if(!Number.isFinite(spot)||spot<0||spot>100)throw new Error('INVALID_SPOT');
 return spot;
}
function drive(m:Match,team:Team,spot:number):Match{
 if(spot<=0||spot>=100)throw new Error('INVALID_DRIVE_SPOT');
 const toGain=direction(team)*Math.min(10,Math.abs(goal(team)-spot));
 return {...m,phase:'scrimmage',possession:team,ball:spot,lineToGain:spot+toGain,down:1};
}
function kick(m:Match,kicker:Team,free=false):Match{
 const spot=fromOwnGoal(kicker,free?20:35);
 return {...m,phase:free?'free-kick':'kickoff',possession:kicker,ball:spot,lineToGain:spot,down:1};
}
function addScore(m:Match,team:Team,points:number):Match{
 return {...m,score:{...m.score,[team]:m.score[team]+points}};
}
function touchdown(m:Match,team:Team):Match{
 const spot=fromOwnGoal(team,98);
 return {...addScore(m,team,6),phase:'try',possession:team,ball:spot,lineToGain:goal(team),down:1};
}
export function createMatch(openingReceiver:Team='home',quarterSeconds=180):Match{
 if(openingReceiver!=='home'&&openingReceiver!=='away')throw new Error('INVALID_TEAM');
 if(!Number.isInteger(quarterSeconds)||quarterSeconds<30||quarterSeconds>900)throw new Error('INVALID_QUARTER_LENGTH');
 return kick({phase:'kickoff',possession:opponent(openingReceiver),openingReceiver,ball:0,lineToGain:0,down:1,quarter:1,seconds:quarterSeconds,quarterSeconds,score:{home:0,away:0},timeouts:{home:3,away:3},playNumber:0},opponent(openingReceiver));
}
export function useTimeout(m:Match,team:Team):Match{
 if(team!=='home'&&team!=='away')throw new Error('INVALID_TEAM');
 if(m.phase!=='scrimmage'||m.seconds===0||m.timeouts[team]===0)throw new Error('TIMEOUT_UNAVAILABLE');
 return {...m,timeouts:{...m.timeouts,[team]:m.timeouts[team]-1}};
}
/** Exhibition overtime, after every dead ball. Both teams get a possession unless the defense scores on the first one;
 * the second team wins as soon as it leads, loses when its possession ends behind, and a tie after it goes to sudden
 * death. A touchdown that decides the game ends it without the try. When the period's clock runs out the game ends,
 * tied or not (an untimed try is still played). */
function overtimePeriod(m:Match):Match{
 const ot=m.overtime;if(!ot)return {...m,phase:'finished',seconds:0};
 let drives=ot.drives,secondStart=ot.secondStart;
 if(m.phase==='scrimmage'&&drives[drives.length-1]!==m.possession){drives=[...drives,m.possession];if(drives.length===2)secondStart={...m.score};}
 // A return touchdown (kickoff, punt, interception) is the scorer's possession even without a snap.
 else if(m.phase==='try'&&drives.length&&drives[drives.length-1]!==m.possession){drives=[...drives,m.possession];if(drives.length===2)secondStart={...m.score,[m.possession]:m.score[m.possession]-6};}
 const next={...m,overtime:{...ot,drives,...(secondStart?{secondStart}:{})}};
 const a=ot.first,b=opponent(a),diff=m.score[a]-m.score[b];
 let decided=false;
 if(diff!==0){
   const leader:Team=diff>0?a:b;
   if(drives.length<=1)decided=leader===b; // only a defensive score ends the first possession
   else if(drives.length===2){
     const start=secondStart??m.score;
     decided=leader===b||m.score[a]>start[a]||(m.phase!=='try'&&m.score[b]>start[b]); // b leads, a scored on defense, or b scored and is still behind
   }else decided=true; // sudden death
 }
 if(decided)return {...next,phase:'finished'};
 if(m.seconds===0&&m.phase!=='try')return {...next,phase:'finished'};
 return next;
}
// Regulation transition runs after a dead ball. A touchdown's try is resolved first.
function period(m:Match):Match{
 if(m.careerOvertime&&m.overtimePeriod){
   // Provisional career sudden death: any scoring play ends the match; no untimed try.
   if(m.score.home!==m.score.away)return {...m,phase:'finished',seconds:0};
   if(m.seconds===0)return {...m,overtimePeriod:m.overtimePeriod+1,seconds:m.quarterSeconds};
   return m;
 }
 if(m.overtimePeriod)return overtimePeriod(m);
 if(m.seconds!==0||m.phase==='try')return m;
 if(m.quarter===4){
   if(m.careerOvertime&&m.score.home===m.score.away)return kick({...m,overtimePeriod:1,seconds:m.quarterSeconds,timeouts:{home:2,away:2}},m.openingReceiver);
   // Exhibition overtime: the team that kicked off the game receives.
   if(!m.careerOvertime&&m.score.home===m.score.away)return kick({...m,overtimePeriod:1,seconds:overtimeSeconds(m.quarterSeconds),timeouts:{home:2,away:2},overtime:{first:opponent(m.openingReceiver),drives:[]}},m.openingReceiver);
   return {...m,phase:m.score.home===m.score.away?'overtime-pending':'finished'};
 }
 if(m.quarter===2){
   const newHalf={...m,quarter:3 as const,seconds:m.quarterSeconds,timeouts:{home:3,away:3}};
   return kick(newHalf,m.openingReceiver);
 }
 return {...m,quarter:(m.quarter+1) as Quarter,seconds:m.quarterSeconds};
}
/** The clock ran out between plays: next quarter, halftime, overtime or the end of the game. */
export const expireClock=(m:Match):Match=>period({...m,seconds:0});
function changePossession(m:Match,team:Team,spot:number,touchbackYards=20):{match:Match;outcome:Outcome}{
 if(spot===own(team))return {match:drive(m,team,fromOwnGoal(team,touchbackYards)),outcome:'touchback'};
 if(spot===goal(team))return {match:touchdown(m,team),outcome:'touchdown'};
 return {match:drive(m,team,spot),outcome:'turnover'};
}
export function penaltyOptions(m:Match,event:Result){
 if(event.kind!=='penalty')return null;
 const accepted=settle(m,event);
 // A pre-snap whistle is not a completed play. No fictitious gain or lost down.
 if(!event.original||event.elapsed===0||event.foul.deadBall)return {accepted,declined:null};
 return {accepted,declined:settle(m,event.original)};
}
export function settlePenalty(m:Match,event:Result,team:Team,decision:'accept'|'decline'):Settlement{
 if(event.kind!=='penalty'||team!==opponent(event.foul.team)||!['accept','decline'].includes(decision))throw new Error('INVALID_PENALTY_DECISION');
 const choices=penaltyOptions(m,event)!;
 if(decision==='decline'&&!choices.declined)throw new Error('PENALTY_DECLINE_UNAVAILABLE');
 return decision==='accept'?choices.accepted:choices.declined!;
}
export function settle(m:Match,event:Result):Settlement{
 if(m.phase==='finished'||m.phase==='overtime-pending')throw new Error('MATCH_CLOSED');
 if(m.phase==='try'&&event.kind!=='try'||m.phase!=='try'&&event.kind==='try')throw new Error('INVALID_PHASE');
 if((m.phase==='kickoff'||m.phase==='free-kick')&&event.kind!=='kickoff'||m.phase==='scrimmage'&&event.kind==='kickoff')throw new Error('INVALID_PHASE');
 let next:Match={...m,playNumber:m.playNumber+1};
 if(event.kind!=='try'){
   if(!Number.isInteger(event.elapsed)||event.elapsed<0||event.elapsed>120)throw new Error('INVALID_ELAPSED');
   next.seconds=Math.max(0,m.seconds-event.elapsed);
 }
 const team=m.possession,other=opponent(team);
 let outcome:Outcome;
 const boundary='fumbleBoundary' in event?event.fumbleBoundary:undefined;
 if(boundary&&'spot' in event){
   if(boundary.team!=='home'&&boundary.team!=='away')throw new Error('INVALID_FUMBLE_TEAM');
   if(boundary.kind==='safety'&&event.spot===own(boundary.team)){
     next=kick(addScore(next,opponent(boundary.team),2),boundary.team,true);outcome='safety';
   }else if(boundary.kind==='touchback'&&event.spot===goal(boundary.team)){
     const receiving=opponent(boundary.team);next=drive(next,receiving,fromOwnGoal(receiving,20));outcome='touchback';
   }else throw new Error('INVALID_FUMBLE_BOUNDARY');
 }else switch(event.kind){
 case 'offsetting':{
   const [a,b]=event.fouls;
   if(m.phase!=='scrimmage'||!a||!b||a.team===b.team||event.elapsed===0||a.deadBall||b.deadBall||[a,b].some(f=>['false-start','delay-of-game','offside','late-hit','unsportsmanlike'].includes(f.code)))throw new Error('INVALID_OFFSETTING_PENALTIES');
   // Validate both underlying fouls with ordinary enforcement, without applying either.
   settle(m,{kind:'penalty',foul:a,elapsed:event.elapsed});
   settle(m,{kind:'penalty',foul:b,elapsed:event.elapsed});
   outcome='offsetting';break;
 }
 case 'penalty':{
   const f=event.foul;
   if(m.phase!=='scrimmage'||!f||!['false-start','delay-of-game','offside','offensive-holding','defensive-holding','facemask','unnecessary-roughness','roughing-passer','unsportsmanlike','late-hit','defensive-pass-interference','offensive-pass-interference','illegal-block','roughing-kicker','intentional-grounding'].includes(f.code)||!f.player)throw new Error('INVALID_PENALTY');
   checkSpot(f.spot);
   const personal=['facemask','unnecessary-roughness','roughing-passer','unsportsmanlike','late-hit','roughing-kicker'].includes(f.code);
   const offensive=personal?f.team===team:['false-start','delay-of-game','offensive-holding','offensive-pass-interference','illegal-block','intentional-grounding'].includes(f.code);
   if(f.team!==(offensive?team:other)||(['roughing-passer','roughing-kicker'].includes(f.code)&&offensive))throw new Error('INVALID_PENALTY_TEAM');
   const nominal=personal?15:['offensive-holding','offensive-pass-interference','illegal-block'].includes(f.code)?10:5;
   if(f.code==='defensive-pass-interference'){
     const advance=Math.max(0,direction(team)*(f.spot-m.ball));
     const room=Math.abs(goal(team)-m.ball);
     const spot=m.ball+direction(team)*Math.min(Math.max(advance,Math.min(1,room/2)),room>1?room-1:room/2);
     next=drive(next,team,spot);outcome='first-down';break;
   }
   // Step 93: intentional grounding — loss of down and 10 yards from the previous spot (half the distance near the goal),
   // or the spot of the pass if that is farther back; a safety if the passer was in his own end zone.
   if(f.code==='intentional-grounding'){
     if(direction(team)*(f.spot-own(team))<=0){next=kick(addScore(next,other,2),team,true);outcome='safety';break;}
     const behind=direction(team)*(m.ball-f.spot),room=Math.abs(m.ball-own(team));
     const spot=m.ball-direction(team)*(behind>10?behind:Math.min(10,room/2));
     if(m.down===4){next=drive(next,other,spot);outcome='turnover-on-downs';}
     else{next={...next,ball:spot,down:(m.down+1) as Down};outcome='penalty';}
     break;
   }
   const toward=offensive?-direction(team):direction(team);
   // Dead-ball enforcement on a completed non-scoring, non-turnover play.
   if(f.deadBall){
     if(!event.play||!['late-hit','unsportsmanlike'].includes(f.code)||event.play.elapsed!==event.elapsed||event.elapsed>=m.seconds)throw new Error('INVALID_DEAD_BALL_PENALTY');
     const completed=settle(m,event.play);
     if(completed.match.phase!=='scrimmage'||completed.match.possession!==team)throw new Error('UNSUPPORTED_DEAD_BALL_PENALTY');
     const base=completed.match.ball,room=toward===1?100-base:base;
     const enforced=base+toward*Math.min(nominal,room/2);
     next=!offensive?drive(completed.match,team,enforced):{...completed.match,ball:enforced};
     outcome='penalty';break;
   }
   const base=m.ball;
   const distance=toward===1?100-base:base;
   const yards=nominal>distance/2?distance/2:nominal;
   const spot=base+toward*yards;
   if(!offensive&&(personal||f.code==='defensive-holding'||direction(team)*(spot-m.lineToGain)>=0)){
     next=drive(next,team,spot);outcome='first-down';
   }else{next={...next,ball:spot};outcome='penalty';}
   break;
 }
 case 'kickoff':{
   if(event.kickingRecovery===true){const recovered=changePossession(next,team,checkSpot(event.spot));next=recovered.match;outcome=recovered.outcome;break;}
   const changed=changePossession(next,other,checkSpot(event.spot),25);
   next=changed.match;outcome=changed.outcome==='turnover'?'kickoff':changed.outcome;break;
 }
 case 'try':
   if(event.points!==0&&event.points!==1&&event.points!==2)throw new Error('INVALID_TRY');
   next=kick(addScore(next,team,event.points),team);outcome='try';break;
 case 'field-goal':
   if(typeof event.made!=='boolean')throw new Error('INVALID_FIELD_GOAL');
   if(event.made){next=kick(addScore(next,team,3),team);outcome='field-goal';}
   else{
     // Miss spot is supplied by the simulation (kick location); receiving team gets at least its 20.
     const spot=checkSpot(event.missSpot??m.ball);
     const receivingYards=Math.max(20,direction(other)*(spot-own(other)));
     if(receivingYards>=100)throw new Error('INVALID_MISS_SPOT');
     next=drive(next,other,fromOwnGoal(other,receivingYards));outcome='missed-field-goal';
   }break;
 case 'punt':{
   if(event.kickingRecovery===true){const recovered=changePossession(next,team,checkSpot(event.spot));next=recovered.match;outcome=recovered.outcome;break;}
   const changed=changePossession(next,other,checkSpot(event.spot));
   next=changed.match;outcome=changed.outcome==='turnover'?'punt':changed.outcome;break;
 }
 case 'turnover':{
   const changed=changePossession(next,other,checkSpot(event.spot));
   next=changed.match;outcome=changed.outcome;break;
 }
 case 'incomplete':
 case 'dead-ball':{
   const spot=event.kind==='incomplete'?m.ball:checkSpot(event.spot);
   if(spot===goal(team)){next=touchdown(next,team);outcome='touchdown';}
   else if(spot===own(team)){next=kick(addScore(next,other,2),team,true);outcome='safety';}
   else if(direction(team)*(spot-m.lineToGain)>=0){next=drive(next,team,spot);outcome='first-down';}
   else if(m.down===4){next=drive(next,other,spot);outcome='turnover-on-downs';}
   else{next={...next,ball:spot,down:(m.down+1) as Down};outcome='next-down';}
   break;
 }
 default:throw new Error('INVALID_EVENT');
 }
 const final=period(next);
 return {match:final,outcome,periodEnded:next.quarter!==final.quarter||next.overtimePeriod!==final.overtimePeriod||final.phase==='finished'||final.phase==='overtime-pending'};
}

// Deterministic coaching heuristic; evaluate each legal outcome from the
// non-offending team's perspective, including scoring and possession.
function penaltyValue(m:Match,team:Team):number{
 const other=opponent(team),lead=m.score[team]-m.score[other];
 if(m.phase==='finished')return Math.sign(lead)*10000+lead;
 const sign=m.possession===team?1:-1;
 const progress=direction(m.possession)*(m.ball-own(m.possession));
 const late=m.quarter===4&&m.seconds<=60;
 let field=0;
 if(m.phase==='scrimmage')field=sign*(1.2+progress*.035-(m.down-1)*.42-Math.min(yardsToGo(m),30)*.045);
 else if(m.phase==='try')field=sign*.8;
 else if(m.phase==='kickoff'||m.phase==='free-kick')field=-sign*1.6;
 const clock=late&&lead!==0?Math.sign(lead)*(60-m.seconds)*.025:0;
 return lead*(late?2.4:1.6)+field+clock;
}
export function choosePenalty(m:Match,event:Result):'accept'|'decline'{
 const choices=penaltyOptions(m,event);
 if(event.kind!=='penalty'||!choices?.declined)return 'accept';
 const team=opponent(event.foul.team);
 return penaltyValue(choices.declined.match,team)>penaltyValue(choices.accepted.match,team)+1e-9?'decline':'accept';
}
export function settleWithCoach(m:Match,event:Result):Settlement{
 if(event.kind!=='penalty')return settle(m,event);
 return settlePenalty(m,event,opponent(event.foul.team),choosePenalty(m,event));
}
