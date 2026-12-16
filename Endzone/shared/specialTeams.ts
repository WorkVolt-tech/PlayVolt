import {direction,opponent,type Match,type Result} from './football';
import {formation,step,rng,FIELD_WIDTH,TICK_SECONDS,simulateScrimmage,type Defense,type Replay,type Frame,type Ball,type SimEvent,type Options,type Contact} from './simulation';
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
 // Prototype kickers use existing 22-athlete formation with special-teams alignment.
 const players=formation(m,options.ratings),kicker=players[0],coverage=players.slice(1,11),receivers=players.slice(11),returner=receivers[10];
 const originX=attack==='extra-point'?goal-d*15:kickoff?m.ball:clamp(m.ball-d*(scoring?7:14),-9,109);
 kicker.x=originX;kicker.y=center;
 const baseRange=scoring?51+random()*14:kickoff?60+random()*14:39+random()*16;
 const range=baseRange*(options.ratings?.O1?(.8+kicker.rating.strength*.004):1);
 const landing={x:originX+d*range,y:center+(random()-.5)*(scoring?10:22)*(options.ratings?.O1?(1.25-kicker.rating.skill*.005):1)};
 const duration=scoring?36:kickoff?43:40;
 for(let i=0;i<coverage.length;i++){if(kickoff){coverage[i].x=originX-d*1.5;coverage[i].y=4+i*(FIELD_WIDTH-8)/9;}}
 if(!scoring){
  receivers.forEach((p,i)=>{p.x=clamp(landing.x-d*(i===10?2:12+(i%3)*7),-8,108);p.y=i===10?clamp(landing.y,1,FIELD_WIDTH-1):4+i*(FIELD_WIDTH-8)/10;});
 }
 let ball:Ball={x:originX,y:center,holder:kicker.id,flight:false};
 const frames:Frame[]=[],events:SimEvent[]=[],contacts:Contact[]=[];let tick=0;
 const emit=(kind:SimEvent['kind'],player?:string)=>events.push({tick,kind,player,spot:clamp(ball.x,0,100)});
 const frame=()=>frames.push({tick,players:players.map(({rating:_,...p})=>({...p})),ball:{...ball}});
 const finish=(kind:SimEvent['kind'],result:Result,player?:string):Replay=>{ball.flight=false;emit(kind,player);frame();return {seed,frames,events,result,endReason:kind,...(options.trackContacts?{contacts}:{})};};
 emit('snap',kicker.id);frame();
 for(tick=1;tick<=duration;tick++){
  const progress=tick/duration;
  ball={x:clamp(originX+(landing.x-originX)*progress,-10,110),y:center+(landing.y-center)*progress,holder:null,flight:true};
  if(tick===1)emit('kick',kicker.id);
  for(const p of coverage)step(p,{x:clamp(landing.x,-9,109),y:clamp(landing.y+(p.y-center)*.2,1,FIELD_WIDTH-1)},.9);
  if(!scoring)step(returner,{x:clamp(landing.x,-9,109),y:clamp(landing.y,1,FIELD_WIDTH-1)});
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
 const resultAt=(spot:number,elapsed:number):Result=>({kind:kickoff?'kickoff':'punt',spot:clamp(spot,0,100),elapsed});
 if((landing.x-goal)*d>=0){ball={x:goal,y:clamp(landing.y,0,FIELD_WIDTH),holder:null,flight:false};return finish('touchback',resultAt(goal,0));}
 // Clean-fielded kick or downed ball at actual landing. No muff/onside/block rules yet.
 if(dist(returner,ball)>2.5)return finish('whistle',resultAt(ball.x,Math.ceil(duration*TICK_SECONDS)));
 ball={x:returner.x,y:returner.y,holder:returner.id,flight:false};emit('return',returner.id);frame();
 for(tick=duration+1;tick<=duration+100;tick++){
  step(returner,{x:returner.x-d*9,y:clamp(returner.y,1,FIELD_WIDTH-1)});
  for(const p of coverage)step(p,returner);
  ball={x:returner.x,y:returner.y,holder:returner.id,flight:false};
  const elapsed=Math.ceil((tick-duration)*TICK_SECONDS);
  if((returner.x-(100-goal))*(-d)>=0)return finish('touchdown',resultAt(100-goal,elapsed),returner.id);
  const tackler=coverage.find(p=>dist(p,returner)<1.25);
  if(tackler){if(options.trackContacts)contacts.push({a:tackler.id,b:returner.id,intensity:.9});return finish('tackle',resultAt(ball.x,elapsed),returner.id);}
  if(tick%2===0)frame();
 }
 return finish('whistle',resultAt(ball.x,10),returner.id);
}
