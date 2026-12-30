import {matchSkillRank} from './athleteSkills';
import {direction,type Match,type Result,type FumbleBoundary,type Penalty} from './football';
import {fallTogether,grounded,markGrounded,missTackle,availableDefenses,isOffenseFormation,autoFormation,shedHash,type OffenseFormation,formation,step,breakawayScale,rng,blockAssignments,contestBlock,separatePlayers,resetContactPoses,advanceAirborne,clearAirborne,attemptTackle,wrapUp,TOUCH_RANGE,RUN_OUT_TICKS,fallSpot,tackleReach,chooseCarrierMove,applyCarrierMove,moveFumbleRisk,type MoveMemory,fumbleChance,stripChance,personalFoulChance,looseBallExit,type BlockMemory,FIELD_WIDTH,TICK_SECONDS,simulateScrimmage,type Defense,type Replay,type Frame,type Ball,type SimEvent,type Options,type Contact,type Athlete,defensePackage,isDefensePackage,packageAllowed,type DefensePackage} from './simulation';
/** Step 92: the extra point's line of scrimmage, yards from the goal line. */
export const PAT_LINE=15;
export type Attack='inside-run'|'short-pass'|'play-action'|'rpo'|'read-option'|'counter-run'|'reverse'|'end-around'|'jet-sweep'|'flea-flicker'|'halfback-pass'|'double-pass'|'hook-lateral'|'wildcat'|'statue-of-liberty'|'fake-punt'|'fake-field-goal'|'punt'|'field-goal'|'kickoff'|'onside-kick'|'extra-point'|'two-point';
export function availableAttacks(m:Match):Attack[]{
 if(m.phase==='kickoff')return ['kickoff','onside-kick'];
 if(m.phase==='free-kick')return ['kickoff'];
 if(m.phase==='try')return ['extra-point','two-point'];
 // Owner report 2026-12-21: a field goal or punt may be called on any down (end of half, quick kick); fakes on 4th down.
 if(m.phase==='scrimmage')return m.down===4?['inside-run','short-pass','play-action','rpo','read-option','counter-run','reverse','end-around','jet-sweep','flea-flicker','halfback-pass','double-pass','hook-lateral','wildcat','statue-of-liberty','punt','field-goal','fake-punt','fake-field-goal']:['inside-run','short-pass','play-action','rpo','read-option','counter-run','reverse','end-around','jet-sweep','flea-flicker','halfback-pass','double-pass','hook-lateral','wildcat','statue-of-liberty','punt','field-goal'];
 return [];
}
export const canPlay=(m:Match)=>availableAttacks(m).length>0;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const dist=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
// A block requires actual reachable ball contact, not merely winning a random roll.
export function kickBlockChance(p:Athlete,ball:Ball){
 const height=ball.height??0,reach=1.85+(p.elevation??0),distance=dist(p,ball);
 if(!ball.flight||height<.12||height>reach||distance>1.45)return 0;
 return clamp(.08+p.rating.skill*.003+(p.elevation??0)*.12-distance*.10-(p.rating.fatigue??0)*.0015,.02,.45);
}
// Normal kickoffs use an independent receiving formation, not foreknowledge of
// the kick's landing spot: seven up front, two intermediate blockers, two deep
// returners. Slots/ratings stay stable for registered career bindings.
export function kickoffFormation(m:Match,ratings?:Options['ratings']):Athlete[]{
 const players=formation(m,ratings),d=direction(m.possession),goal=d===1?100:0,center=FIELD_WIDTH/2;
 const kicker=players[0];kicker.role='K';
 if(!ratings?.O1)kicker.rating={speed:56,acceleration:55,strength:75,skill:78};
 kicker.x=m.ball;kicker.y=center;
 players.slice(1,11).forEach((p,i)=>{p.x=m.ball-d*1.5;p.y=4+i*(FIELD_WIDTH-8)/9;});
 players.slice(11).forEach((p,i)=>{
  if(i<7){p.x=m.ball+d*(10.5+(i%2)*2);p.y=3+i*(FIELD_WIDTH-6)/6;}
  else if(i<9){p.x=m.ball+d*(24+(i-7)*5);p.y=center+(i===7?-10:10);}
  else{p.x=goal-d*6;p.y=center+(i===9?-10:10);}
 });
 return players;
}
// Normal kickoff placement aims to land near the receiving goal line, but
// power, accuracy, leg skill and seeded dispersion still produce short kicks,
// returnable deep kicks and occasional touchbacks. Free kicks start farther back.
export function kickoffDistance(m:Match,kicker:Athlete,roll:number){
 const toGoal=Math.abs((direction(m.possession)===1?100:0)-m.ball);
 const aim=Math.min(64,toGoal-7);
 const dispersion=22*(1.25-kicker.rating.skill*.0035)*(1-matchSkillRank(kicker.rating.skills,'Pinpoint Kick')*.055);
 return clamp(aim+(roll-.5)*dispersion+(kicker.rating.strength-75)*.14+matchSkillRank(kicker.rating.skills,'Leg Drive')*.45,36,toGoal+12);
}
/**
 * Step 137 (owner: "is there not a player who receives it and holds it on the ground for the kick?"): on field goals and
 * extra points the ball is snapped to a holder kneeling beside the spot; the kicker lines up three steps back and to the
 * side and runs up so that his foot meets the ball at the release. The kick's own numbers are unchanged.
 */
export const HOLDER_SLOT=1;
const HOLD={side:1.2,back:3.1,wide:2.1,go:3,foot:.6} as const;
function kickerApproach(kicker:Athlete,spot:{x:number;y:number},d:number,tick:number,release:number){
 const from={x:spot.x-d*HOLD.back,y:spot.y-d*HOLD.wide},to={x:spot.x-d*HOLD.foot,y:spot.y-d*.35},n=release-HOLD.go,u=clamp((tick-HOLD.go)/n,0,1);
 kicker.x=from.x+(to.x-from.x)*u;kicker.y=from.y+(to.y-from.y)*u;
 const moving=tick>HOLD.go&&tick<=release;kicker.vx=moving?(to.x-from.x)/(n*TICK_SECONDS):0;kicker.vy=moving?(to.y-from.y)/(n*TICK_SECONDS):0;
}
// While the kick is in flight the blockers retreat along their own lanes and
// look for reachable coverage players. A distant teammate must not run toward
// the deep returner simply because no coverage player is immediately in range.
function kickoffBlocks(blockers:Athlete[],coverage:Athlete[],returner:Athlete,forward:number,record:(a:Athlete,b:Athlete,intensity:number)=>void,engaged:Set<string>,memory:BlockMemory,tick:number,retreat?:Map<string,{x:number;y:number}>){
 const remaining=coverage.filter(p=>!engaged.has(p.id));
 for(const b of blockers){
  const candidates=remaining.filter(q=>dist(b,q)<=15&&(q.x-returner.x)*forward>=-5);
  candidates.sort((a,c)=>dist(b,a)-dist(b,c)||a.id.localeCompare(c.id));
  const target=candidates[0];
  if(target){
   remaining.splice(remaining.indexOf(target),1);
   step(b,{x:target.x-forward*.7,y:target.y},.95);
   if(dist(b,target)<1.85)contestBlock(b,target,tick,memory,engaged,record,'kick');
  }else if(retreat?.has(b.id))step(b,retreat.get(b.id)!, .85);
  else if((b.x-returner.x)*forward<7)step(b,{x:clamp(returner.x+forward*9,1,99),y:b.y},.92);
  else step(b,{x:b.x,y:b.y},.85); // hold a lead lane, don't collapse onto the ball
 }
}
const PACKAGE_ATTACKS=new Set<string>(['inside-run','short-pass','play-action','rpo','read-option','counter-run','reverse','end-around','jet-sweep','flea-flicker','halfback-pass','double-pass','hook-lateral','wildcat','statue-of-liberty','fake-punt','fake-field-goal']);
/** Step 102: the defensive package actually on the field for this call (career lineups use the same answer). */
/** Step 115: the formation to send for a call — the coach's pick, or Auto's situational one — on downs from scrimmage only. */
export function chosenFormation(m:Match,chosen?:OffenseFormation):OffenseFormation|undefined{
 return packageAllowed(m)?chosen??autoFormation(m):undefined;
}
/**
 * Step 117: audibles. Against a stacked box (blitz or run-contain) a QB who reads it checks a called inside run or
 * counter to a short pass: 35% at skill 50, +0.8% per skill point (15–80%), a deterministic roll per play (no random
 * draw, so the play's own randomness is unchanged). Downs from scrimmage only. Measured (300 plays each): inside run
 * vs blitz 2.9 yd → short pass 5.5; vs run-contain 5.5 → 8.3. The reverse check (pass → run against a light box) is
 * left out: in this engine a short pass beats the inside run against deep coverage (11.1 vs 5.1 yd), so it would cost
 * yards (see docs/TASKS.md).
 */
export const AUDIBLE={base:.35,perSkill:.008,min:.15,max:.8};
export function audibleChance(skill=75){return Math.min(AUDIBLE.max,Math.max(AUDIBLE.min,AUDIBLE.base+(skill-50)*AUDIBLE.perSkill));}
export function audibleCheck(m:Match,attack:Attack,defense:Defense,seed:number,qbSkill?:number):Attack|null{
 if(m.phase!=='scrimmage'||(attack!=='inside-run'&&attack!=='counter-run')||(defense!=='blitz'&&defense!=='run-contain'))return null;
 if(!availableAttacks(m).includes('short-pass'))return null;
 return shedHash('O1','audible',seed)<audibleChance(qbSkill)?'short-pass':null;
}
function chosenFormationFor(m:Match,attack:Attack,f:OffenseFormation){return playFormation(m,attack,f);}
export function playPackage(m:Match,attack:Attack|undefined,chosen?:DefensePackage,formation?:OffenseFormation):DefensePackage{
 if(chosen&&packageAllowed(m)&&attack!==undefined&&PACKAGE_ATTACKS.has(attack))return chosen;
 // Step 115: a defense left on Auto matches the offense's personnel, as real defenses do before the snap: four
 // receivers (spread) get at least a nickel, two tight ends (heavy) get the base 4-3.
 const auto=defensePackage(m),f=playFormation(m,attack,formation);
 return f==='spread'&&auto==='base'?'nickel':f==='heavy'?'base':auto;
}
/**
 * Step 115: the offensive formation actually used for this call. Formations apply to the core plays from scrimmage;
 * trick plays, fakes, kicks and tries keep their own alignments (shotgun base). Option plays (read-option, RPO) and
 * the counter (its backfield footwork is built on the shotgun's offset back) called from under center line up in the
 * shotgun.
 */
const FORMATION_ATTACKS=new Set<string>(['inside-run','short-pass','play-action','rpo','read-option','counter-run']);
export function playFormation(m:Match,attack:Attack|undefined,chosen?:OffenseFormation):OffenseFormation{
 if(!chosen||m.phase!=='scrimmage'||attack===undefined||!FORMATION_ATTACKS.has(attack))return 'shotgun';
 if(chosen==='under-center'&&(attack==='read-option'||attack==='rpo'||attack==='counter-run'))return 'shotgun';
 return chosen;
}
export function simulatePlay(m:Match,attack:Attack,defense:Defense,seed:number,options:Pick<Options,'ratings'|'trackContacts'|'alignmentSeed'|'delayOfGame'|'defensePackage'|'offenseFormation'|'audibles'>={}):Replay{
 if(!availableAttacks(m).includes(attack)||!availableDefenses(m).includes(defense)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('INVALID_PLAY');
 // Step 102: the coach's package applies to plays from scrimmage (fakes included); kicks keep the situational one.
 if(options.defensePackage!==undefined){
  if(!isDefensePackage(options.defensePackage)||!packageAllowed(m))throw new Error('INVALID_PACKAGE');
  options={...options,defensePackage:playPackage(m,attack,options.defensePackage)};
 }
 if(options.offenseFormation!==undefined){
  if(!isOffenseFormation(options.offenseFormation)||!packageAllowed(m))throw new Error('INVALID_FORMATION');
  options={...options,offenseFormation:playFormation(m,attack,options.offenseFormation)};
 }
 // Step 117: an audible — the QB reads a stacked box (blitz or run-contain) and checks the called run to a short pass.
 const audible=options.audibles?audibleCheck(m,attack,defense,seed,options.ratings?.O1?.skill):null;
 if(audible){
  const {audibles:_,...rest}=options;
  const r=simulatePlay(m,audible,defense,seed,{...rest,...(rest.offenseFormation?{offenseFormation:chosenFormationFor(m,audible,rest.offenseFormation)}:{})});
  const qb=r.frames[0]?.players.find(p=>p.id==='O1');
  return {...r,events:[{tick:0,kind:'audible',player:'O1',spot:qb?.x??m.ball},...r.events],audible:{from:attack,to:audible}};
 }
 if(options.defensePackage===undefined&&(options.offenseFormation==='spread'||options.offenseFormation==='heavy')){
  const pkg=playPackage(m,attack,undefined,options.offenseFormation);if(pkg!==defensePackage(m))options={...options,defensePackage:pkg};
 }
 if(attack==='inside-run'||attack==='short-pass'||attack==='play-action'||attack==='rpo'||attack==='read-option'||attack==='counter-run'||attack==='reverse'||attack==='end-around'||attack==='jet-sweep'||attack==='flea-flicker'||attack==='halfback-pass'||attack==='double-pass'||attack==='hook-lateral'||attack==='wildcat'||attack==='statue-of-liberty'||attack==='fake-punt'||attack==='fake-field-goal')return simulateScrimmage(m,{offense:attack,defense,seed,...options});
 if(attack==='onside-kick')return simulateOnside(m,seed,options);
 if(attack==='two-point'){
  const r=simulateScrimmage({...m,phase:'scrimmage'},{offense:'inside-run',defense,seed,...options});
  return {...r,result:{kind:'try',points:r.result.kind==='dead-ball'&&r.result.spot===(direction(m.possession)===1?100:0)?2:0}};
 }
 const random=rng(seed),d=direction(m.possession),goal=d===1?100:0,center=FIELD_WIDTH/2;
 const scoring=attack==='field-goal'||attack==='extra-point',kickoff=attack==='kickoff';
 // Preserve match-local slot IDs for career bindings; assign dedicated specialist roles.
 const players=kickoff?kickoffFormation(m,options.ratings):formation(m,options.ratings),kicker=players[0],coverage=players.slice(1,11),receivers=players.slice(11);
 let returner=receivers[10];
 kicker.role=attack==='punt'?'P':'K';
 if(!options.ratings?.O1)kicker.rating={speed:56,acceleration:55,strength:attack==='punt'?78:75,skill:78};
 // Step 92: the extra point is snapped from the 15 (NFL since 2015) and kicked 7 yd behind it, like a field goal
 // (the kicker used to stand on the 15 with the line on the 8: a 25-yard kick).
 const originX=attack==='extra-point'?goal-d*(PAT_LINE+7):kickoff?m.ball:clamp(m.ball-d*(scoring?7:14),-9,109);
 if(attack==='extra-point'){
  const line=originX+d*7,offset=line-m.ball;
  for(const p of players)p.x=clamp(p.x+offset,-9,109);
 }
 kicker.x=originX;kicker.y=center;
 const rangeRoll=random(),baseRange=scoring?51+rangeRoll*14:39+rangeRoll*16;
 const range=kickoff?kickoffDistance(m,kicker,rangeRoll):baseRange*(options.ratings?.O1?(.8+kicker.rating.strength*.004):1)*(1+matchSkillRank(kicker.rating.skills,'Leg Drive')*.025);
 const landing={x:originX+d*range,y:center+(random()-.5)*(scoring?10:22)*(options.ratings?.O1?(1.25-kicker.rating.skill*.005):1)*(1-matchSkillRank(kicker.rating.skills,'Pinpoint Kick')*.065)*(1-(kicker.rating.clutch??0)*.035)};
 const duration=scoring?36:kickoff?43:40;
 // Scrimmage kicks have a short protection/approach phase before release.
 const releaseTick=kickoff?0:attack==='punt'?18:10;
 const flightEnd=releaseTick+duration;
 const blockRandom=rng((seed^0x424c4f43)>>>0),checkedBlock=new Set<string>();
 const foulRandom=rng((seed^0x4b49434b)>>>0);let checkedKicker=false;
 const retreat=new Map<string,{x:number;y:number}>();
 if(kickoff){
  // Both deep players start spread out; the nearer one fields the actual
  // trajectory while the other provides a lead block.
  returner=[...receivers.slice(9)].sort((a,b)=>dist(a,landing)-dist(b,landing)||a.id.localeCompare(b.id))[0];
  receivers.forEach((p,i)=>{
   if(p===returner)return;
   const yards=i<7?8+(i%3)*3:i<9?10:0;
   const targetX=i<9?p.x+d*yards:landing.x-d*10;
   retreat.set(p.id,{x:clamp(d===1?Math.min(targetX,goal-8):Math.max(targetX,goal+8),1,99),y:clamp(p.y+(landing.y-p.y)*(i<7?.18:.35),2,FIELD_WIDTH-2)});
  });
 }
 if(attack==='punt'){
  // Keep six rushers near the line and five return-side players downfield.
  receivers.slice(6).forEach((p,i)=>{p.x=clamp(landing.x-d*(i===4?2:15+(i%3)*6),-8,108);p.y=i===4?clamp(landing.y,1,FIELD_WIDTH-1):6+i*(FIELD_WIDTH-12)/3;});
 }
 const kickSpot={x:originX,y:center},placer=scoring?players[HOLDER_SLOT]:null,keeper=placer??kicker;
 if(placer){
  placer.x=originX;placer.y=center+d*HOLD.side;placer.vx=0;placer.vy=0;
  placer.ballPose='hold';placer.ballPoseUntil=releaseTick+6;placer.ballPoseAngle=-90*d;
  kickerApproach(kicker,kickSpot,d,0,releaseTick);
 }
 let ball:Ball={x:originX,y:center,holder:kickoff?null:keeper.id,flight:false};
 const frames:Frame[]=[],events:SimEvent[]=[],contacts:Contact[]=[];let tick=0;
 const moveMemory:MoveMemory=new Map(),moveRandom=rng((seed^0x4d4f5645)>>>0);
 const tackleCooldown=new Map<string,number>(),blockMemory:BlockMemory=new Map(),engaged=new Set<string>();
 const record=(a:Athlete,b:Athlete,intensity:number)=>{if(options.trackContacts&&!contacts.some(c=>c.a===a.id&&c.b===b.id&&c.intensity>=intensity))contacts.push({a:a.id,b:b.id,intensity});};
 const emit=(kind:SimEvent['kind'],player?:string)=>events.push({tick,kind,player,spot:clamp(ball.x,0,100)});
 const frame=()=>{const f:Frame={tick,players:players.map(({rating:_,...p})=>({...p})),ball:{...ball}};if(frames.at(-1)?.tick===tick)frames[frames.length-1]=f;else frames.push(f);};
 const finish=(kind:SimEvent['kind'],result:Result,player?:string):Replay=>{ball.flight=false;ball.loose=false;ball.height=ball.holder?players.find(p=>p.id===ball.holder)?.elevation??0:0;emit(kind,player);frame();return {seed,frames,events,result,endReason:kind,...(options.trackContacts?{contacts}:{})};};
 emit('snap',kicker.id);frame();
 for(tick=1;tick<=flightEnd;tick++){
  const progress=clamp((tick-releaseTick)/duration,0,1);
  // Low initial trajectory gives a legal blocking window near the line.
  const height=4*(scoring?12:kickoff?14:16)*progress*(1-progress)*(kickoff?1:Math.min(1,progress/.16));
  ball=tick<=releaseTick?{x:originX,y:center,holder:keeper.id,flight:false}:{x:clamp(originX+(landing.x-originX)*progress,-10,110),y:center+(landing.y-center)*progress,holder:null,flight:true,height};
  if(tick===releaseTick+1){kicker.ballPose='kick';kicker.ballPoseUntil=tick+7;kicker.ballPoseAngle=Math.atan2(landing.y-center,landing.x-originX)*180/Math.PI;emit('kick',kicker.id);}
  if(tick>=releaseTick+8){delete kicker.ballPose;delete kicker.ballPoseUntil;delete kicker.ballPoseAngle;}
  engaged.clear();resetContactPoses(players);advanceAirborne(players,tick);markGrounded(players,engaged);
  if(placer&&tick>=releaseTick+6){delete placer.ballPose;delete placer.ballPoseUntil;delete placer.ballPoseAngle;}
  if(!scoring){
   step(returner,{x:clamp(landing.x,-9,109),y:clamp(landing.y,1,FIELD_WIDTH-1)});
   if(attack==='punt'&&tick<=releaseTick+12){
    const rushers=receivers.slice(0,6),protectors=coverage.slice(0,6);
    blockAssignments(protectors,rushers,kicker,d,record,engaged,blockMemory,tick);
    for(const p of rushers)step(p,kicker,engaged.has(p.id)?.18:1);
    blockAssignments(receivers.slice(6).filter(p=>p!==returner),coverage.slice(6),returner,-d,record,engaged,blockMemory,tick);
   }else if(kickoff)kickoffBlocks(receivers.filter(p=>p!==returner),coverage,returner,-d,record,engaged,blockMemory,tick,retreat);
   else blockAssignments(receivers.filter(p=>p!==returner),coverage,returner,-d,record,engaged,blockMemory,tick);
   for(let i=0;i<coverage.length;i++){if(attack==='punt'&&tick<=releaseTick+12&&i<6)continue;const p=coverage[i];step(p,{x:clamp(landing.x,-9,109),y:clamp(landing.y+(i-4.5)*(kickoff?4:2.6),1,FIELD_WIDTH-1)},engaged.has(p.id)?.18:.9);}
  }else{
   blockAssignments(coverage.filter(p=>p!==placer),receivers,kickSpot,d,record,engaged,blockMemory,tick);
   for(const p of receivers)step(p,kickSpot,engaged.has(p.id)?.18:.85);
  }
  separatePlayers(players);
  if(placer&&tick<=releaseTick+6){placer.x=originX;placer.y=center+d*HOLD.side;kickerApproach(kicker,kickSpot,d,tick,releaseTick);}
  if(!kickoff&&tick>releaseTick&&tick<=releaseTick+8&&(ball.x-(attack==='extra-point'?originX+d*7:m.ball))*d<=0){
   const rushers=receivers.filter(p=>!engaged.has(p.id)&&!checkedBlock.has(p.id));
   for(const p of rushers){
    const jump=p.rating.jumping??p.rating.acceleration;
    if(jump>=65&&p.airUntil===undefined&&p.landingUntil===undefined&&dist(p,ball)<2.8&&(ball.height??0)<2.8){
     p.airStart=tick;p.airUntil=tick+6;p.airPeak=.35+jump*.006;p.elevation=.25;
     p.ballPose='deflect';p.ballPoseUntil=tick+6;p.ballPoseAngle=Math.atan2(ball.y-p.y,ball.x-p.x)*180/Math.PI;
    }
   }
   const blocker=rushers.sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id)).find(p=>{
    const chance=kickBlockChance(p,ball);if(!chance)return false;checkedBlock.add(p.id);return blockRandom()<chance;
   });
   if(blocker){
    blocker.ballPose='deflect';blocker.ballPoseUntil=tick+6;blocker.ballPoseAngle=Math.atan2(ball.y-blocker.y,ball.x-blocker.x)*180/Math.PI;
    emit('kick-blocked',blocker.id);frame();
    // Redirect backwards or sideways. The loose kick is never recorded as a fumble.
    let vx=-d*(2+blockRandom()*5),vy=(blockRandom()-.5)*8,vz=2+blockRandom()*2,h=ball.height??0;
    const start=tick;let recovery:Athlete|undefined;
    let kickExited=false;
    for(tick=start+1;tick<=start+35;tick++){
     resetContactPoses(players);advanceAirborne(players,tick);
     vz-=9.8*TICK_SECONDS;const previousH=h;h=Math.max(0,h+vz*TICK_SECONDS);
     if(h===0&&previousH>0&&vz< -1.5){vz=-vz*.28;vx*=.76;vy*=.76;}
     const next={x:ball.x+vx*TICK_SECONDS,y:ball.y+vy*TICK_SECONDS};
     const exited=next.x< -10||next.x>110||next.y<0||next.y>FIELD_WIDTH;
     ball={x:clamp(next.x,-10,110),y:clamp(next.y,0,FIELD_WIDTH),holder:null,flight:h>0,height:h,loose:h===0};
     if(h===0){vx*=.72;vy*=.72;}
     for(const p of players)step(p,ball,.9);
     separatePlayers(players);
     if(!exited&&h<.7&&tick-start>=3)recovery=[...players].filter(p=>!grounded(p)&&dist(p,ball)<=1.35&&p.y>0&&p.y<FIELD_WIDTH).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id))[0];
     if(recovery){recovery.ballPose='recover';recovery.ballPoseUntil=tick+5;recovery.ballPoseAngle=Math.atan2(ball.y-recovery.y,ball.x-recovery.x)*180/Math.PI;ball={x:recovery.x,y:recovery.y,holder:recovery.id,flight:false};emit('kick-recovery',recovery.id);frame();break;}
     frame();if(exited){kickExited=true;break;}
    }

    // A blocked scrimmage kick that remains behind the line is a live ball.
    // The kicking side may advance toward its original line to gain; a
    // receiving-side recovery starts a return in the opposite direction.
    const elapsed=Math.ceil(tick*TICK_SECONDS),spot=clamp(ball.x,0,100);
    if(attack==='extra-point')return finish('whistle',{kind:'try',points:0},recovery?.id);
    if(!recovery){
     const ownGoal=100-goal;
     if((ball.x-ownGoal)*d<=0)return finish('safety',{kind:'dead-ball',spot:ownGoal,elapsed});
     return finish(kickExited?'out-of-bounds':'whistle',{kind:'dead-ball',spot,elapsed});
    }
    let carrier:Athlete=recovery,receiverPossessed=carrier.team!==m.possession;
    const returnStart=tick,limit=tick+RUN_OUT_TICKS;
    const resultFor=(team:Athlete['team'],x:number,elapsed:number,boundary?:FumbleBoundary):Result=>{
     const common={spot:clamp(x,0,100),elapsed,...(boundary?{fumbleBoundary:boundary}:{})};
     return team!==m.possession?{kind:'turnover',...common}:receiverPossessed?{kind:'punt',kickingRecovery:true,...common}:{kind:'dead-ball',...common};
    };
    const finishCarrier=(kind:SimEvent['kind'],boundary?:FumbleBoundary)=>finish(kind,resultFor(carrier.team,ball.x,Math.ceil(tick*TICK_SECONDS),boundary),carrier.id);
    type BlockedDrop={vx:number;vy:number;start:number;team:Athlete['team'];originX:number};
    let dropped:BlockedDrop|null=null;
    const resetPursuit=()=>{engaged.clear();blockMemory.clear();tackleCooldown.clear();for(const q of players)if(q.team!==carrier.team&&dist(q,carrier)<2)tackleCooldown.set(q.id,tick+3);};
    const attachCarrier=()=>{ball={x:carrier.x,y:carrier.y,holder:carrier.id,flight:false,height:carrier.elevation??0};};
    carrier.vx=0;carrier.vy=0;resetPursuit();attachCarrier();emit('return',carrier.id);frame();
    for(tick=returnStart+1;tick<=limit;tick++){
     resetContactPoses(players);advanceAirborne(players,tick);
     for(const q of players)if((q.ballPoseUntil??0)<=tick){delete q.ballPose;delete q.ballPoseUntil;delete q.ballPoseAngle;}
     if(dropped){
      const loose:BlockedDrop=dropped;
      const next={x:ball.x+loose.vx*TICK_SECONDS,y:ball.y+loose.vy*TICK_SECONDS};
      const exit=looseBallExit(ball,next,loose.team,loose.originX);
      if(exit){ball={x:exit.x,y:exit.y,holder:null,flight:false};return finish(exit.boundary?.kind??'out-of-bounds',resultFor(loose.team,exit.spot,Math.ceil(tick*TICK_SECONDS),exit.boundary));}
      ball={...next,holder:null,flight:false,loose:true};loose.vx*=.83;loose.vy*=.83;
      for(const q of players)step(q,ball,.92);separatePlayers(players);
      const nearest=players.filter(q=>!grounded(q)&&dist(q,ball)<=1.35&&q.y>0&&q.y<FIELD_WIDTH).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id))[0];
      if(nearest&&tick-loose.start>=3){
       carrier=nearest;receiverPossessed=receiverPossessed||carrier.team!==m.possession;dropped=null;carrier.vx=0;carrier.vy=0;
       carrier.ballPose='recover';carrier.ballPoseUntil=tick+5;attachCarrier();resetPursuit();emit('recovery',carrier.id);
      }
      frame();continue;
     }
     const forward=carrier.team===m.possession?d:-d,advanceGoal=forward===1?100:0,retreatGoal=100-advanceGoal;
     // A recovery in the opponent's end zone is a touchdown immediately.
     if((carrier.x-advanceGoal)*forward>=0)return finishCarrier('touchdown');
     // Recovering the original kick in the kicking team's own end zone can
     // still be advanced; if downed there, the normal safety rule applies.
     const allies=players.filter(q=>q.team===carrier.team&&q!==carrier),opponents=players.filter(q=>q.team!==carrier.team);
     engaged.clear();markGrounded(players,engaged);blockAssignments(allies,opponents,carrier,forward,record,engaged,blockMemory,tick);
     const threats=opponents.filter(q=>!engaged.has(q.id));
     const lanes=[-5,0,5].map(y=>({x:carrier.x+forward*7,y:clamp(carrier.y+y,1,FIELD_WIDTH-1)}));
     const laneValue=(q:{x:number;y:number})=>Math.min(12,...threats.map(p=>dist(q,p)))-Math.abs(q.y-carrier.y)*.15;
     lanes.sort((a,b)=>laneValue(b)-laneValue(a));step(carrier,lanes[0],breakawayScale(carrier,threats));
     for(const q of opponents)step(q,{x:carrier.x+carrier.vx*.2,y:carrier.y+carrier.vy*.2},engaged.has(q.id)?.18:1);
     separatePlayers(players);attachCarrier();
     if((carrier.x-advanceGoal)*forward>=0)return finishCarrier('touchdown');
     const downed=()=>{if((carrier.x-retreatGoal)*forward<=0){ball={...ball,x:retreatGoal};return finishCarrier('safety',{team:carrier.team,kind:'safety'});}return finishCarrier('tackle');};
     if(carrier.y<=0||carrier.y>=FIELD_WIDTH){if((carrier.x-retreatGoal)*forward<=0)return downed();return finishCarrier('out-of-bounds');}
     const tackler=opponents.find(q=>!engaged.has(q.id)&&(tackleCooldown.get(q.id)??0)<=tick&&tackleReach(carrier,q)!==null);
     if(tackler){
      const dive=tackleReach(carrier,tackler)==='dive',move=chooseCarrierMove(carrier,tackler,tick,forward,moveMemory,moveRandom,dive);
      const touched=dist(carrier,tackler)<=TOUCH_RANGE,made=attemptTackle(carrier,tackler,random(),dive,move?.modifier??0);
      if(move){applyCarrierMove(carrier,tackler,move,made,tick,forward);events.push({tick,kind:move.kind,player:carrier.id,spot:clamp(ball.x,0,100),moveSucceeded:!made});}
      if(made||touched)record(tackler,carrier,made?.9:.65);
      if(tick<=limit-8&&carrier.x>0&&carrier.x<100&&random()<((made?fumbleChance(carrier,tackler,dive):dive||!touched?0:stripChance(carrier,tackler))+moveFumbleRisk(carrier,move))){
       if(made){wrapUp(carrier,tackler,carrier.x,players,()=>{tick++;attachCarrier();frame();});fallTogether(carrier,tackler,tick);}
       clearAirborne(carrier);dropped={vx:(random()-.5)*6,vy:(random()-.5)*6,start:tick,team:carrier.team,originX:ball.x};
       ball={x:ball.x,y:ball.y,holder:null,flight:false,loose:true};emit('fumble',carrier.id);frame();continue;
      }
      // Step 127: the tackler reaches him, then he goes down (never out of his own end zone, never into the other one).
      if(made){wrapUp(carrier,tackler,(carrier.x-retreatGoal)*forward<=0?carrier.x:fallSpot(carrier,tackler,forward),players,()=>{tick++;attachCarrier();frame();});return downed();}
      tackleCooldown.set(tackler.id,missTackle(tackler,carrier,tick,dive,move?.kind));frame();
     }
     if(tick%2===0)frame();
    }
    tick=limit;
    if(dropped){const loose:BlockedDrop=dropped;return finish('whistle',resultFor(loose.team,ball.x,Math.ceil(tick*TICK_SECONDS)));}
    const forward=carrier.team===m.possession?d:-d,retreat=forward===1?0:100;
    if((carrier.x-retreat)*forward<=0){ball={...ball,x:retreat};return finishCarrier('safety',{team:carrier.team,kind:'safety'});}
    return finishCarrier('whistle');
   }
  }
  // Initial roughing slice: ordinary scrimmage kicks only. Do not call contact
  // caused by an engaged blocker or flag normal contact outside the vulnerable window.
  if(m.phase==='scrimmage'&&(attack==='punt'||attack==='field-goal')&&!checkedKicker&&tick>=releaseTick+3&&tick<=releaseTick+18){
   const rusher=receivers.filter(p=>!engaged.has(p.id)&&dist(p,kicker)<=1.45&&Math.hypot(p.vx,p.vy)>1.5).sort((a,b)=>dist(a,kicker)-dist(b,kicker))[0];
   if(rusher){checkedKicker=true;if(foulRandom()<personalFoulChance(rusher.rating)){
    const foul:Penalty={code:'roughing-kicker',team:rusher.team,player:rusher.id,spot:clamp(kicker.x,0,100)};
    rusher.contactPose='tackle';rusher.contactTarget=kicker.id;kicker.contactPose='stumble';kicker.contactTarget=rusher.id;
    record(rusher,kicker,.75);
    events.push({tick,kind:'penalty',player:rusher.id,spot:foul.spot,foul});
    return finish('whistle',{kind:'penalty',foul,elapsed:Math.ceil(tick*TICK_SECONDS)},rusher.id);
   }}
  }
  if(tick%2===0&&tick<flightEnd)frame();
  if(scoring){
   const crossing=(goal+d*10-originX)*d/range;
   if(progress>=crossing&&crossing>=0&&crossing<=1){
    // Parabolic height in yards at the actual goal-post plane.
    const height=4*12*crossing*(1-crossing)*Math.min(1,crossing/.16),y=center+(landing.y-center)*crossing;
    const made=height>=3.33&&Math.abs(y-center)<=3.083;
    ball={x:goal+d*10,y,holder:null,flight:false};
    return finish(made?'kick-made':'kick-missed',attack==='extra-point'?{kind:'try',points:made?1:0}:{kind:'field-goal',made,missSpot:clamp(originX,1,99),elapsed:Math.ceil(tick*TICK_SECONDS)},kicker.id);
   }
  }
 }
 if(scoring)return finish('kick-missed',attack==='extra-point'?{kind:'try',points:0}:{kind:'field-goal',made:false,missSpot:clamp(originX,1,99),elapsed:Math.ceil(tick*TICK_SECONDS)},kicker.id);
 const resultAt=(spot:number,elapsed:number,kickingRecovery=false,fumbleBoundary?:FumbleBoundary):Result=>({kind:kickoff?'kickoff':'punt',spot:clamp(spot,0,100),elapsed,...(kickingRecovery?{kickingRecovery:true}:{}),...(fumbleBoundary?{fumbleBoundary}:{})});
 type LooseKick={vx:number;vy:number;start:number;muff:boolean;originX:number;untouched?:boolean};
 const looseState:{current:LooseKick|null}={current:null};
 /** Step 127: the tackler reaches the returner, then he goes down. */
 const reachReturner=(q:Athlete,toX:number)=>wrapUp(returner,q,toX,players,()=>{tick++;ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};frame();});
 const drop=(muff:boolean)=>{clearAirborne(returner);looseState.current={vx:(random()-.5)*6,vy:(random()-.5)*6,start:tick,muff,originX:ball.x};ball={x:ball.x,y:ball.y,holder:null,flight:false,loose:true};emit('fumble',returner.id);frame();};
 // Preserve actual landing coordinates in the replay. A kick downed in the
 // receiving end zone is a touchback in our traditional preview rules; only
 // settlement places the following drive at the receiving 25 (punt: 20).
 if((landing.x-goal)*d>=0){
  if(kickoff&&(landing.x-goal)*d<=10&&dist(returner,ball)<=1.35){
   returner.ballPose='receive';returner.ballPoseUntil=tick+8;returner.ballPoseAngle=d===1?180:0;
   ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};emit('catch',returner.id);frame();
   // Owner check 2026-12-21: the returner takes a knee for the touchback (visible; the reset's get-up follows).
   tick+=6;clearAirborne(returner);returner.vx=0;returner.vy=0;returner.contactPose='down';
   return finish('touchback',resultAt(goal,0),returner.id);
  }
  ball={x:clamp(landing.x,-10,110),y:clamp(landing.y,0,FIELD_WIDTH),holder:null,flight:false};return finish('touchback',resultAt(goal,0));
 }
 // The normal kickoff remains live if nobody fields it. Kicking-team
 // recovery is possible after ten yards (or a receiving touch), not awarded
 // automatically. Untouched punts retain the existing downing rules.
 if(kickoff){const fielders=receivers.filter(p=>dist(p,ball)<=1.35).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));if(fielders.length)returner=fielders[0];}
 if(dist(returner,ball)>1.35){
  if(!kickoff)return finish('whistle',resultAt(ball.x,Math.ceil(flightEnd*TICK_SECONDS)));
  looseState.current={vx:d*(2.5+random()*3),vy:(random()-.5)*4,start:tick,muff:true,originX:ball.x,untouched:true};
  ball={x:ball.x,y:ball.y,holder:null,flight:false,loose:true};frame();
 }else{
  returner.ballPose='receive';returner.ballPoseUntil=tick+5;returner.ballPoseAngle=d===1?180:0;
  if(ball.x>0&&ball.x<100&&random()<clamp(.012+(75-returner.rating.skill)*.001,.005,.10))drop(true);
  else {ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};emit('return',returner.id);frame();}
 }
 for(tick=flightEnd+1;tick<=flightEnd+RUN_OUT_TICKS;tick++){
  if(looseState.current){
   resetContactPoses(players);advanceAirborne(players,tick);
   const next={x:ball.x+looseState.current.vx*TICK_SECONDS,y:ball.y+looseState.current.vy*TICK_SECONDS};
   const exit=looseBallExit(ball,next,returner.team,looseState.current.originX);
   if(exit){
    ball={x:exit.x,y:exit.y,holder:null,flight:false};
    const elapsed=Math.ceil((tick-flightEnd)*TICK_SECONDS);
    // A muff is not possession: a kick exiting the receiving end zone is a touchback.
    if(looseState.current.muff&&exit.boundary?.kind==='safety')return finish('touchback',resultAt(goal,elapsed));
    return finish(exit.boundary?.kind??'out-of-bounds',resultAt(exit.spot,elapsed,false,exit.boundary));
   }
   ball={...next,holder:null,flight:false,loose:true};
   looseState.current.vx*=.83;looseState.current.vy*=.83;
   for(const p of players)step(p,ball,.92);
   separatePlayers(players);
   const candidates=[...players].filter(p=>!grounded(p)&&(!kickoff||!looseState.current?.untouched||onsideEligible(p.team===m.possession,(ball.x-originX)*d,false))).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));
   if(tick-looseState.current.start>=3&&candidates[0]&&dist(candidates[0],ball)<=1.35){
    const recovered=candidates[0],spot=ball.x,wasMuff=looseState.current.muff;
    recovered.ballPose='recover';recovered.ballPoseUntil=tick+5;recovered.ballPoseAngle=Math.atan2(ball.y-recovered.y,ball.x-recovered.x)*180/Math.PI;
    ball={x:recovered.x,y:recovered.y,holder:recovered.id,flight:false};looseState.current=null;
    recovered.vx=0;recovered.vy=0;
    // Kicking-team recovery is dead here (including muffed punts). No advance in this rules slice.
    if(recovered.team===m.possession){
     const elapsed=Math.ceil((tick-flightEnd)*TICK_SECONDS);
     // A possessed return fumbled into the kicking team's scoring end zone can be a TD.
     // Muff recoveries remain dead at the spot in this simplified rules slice.
     if(!wasMuff&&(spot-goal)*d>=0)return finish('touchdown',resultAt(goal,elapsed,true),recovered.id);
     return finish('recovery',resultAt(spot,elapsed,true),recovered.id);
    }
    returner=recovered;emit('recovery',returner.id);blockMemory.clear();tackleCooldown.clear();
    for(const p of players)if(p.team!==returner.team&&dist(p,returner)<2)tackleCooldown.set(p.id,tick+3);
    frame();continue;
   }
   frame();continue;
  }
  if(tick>=(returner.ballPoseUntil??0)){delete returner.ballPose;delete returner.ballPoseUntil;delete returner.ballPoseAngle;}
  engaged.clear();resetContactPoses(players);advanceAirborne(players,tick);markGrounded(players,engaged);
  if(kickoff)kickoffBlocks(receivers.filter(p=>p!==returner),[...coverage,kicker],returner,-d,record,engaged,blockMemory,tick);
  else blockAssignments(receivers.filter(p=>p!==returner),[...coverage,kicker],returner,-d,record,engaged,blockMemory,tick);
  const threats=[...coverage,kicker].filter(p=>!engaged.has(p.id));
  const lanes=[-5,0,5].map(y=>({x:returner.x-d*8,y:clamp(returner.y+y,1,FIELD_WIDTH-1)}));
  const score=(p:{x:number;y:number})=>Math.min(12,...threats.map(q=>dist(p,q)))-Math.abs(p.y-returner.y)*.15;
  lanes.sort((a,b)=>score(b)-score(a));step(returner,lanes[0],breakawayScale(returner,threats));
  for(const p of [...coverage,kicker])step(p,{x:returner.x+returner.vx*.25,y:returner.y+returner.vy*.25},engaged.has(p.id)?.18:1);
  separatePlayers(players);
  ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};
  const elapsed=Math.ceil((tick-flightEnd)*TICK_SECONDS);
  if((returner.x-(100-goal))*(-d)>=0)return finish('touchdown',resultAt(100-goal,elapsed),returner.id);
  const tackler=[...coverage,kicker].find(p=>!engaged.has(p.id)&&(tackleCooldown.get(p.id)??0)<=tick&&tackleReach(returner,p)!==null);
  if(tackler){const dive=tackleReach(returner,tackler)==='dive';const move=chooseCarrierMove(returner,tackler,tick,-d,moveMemory,moveRandom,dive);const touched=dist(returner,tackler)<=TOUCH_RANGE,made=attemptTackle(returner,tackler,random(),dive,move?.modifier??0);if(move){applyCarrierMove(returner,tackler,move,made,tick,-d);events.push({tick,kind:move.kind,player:returner.id,spot:clamp(ball.x,0,100),moveSucceeded:!made});}if(made||touched)record(tackler,returner,made?.9:.65);
   if(tick<=flightEnd+RUN_OUT_TICKS-5&&returner.x>0&&returner.x<100&&returner.y>0&&returner.y<FIELD_WIDTH&&random()<((made?fumbleChance(returner,tackler,dive):dive||!touched?0:stripChance(returner,tackler))+moveFumbleRisk(returner,move))){if(made){reachReturner(tackler,returner.x);fallTogether(returner,tackler,tick);}else tackler.contactPose='strip';drop(false);continue;}
   if(made){reachReturner(tackler,fallSpot(returner,tackler,-d));return finish('tackle',resultAt(ball.x,Math.ceil((tick-flightEnd)*TICK_SECONDS)),returner.id);}tackleCooldown.set(tackler.id,missTackle(tackler,returner,tick,dive,move?.kind));frame();}
  if(returner.y<=0||returner.y>=FIELD_WIDTH)return finish('out-of-bounds',resultAt(ball.x,elapsed),returner.id);
  if(tick%2===0&&frames.at(-1)?.tick!==tick)frame();
 }
 tick=flightEnd+RUN_OUT_TICKS;return finish('whistle',resultAt(ball.x,Math.ceil(RUN_OUT_TICKS*TICK_SECONDS)),returner.id);
}

// Endzone's traditional short-kick ruleset: receiving side can field at any
// distance; kicking side needs ten yards of travel or a receiving-team touch.
// No kicking-team advance. Receiving-team recoveries are downed in this slice.
export function onsideEligible(kicking:boolean,travel:number,receivingTouched:boolean){
 return !kicking||travel>=10||receivingTouched;
}
function simulateOnside(m:Match,seed:number,options:Pick<Options,'ratings'|'trackContacts'>):Replay{
 const random=rng((seed^0x4f4e5344)>>>0),d=direction(m.possession),origin=m.ball,center=FIELD_WIDTH/2;
 const players=formation(m,options.ratings),kicker=players[0],coverage=players.slice(1,11),receivers=players.slice(11);
 kicker.role='K';if(!options.ratings?.O1)kicker.rating={speed:56,acceleration:55,strength:75,skill:78};
 kicker.x=origin;kicker.y=center;
 const side=random()<.5?-1:1,targetY=clamp(center+side*(5+random()*12)+(random()-.5)*(100-kicker.rating.skill)*.06,1,FIELD_WIDTH-1);
 // A short kick can stop short of ten yards, sail too far, or hop awkwardly.
 const length=8.5+random()*8+matchSkillRank(kicker.rating.skills,'Pinpoint Kick')*.25;
 const stopX=clamp(origin+d*length,1,99),duration=19+Math.floor(random()*9);
 coverage.forEach((p,i)=>{p.x=origin-d*(.8+(i%3)*.3);p.y=clamp(targetY+(i-4.5)*3.4,1,FIELD_WIDTH-1);});
 receivers.forEach((p,i)=>{p.x=clamp(origin+d*(i<8?10.5+(i%2)*1.3:17+(i-8)*3),1,99);p.y=3+i*(FIELD_WIDTH-6)/10;});
 let ball:Ball={x:origin,y:center,holder:kicker.id,flight:false},tick=0,touched=false;
 const frames:Frame[]=[],events:SimEvent[]=[],contacts:Contact[]=[];
 const attemptedAt=new Map<string,number>();
 const emit=(kind:SimEvent['kind'],p?:Athlete)=>events.push({tick,kind,player:p?.id,spot:clamp(ball.x,0,100)});
 const frame=()=>{const f:Frame={tick,players:players.map(({rating:_,...p})=>({...p})),ball:{...ball}};if(frames.at(-1)?.tick===tick)frames[frames.length-1]=f;else frames.push(f);};
 const finish=(kind:SimEvent['kind'],p?:Athlete):Replay=>{
  const spot=clamp(ball.x,1,99),kickingRecovery=p?.team===m.possession;
  if(p){ball={x:p.x,y:p.y,holder:p.id,flight:false,height:0};p.ballPose='recover';p.ballPoseUntil=tick+5;p.ballPoseAngle=Math.atan2(ball.y-p.y,ball.x-p.x)*180/Math.PI;}
  else ball={...ball,flight:false,loose:false,height:0};
  emit(kind,p);frame();
  return {seed,frames,events,endReason:kind,result:{kind:'kickoff',spot,elapsed:Math.max(1,Math.ceil(tick*TICK_SECONDS)),...(kickingRecovery?{kickingRecovery:true}:{})},...(options.trackContacts?{contacts}:{})};
 };
 emit('snap',kicker);frame();
 let priorHeight=0;
 for(tick=1;tick<=duration+24;tick++){
  if(tick===1){kicker.ballPose='kick';kicker.ballPoseUntil=7;kicker.ballPoseAngle=Math.atan2(targetY-center,stopX-origin)*180/Math.PI;emit('kick',kicker);emit('onside-kick',kicker);}
  if(tick>=7){delete kicker.ballPose;delete kicker.ballPoseUntil;delete kicker.ballPoseAngle;}
  const progress=clamp(tick/duration,0,1),travel=progress*(2-progress);
  // Successive decreasing hops and final roll; altitude remains independent of ground position.
  const height=progress>=1?0:Math.abs(Math.sin(progress*Math.PI*3))*1.65*(1-progress)+.05*(1-progress);
  ball={x:origin+(stopX-origin)*travel,y:center+(targetY-center)*travel,holder:null,flight:height>.08,height,loose:height<=.08};
  if(priorHeight>.15&&height<=.15)emit('onside-bounce');priorHeight=height;
  for(const p of players){
   if((p.ballPoseUntil??0)<=tick){delete p.ballPose;delete p.ballPoseUntil;delete p.ballPoseAngle;}
   if(p===kicker&&tick<7)continue;
   step(p,ball,p.team===m.possession?.98:.88);
  }
  separatePlayers(players);
  const yards=(ball.x-origin)*d;
  const candidates=players.filter(p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=FIELD_WIDTH&&onsideEligible(p.team===m.possession,yards,touched)&&dist(p,ball)<=1.3&&height<=1.6+(p.elevation??0)&&(attemptedAt.get(p.id)??-10)+4<=tick).sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));
  for(const p of candidates){
   attemptedAt.set(p.id,tick);
   const hands=p.rating.catching??p.rating.skill,ground=height<.25;
   const chance=clamp(.34+hands*.0035+(ground?.12:0)-dist(p,ball)*.10-(p.rating.fatigue??0)*.0015,.18,.9);
   if(random()<chance)return finish('onside-recovery',p);
   if(p.team!==m.possession&&!touched){touched=true;p.ballPose='receive';p.ballPoseUntil=tick+4;emit('onside-muff',p);frame();}
  }
  if(tick%2===0||tick===1)frame();
 }
 // Untouched short kick is awarded at the dead-ball spot, not to a fabricated
 // kicking-team recovery. Receiving side always gets a legal new possession.
 tick=duration+24;return finish('whistle');
}
