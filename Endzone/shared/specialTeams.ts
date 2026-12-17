import {direction,opponent,type Match,type Result,type FumbleBoundary,type Penalty} from './football';
import {formation,step,rng,blockAssignments,separatePlayers,resetContactPoses,advanceAirborne,clearAirborne,attemptTackle,tackleReach,chooseCarrierMove,applyCarrierMove,moveFumbleRisk,type MoveMemory,fumbleChance,stripChance,personalFoulChance,looseBallExit,type BlockMemory,FIELD_WIDTH,TICK_SECONDS,simulateScrimmage,type Defense,type Replay,type Frame,type Ball,type SimEvent,type Options,type Contact,type Athlete} from './simulation';
export type Attack='inside-run'|'short-pass'|'punt'|'field-goal'|'kickoff'|'extra-point'|'two-point';
export function availableAttacks(m:Match):Attack[]{
 if(m.phase==='kickoff'||m.phase==='free-kick')return ['kickoff'];
 if(m.phase==='try')return ['extra-point','two-point'];
 if(m.phase==='scrimmage')return m.down===4?['inside-run','short-pass','punt','field-goal']:['inside-run','short-pass'];
 return [];
}
export const canPlay=(m:Match)=>availableAttacks(m).length>0;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const dist=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
export function simulatePlay(m:Match,attack:Attack,defense:Defense,seed:number,options:Pick<Options,'ratings'|'trackContacts'>={}):Replay{
 if(!availableAttacks(m).includes(attack)||!['zone','man'].includes(defense)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('INVALID_PLAY');
 if(attack==='inside-run'||attack==='short-pass')return simulateScrimmage(m,{offense:attack,defense,seed,...options});
 if(attack==='two-point'){
  const r=simulateScrimmage({...m,phase:'scrimmage'},{offense:'inside-run',defense,seed,...options});
  return {...r,result:{kind:'try',points:r.result.kind==='dead-ball'&&r.result.spot===(direction(m.possession)===1?100:0)?2:0}};
 }
 const random=rng(seed),d=direction(m.possession),goal=d===1?100:0,center=FIELD_WIDTH/2;
 const scoring=attack==='field-goal'||attack==='extra-point',kickoff=attack==='kickoff';
 // Preserve match-local slot IDs for career bindings; assign dedicated specialist roles.
 const players=formation(m,options.ratings),kicker=players[0],coverage=players.slice(1,11),receivers=players.slice(11);
 let returner=receivers[10];
 kicker.role=attack==='punt'?'P':'K';
 if(!options.ratings?.O1)kicker.rating={speed:56,acceleration:55,strength:attack==='punt'?78:75,skill:78};
 const originX=attack==='extra-point'?goal-d*15:kickoff?m.ball:clamp(m.ball-d*(scoring?7:14),-9,109);
 kicker.x=originX;kicker.y=center;
 const baseRange=scoring?51+random()*14:kickoff?60+random()*14:39+random()*16;
 const range=baseRange*(options.ratings?.O1?(.8+kicker.rating.strength*.004):1);
 const landing={x:originX+d*range,y:center+(random()-.5)*(scoring?10:22)*(options.ratings?.O1?(1.25-kicker.rating.skill*.005):1)};
 const duration=scoring?36:kickoff?43:40;
 const foulRandom=rng((seed^0x4b49434b)>>>0);let checkedKicker=false;
 for(let i=0;i<coverage.length;i++){if(kickoff){coverage[i].x=originX-d*1.5;coverage[i].y=4+i*(FIELD_WIDTH-8)/9;}}
 if(!scoring&&attack!=='punt'){
  receivers.forEach((p,i)=>{p.x=clamp(landing.x-d*(i===10?2:12+(i%3)*7),-8,108);p.y=i===10?clamp(landing.y,1,FIELD_WIDTH-1):4+i*(FIELD_WIDTH-8)/10;});
 }
 if(attack==='punt'){
  // Keep six rushers near the line and five return-side players downfield.
  receivers.slice(6).forEach((p,i)=>{p.x=clamp(landing.x-d*(i===4?2:15+(i%3)*6),-8,108);p.y=i===4?clamp(landing.y,1,FIELD_WIDTH-1):6+i*(FIELD_WIDTH-12)/3;});
 }
 let ball:Ball={x:originX,y:center,holder:kicker.id,flight:false};
 const frames:Frame[]=[],events:SimEvent[]=[],contacts:Contact[]=[];let tick=0;
 const moveMemory:MoveMemory=new Map(),moveRandom=rng((seed^0x4d4f5645)>>>0);
 const tackleCooldown=new Map<string,number>(),blockMemory:BlockMemory=new Map(),engaged=new Set<string>();
 const record=(a:Athlete,b:Athlete,intensity:number)=>{if(options.trackContacts&&!contacts.some(c=>c.a===a.id&&c.b===b.id&&c.intensity>=intensity))contacts.push({a:a.id,b:b.id,intensity});};
 const emit=(kind:SimEvent['kind'],player?:string)=>events.push({tick,kind,player,spot:clamp(ball.x,0,100)});
 const frame=()=>{const f:Frame={tick,players:players.map(({rating:_,...p})=>({...p})),ball:{...ball}};if(frames.at(-1)?.tick===tick)frames[frames.length-1]=f;else frames.push(f);};
 const finish=(kind:SimEvent['kind'],result:Result,player?:string):Replay=>{ball.flight=false;ball.height=ball.holder?players.find(p=>p.id===ball.holder)?.elevation??0:0;emit(kind,player);frame();return {seed,frames,events,result,endReason:kind,...(options.trackContacts?{contacts}:{})};};
 emit('snap',kicker.id);frame();
 for(tick=1;tick<=duration;tick++){
  const progress=tick/duration;
  ball={x:clamp(originX+(landing.x-originX)*progress,-10,110),y:center+(landing.y-center)*progress,holder:null,flight:true,height:4*(scoring?12:kickoff?14:16)*progress*(1-progress)};
  if(tick===1){kicker.ballPose='kick';kicker.ballPoseUntil=8;kicker.ballPoseAngle=Math.atan2(landing.y-center,landing.x-originX)*180/Math.PI;emit('kick',kicker.id);}
  if(tick>=8){delete kicker.ballPose;delete kicker.ballPoseUntil;delete kicker.ballPoseAngle;}
  engaged.clear();resetContactPoses(players);advanceAirborne(players,tick);
  if(!scoring){
   step(returner,{x:clamp(landing.x,-9,109),y:clamp(landing.y,1,FIELD_WIDTH-1)});
   if(attack==='punt'&&tick<=12){
    const rushers=receivers.slice(0,6),protectors=coverage.slice(0,6);
    blockAssignments(protectors,rushers,kicker,d,record,engaged,blockMemory,tick);
    for(const p of rushers)step(p,kicker,engaged.has(p.id)?.18:1);
    blockAssignments(receivers.slice(6).filter(p=>p!==returner),coverage.slice(6),returner,-d,record,engaged,blockMemory,tick);
   }else blockAssignments(receivers.filter(p=>p!==returner),coverage,returner,-d,record,engaged,blockMemory,tick);
   for(let i=0;i<coverage.length;i++){if(attack==='punt'&&tick<=12&&i<6)continue;const p=coverage[i];step(p,{x:clamp(landing.x,-9,109),y:clamp(landing.y+(i-4.5)*2.6,1,FIELD_WIDTH-1)},engaged.has(p.id)?.18:.9);}
  }else{
   blockAssignments(coverage,receivers,kicker,d,record,engaged,blockMemory,tick);
   for(const p of receivers)step(p,kicker,engaged.has(p.id)?.18:.85);
  }
  separatePlayers(players);
  // Initial roughing slice: ordinary scrimmage kicks only. Do not call contact
  // caused by an engaged blocker or flag normal contact outside the vulnerable window.
  if(m.phase==='scrimmage'&&(attack==='punt'||attack==='field-goal')&&!checkedKicker&&tick>=3&&tick<=18){
   const rusher=receivers.filter(p=>!engaged.has(p.id)&&dist(p,kicker)<=1.45&&Math.hypot(p.vx,p.vy)>1.5).sort((a,b)=>dist(a,kicker)-dist(b,kicker))[0];
   if(rusher){checkedKicker=true;if(foulRandom()<personalFoulChance(rusher.rating)){
    const foul:Penalty={code:'roughing-kicker',team:rusher.team,player:rusher.id,spot:clamp(kicker.x,0,100)};
    rusher.contactPose='tackle';rusher.contactTarget=kicker.id;kicker.contactPose='stumble';kicker.contactTarget=rusher.id;
    record(rusher,kicker,.75);
    events.push({tick,kind:'penalty',player:rusher.id,spot:foul.spot,foul});
    return finish('whistle',{kind:'penalty',foul,elapsed:Math.ceil(tick*TICK_SECONDS)},rusher.id);
   }}
  }
  if(tick%2===0&&tick<duration)frame();
  if(scoring){
   const crossing=(goal+d*10-originX)*d/range;
   if(progress>=crossing&&crossing>=0&&crossing<=1){
    // Parabolic height in yards at the actual goal-post plane.
    const height=4*12*crossing*(1-crossing),y=center+(landing.y-center)*crossing;
    const made=height>=3.33&&Math.abs(y-center)<=3.083;
    ball={x:goal+d*10,y,holder:null,flight:false};
    return finish(made?'kick-made':'kick-missed',attack==='extra-point'?{kind:'try',points:made?1:0}:{kind:'field-goal',made,missSpot:clamp(originX,1,99),elapsed:Math.ceil(tick*TICK_SECONDS)},kicker.id);
   }
  }
 }
 if(scoring)return finish('kick-missed',attack==='extra-point'?{kind:'try',points:0}:{kind:'field-goal',made:false,missSpot:clamp(originX,1,99),elapsed:Math.ceil(tick*TICK_SECONDS)},kicker.id);
 const resultAt=(spot:number,elapsed:number,kickingRecovery=false,fumbleBoundary?:FumbleBoundary):Result=>({kind:kickoff?'kickoff':'punt',spot:clamp(spot,0,100),elapsed,...(kickingRecovery?{kickingRecovery:true}:{}),...(fumbleBoundary?{fumbleBoundary}:{})});
 type LooseKick={vx:number;vy:number;start:number;muff:boolean;originX:number};
 const looseState:{current:LooseKick|null}={current:null};
 const drop=(muff:boolean)=>{clearAirborne(returner);looseState.current={vx:(random()-.5)*6,vy:(random()-.5)*6,start:tick,muff,originX:ball.x};ball={x:ball.x,y:ball.y,holder:null,flight:false,loose:true};emit('fumble',returner.id);frame();};
 if((landing.x-goal)*d>=0){ball={x:goal,y:clamp(landing.y,0,FIELD_WIDTH),holder:null,flight:false};return finish('touchback',resultAt(goal,0));}
 // A muff requires a receiving player within fielding reach; untouched punts remain downed.
 if(dist(returner,ball)>2.5)return finish('whistle',resultAt(ball.x,Math.ceil(duration*TICK_SECONDS)));
 returner.ballPose='receive';returner.ballPoseUntil=tick+5;returner.ballPoseAngle=d===1?180:0;
 if(ball.x>0&&ball.x<100&&random()<clamp(.012+(75-returner.rating.skill)*.001,.005,.10))drop(true);
 else {ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};emit('return',returner.id);frame();}
 for(tick=duration+1;tick<=duration+125;tick++){
  if(looseState.current){
   resetContactPoses(players);advanceAirborne(players,tick);
   const next={x:ball.x+looseState.current.vx*TICK_SECONDS,y:ball.y+looseState.current.vy*TICK_SECONDS};
   const exit=looseBallExit(ball,next,returner.team,looseState.current.originX);
   if(exit){
    ball={x:exit.x,y:exit.y,holder:null,flight:false};
    const elapsed=Math.ceil((tick-duration)*TICK_SECONDS);
    // A muff is not possession: a kick exiting the receiving end zone is a touchback.
    if(looseState.current.muff&&exit.boundary?.kind==='safety')return finish('touchback',resultAt(goal,elapsed));
    return finish(exit.boundary?.kind??'out-of-bounds',resultAt(exit.spot,elapsed,false,exit.boundary));
   }
   ball={...next,holder:null,flight:false,loose:true};
   looseState.current.vx*=.83;looseState.current.vy*=.83;
   for(const p of players)step(p,ball,.92);
   separatePlayers(players);
   const candidates=[...players].sort((a,b)=>dist(a,ball)-dist(b,ball)||a.id.localeCompare(b.id));
   if(tick-looseState.current.start>=3&&(dist(candidates[0],ball)<=1.35||tick-looseState.current.start>=25||tick===duration+125)){
    const recovered=candidates[0],spot=ball.x,wasMuff=looseState.current.muff;
    recovered.ballPose='recover';recovered.ballPoseUntil=tick+5;recovered.ballPoseAngle=Math.atan2(ball.y-recovered.y,ball.x-recovered.x)*180/Math.PI;
    ball={x:recovered.x,y:recovered.y,holder:recovered.id,flight:false};looseState.current=null;
    recovered.vx=0;recovered.vy=0;
    // Kicking-team recovery is dead here (including muffed punts). No advance in this rules slice.
    if(recovered.team===m.possession){
     const elapsed=Math.ceil((tick-duration)*TICK_SECONDS);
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
  engaged.clear();resetContactPoses(players);advanceAirborne(players,tick);
  blockAssignments(receivers.filter(p=>p!==returner),[...coverage,kicker],returner,-d,record,engaged,blockMemory,tick);
  const threats=[...coverage,kicker].filter(p=>!engaged.has(p.id));
  const lanes=[-5,0,5].map(y=>({x:returner.x-d*8,y:clamp(returner.y+y,1,FIELD_WIDTH-1)}));
  const score=(p:{x:number;y:number})=>Math.min(12,...threats.map(q=>dist(p,q)))-Math.abs(p.y-returner.y)*.15;
  lanes.sort((a,b)=>score(b)-score(a));step(returner,lanes[0]);
  for(const p of [...coverage,kicker])step(p,{x:returner.x+returner.vx*.25,y:returner.y+returner.vy*.25},engaged.has(p.id)?.18:1);
  separatePlayers(players);
  ball={x:returner.x,y:returner.y,holder:returner.id,flight:false,height:returner.elevation??0};
  const elapsed=Math.ceil((tick-duration)*TICK_SECONDS);
  if((returner.x-(100-goal))*(-d)>=0)return finish('touchdown',resultAt(100-goal,elapsed),returner.id);
  const tackler=[...coverage,kicker].find(p=>!engaged.has(p.id)&&(tackleCooldown.get(p.id)??0)<=tick&&tackleReach(returner,p)!==null);
  if(tackler){const dive=tackleReach(returner,tackler)==='dive';const move=chooseCarrierMove(returner,tackler,tick,-d,moveMemory,moveRandom,dive);const made=attemptTackle(returner,tackler,random(),dive,move?.modifier??0);if(move){applyCarrierMove(returner,tackler,move,made,tick,-d);events.push({tick,kind:move.kind,player:returner.id,spot:clamp(ball.x,0,100),moveSucceeded:!made});}record(tackler,returner,made?.9:.65);
   if(tick<=duration+120&&returner.x>0&&returner.x<100&&returner.y>0&&returner.y<FIELD_WIDTH&&random()<((made?fumbleChance(returner,tackler,dive):dive?0:stripChance(returner,tackler))+moveFumbleRisk(returner,move))){if(!made)tackler.contactPose='strip';drop(false);continue;}
   if(made)return finish('tackle',resultAt(ball.x,elapsed),returner.id);tackleCooldown.set(tackler.id,tick+(dive?10:6));frame();}
  if(returner.y<=0||returner.y>=FIELD_WIDTH)return finish('out-of-bounds',resultAt(ball.x,elapsed),returner.id);
  if(tick%2===0&&frames.at(-1)?.tick!==tick)frame();
 }
 tick=duration+125;return finish('whistle',resultAt(ball.x,Math.ceil(125*TICK_SECONDS)),returner.id);
}
