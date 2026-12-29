// Step 137: a holder for the kick, no whistle or stumble with nobody near, and a quarterback who can run.
import {describe,expect,it} from 'vitest';
import {createMatch,type Match} from './football';
import {openingDown} from './realism';
import {simulatePlay,type Attack} from './specialTeams';
import {SCRAMBLE,TOUCH_RANGE,playerExperience,scrambleChance,scrambleLane,simulateScrimmage,type Athlete,type Point} from './simulation';
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const rating={speed:65,acceleration:65,strength:65,skill:65} as Athlete['rating'];
describe('field goals and extra points',()=>{
 const spots:[Attack,Match][]=[['field-goal',{...createMatch(),phase:'scrimmage',down:4,ball:75,lineToGain:85}],['field-goal',{...createMatch(),phase:'scrimmage',possession:'away',down:4,ball:28,lineToGain:20}],['extra-point',{...createMatch(),phase:'try',ball:85}]];
 it.each(spots)('%s: a holder takes the snap and holds the ball on the spot; the kicker runs up to it',(attack,m)=>{
  for(let seed=1;seed<=25;seed++){
   const r=simulatePlay(m,attack,'zone',seed*7919),kick=r.events.find(e=>e.kind==='kick');if(!kick)continue;
   const first=r.frames[0],holder=first.players.find(p=>p.id===first.ball.holder)!;
   expect(holder.role).not.toBe('K');expect(holder.ballPose).toBe('hold');
   const before=r.frames.filter(f=>f.tick<kick.tick);
   for(const f of before){expect(f.ball.holder).toBe(holder.id);const h=f.players.find(p=>p.id===holder.id)!;expect(gap(h,holder)).toBeLessThan(.01);}
   const kicker=(f:typeof first)=>f.players.find(p=>p.role==='K'&&p.team===holder.team)!;
   expect(gap(kicker(first),first.ball)).toBeGreaterThan(3);
   expect(gap(kicker(r.frames.filter(f=>f.tick<=kick.tick).at(-1)!),first.ball)).toBeLessThan(1.2);
   expect(kick.player).toBe(kicker(first).id);
  }
 });
});
describe('nobody near',()=>{
 it('no return or run is whistled dead with the runner on his feet, and a stumble needs a hand on him',()=>{
  const kickoff={...createMatch()},down=openingDown();
  for(const [m,attack,n] of [[kickoff,'kickoff',500],[{...down,down:4},'punt',150],[down,'inside-run',120],[down,'end-around',120],[down,'short-pass',120]] as [Match,Attack,number][])for(let s=1;s<=n;s++){
   const r=simulatePlay(m,attack,'zone',s*7919,{alignmentSeed:s}),last=r.frames.at(-1)!,carrier=last.players.find(p=>p.id===last.ball.holder);
   if(r.endReason==='whistle'&&carrier&&last.tick>0)expect(carrier.contactPose,`${attack} ${s}`).toBe('down');
   for(const f of r.frames)for(const p of f.players)if(p.contactPose==='stumble'&&p.contactTarget){const q=f.players.find(q=>q.id===p.contactTarget)!;expect(gap(p,q)).toBeLessThanOrEqual(TOUCH_RANGE+.35);}
  }
 },60000);
});
describe('the quarterback runs',()=>{
 const m=openingDown(),runs=Array.from({length:240},(_,i)=>simulateScrimmage(m,{offense:'short-pass',defense:i%2?'man':'run-contain',seed:(i+1)*7919,alignmentSeed:i+1}));
 const out=runs.filter(r=>r.events.some(e=>e.kind==='scramble'));
 it('leaves the pocket on some passes, not most, and gains when he crosses the line',()=>{
  expect(out.length/runs.length).toBeGreaterThan(.03);expect(out.length/runs.length).toBeLessThan(.2);
  const gains=out.filter(r=>!r.events.some(e=>e.kind==='throw')&&r.result.kind==='dead-ball').map(r=>(r.result as {spot:number}).spot-m.ball);
  expect(gains.length).toBeGreaterThan(4);expect(gains.reduce((a,b)=>a+b,0)/gains.length).toBeGreaterThan(1);
 });
 it('never throws forward after he has crossed the line',()=>{
  for(const r of out){const t=r.events.find(e=>e.kind==='throw');if(t)expect(t.spot).toBeLessThanOrEqual(m.ball+.01);}
 });
 it('sometimes dives for the first down on any down',()=>{
  let dives=0;for(const [offense,defense] of [['short-pass','man'],['play-action','deep-coverage'],['play-action','man']] as const)for(let s=1;s<=250;s++){const r=simulateScrimmage(m,{offense,defense,seed:s*7919,alignmentSeed:s});if(r.events.some(e=>e.kind==='scramble')&&r.events.some(e=>e.kind==='forward-dive'&&e.player==='O1'))dives++;}
  expect(dives).toBeGreaterThan(1);
 },60000);
 it('getting away is mostly awareness, then experience and Pocket Escape; only a little speed and no accuracy',()=>{
  const chance=(r:Partial<Athlete['rating']>)=>scrambleChance({...rating,skill:75,awareness:75,...r},'covered'),plain=chance({});
  expect(chance({skill:95})).toBe(plain);expect(chance({awareness:90})-plain).toBeGreaterThan(3*(chance({speed:80,acceleration:80})-plain));
  expect(chance({experience:90})).toBeGreaterThan(plain);expect(chance({experience:0})).toBeLessThan(plain);
  expect(chance({skills:{'Pocket Escape':3}})).toBeGreaterThan(chance({skills:{'Pocket Escape':1}}));
  expect(chance({fatigue:60})).toBeLessThan(plain);expect(chance({awareness:45,experience:0})).toBe(SCRAMBLE.min);
  expect(playerExperience(21,0)).toBe(0);expect(playerExperience(30,10)).toBeGreaterThan(playerExperience(30,0));
 });
 it('a raw quarterback rarely gets away, a seasoned one with the skill much more often',()=>{
  const escapes=(q:Partial<Athlete['rating']>)=>{let n=0;for(let s=1;s<=250;s++)if(simulateScrimmage(m,{offense:'play-action',defense:'man',seed:s*7919,alignmentSeed:s,ratings:{O1:q}}).events.some(e=>e.kind==='scramble'))n++;return n;};
  const raw=escapes({skill:75,awareness:60,experience:0}),good=escapes({skill:75,awareness:88,experience:80,skills:{'Pocket Escape':2}});
  expect(raw).toBeLessThan(12);expect(good).toBeGreaterThan(raw*3);
 },60000);
 it('runs to the open side and stays when every way is closed',()=>{
  const qb={x:20,y:26},left=[{x:22,y:32,vx:-4},{x:24,y:28,vx:-4}];
  expect(scrambleLane(qb,25,1,left)!.y).toBeLessThan(26);
  expect(scrambleLane(qb,25,1,[18,22,26,30,34].map(y=>({x:22,y,vx:-5})))).toBeNull();
 });
});
