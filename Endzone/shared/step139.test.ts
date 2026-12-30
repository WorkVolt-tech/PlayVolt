import {describe,expect,it} from 'vitest';
import {advanceAirborne,attemptTackle,catchOpportunity,contestBlock,fallTogether,getUpTicks,goDown,GET_UP,grounded,missTackle,separatePlayers,step,type Athlete} from './simulation';
import {simulatePlay,type Attack} from './specialTeams';
import {openingDown} from './realism';
import {createMatch} from './football';
const rating={speed:75,acceleration:70,strength:70,skill:70,stamina:80};
const man=(id:string,x:number,y=26,vx=0):Athlete=>({id,team:id[0]==='h'?'home':'away',role:'LB',x,y,vx,vy:0,rating});
describe('Step 139: a man on the ground has to get up',()=>{
 it('takes about two seconds, less for the agile and fresh, more for the tired',()=>{
  expect(getUpTicks(rating)).toBe(21);
  expect(getUpTicks({...rating,agility:95})).toBeLessThan(21);expect(getUpTicks({...rating,fatigue:80})).toBe(25);
  expect(getUpTicks({...rating,agility:99,skills:{'Recovery Step':3}} as never)).toBeGreaterThanOrEqual(GET_UP.min);
 });
 it('cannot run, block or catch until he is up, then starts from a standstill',()=>{
  const p=man('a1',50,26,7),runner=man('h1',52);missTackle(p,runner,10,true);
  expect(grounded(p)).toBe(true);expect(p.downUntil).toBe(31);
  for(let t=11;t<31;t++){advanceAirborne([p],t);step(p,{x:90,y:26});}
  expect(p.x).toBeLessThan(51.5);expect(grounded(p)).toBe(true);
  expect(catchOpportunity(p,{x:p.x,y:p.y,height:1},true)).toBeNull();
  const engaged=new Set<string>();contestBlock(man('h2',p.x+1),p,20,new Map(),engaged,()=>{});expect(engaged.size).toBe(0);
  advanceAirborne([p],31);expect(grounded(p)).toBe(false);expect(p.vx).toBe(0);
  const from=p.x;for(let t=0;t<10;t++)step(p,{x:90,y:26});expect(p.x).toBeGreaterThan(from+1);
 });
 it('a missed wrap-up stays on his feet; a man run over does not; a fumbled hit floors both',()=>{
  const p=man('a1',50),c=man('h1',51);
  expect(missTackle(p,c,10,false)).toBe(16);expect(grounded(p)).toBe(false);
  expect(missTackle(p,c,10,false,'truck')).toBe(33);expect(grounded(p)).toBe(true);
  const q=man('a2',50);fallTogether(c,q,40);expect(grounded(c)&&grounded(q)).toBe(true);
 });
 it('a carrier on the ground is down when touched',()=>{
  const c=man('h1',51);goDown(c,5);expect(attemptTackle(c,man('a1',50.3),.999)).toBe(true);
  expect(attemptTackle(man('h1',51),man('a1',50.3),.999)).toBe(false);
 });
 it('the others step around him; he is not pushed',()=>{
  const p=man('a1',50),q=man('h1',50.4,26.2);goDown(p,1);for(let i=0;i<6;i++)separatePlayers([p,q]);
  expect([p.x,p.y]).toEqual([50,26]);expect(Math.hypot(q.x-p.x,q.y-p.y)).toBeGreaterThanOrEqual(1.07);
 });
 it('in whole plays nobody on the ground runs, tackles again or takes the ball',()=>{
  let falls=0,ups=0;const kick=createMatch(),down=openingDown();
  for(const play of ['inside-run','jet-sweep','short-pass','kickoff','punt'] as Attack[])for(let seed=1;seed<=60;seed++){
   const m=play==='kickoff'?kick:play==='punt'?{...down,down:4 as const}:down,r=simulatePlay(m,play,'zone',seed,{alignmentSeed:seed});
   for(let i=1;i<r.frames.length;i++)for(const p of r.frames[i].players){
    const was=r.frames[i-1].players.find(q=>q.id===p.id)!,at=play+' '+seed+' t'+r.frames[i].tick+' '+p.id;
    if(was.downUntil===undefined){if(p.downUntil!==undefined)falls++;continue;}
    if(p.downUntil===undefined){ups++;expect(r.frames[i].tick,at).toBeGreaterThanOrEqual(was.downUntil);continue;}
    expect(p.downUntil,at).toBe(was.downUntil);
    if(r.frames[i-1].tick>was.downStart!)expect(Math.hypot(p.vx,p.vy),at).toBeLessThan(3.5);
    if(r.frames[i].ball.holder===p.id)expect(r.frames[i-1].ball.holder,at).toBe(p.id);
   }
   const last=r.frames.at(-1)!,carrier=last.players.find(p=>p.id===last.ball.holder);
   if(r.endReason==='tackle'&&carrier?.contactTarget)expect(last.players.find(p=>p.id===carrier.contactTarget)?.downUntil,play+' '+seed).toBeUndefined();
  }
  expect(falls).toBeGreaterThan(40);expect(ups).toBeGreaterThan(10);
 });
});
