// Step 130 (owner report 2026-12-29: "does not show him running to kick the ball, or the step back before running";
// "the players are constantly over each other... huddled... getting into position, they walk over each other").
import {describe,expect,it} from 'vitest';
import {simulatePlay,type Attack} from '../shared/specialTeams';
import {createMatch,type Match} from '../shared/football';
import type {Frame,Replay} from '../shared/simulation';
import {ballAtTheSnap,initialPresentationFrame,samplePresentationFrame} from './playback';
import {huddleFrame,planReset,planShift,sampleReset} from './continuity';
import {resetTarget} from './useResetTransition';
import {settle} from '../shared/football';
import {stageReplay,stagedPlay} from './stageReplay';
const match=(over:Partial<Match>={}):Match=>({...createMatch(),phase:'scrimmage',ball:35,lineToGain:45,down:1,possession:'home',seconds:600,...over});
const kicks:[Attack,Match][]=[['kickoff',match({phase:'kickoff'})],['kickoff',match({phase:'kickoff',possession:'away',ball:65})],['onside-kick',match({phase:'kickoff'})],['punt',match({down:4})],['punt',match({down:4,ball:3})],['field-goal',match({down:4,ball:75})],['field-goal',match({down:4,ball:25,possession:'away',lineToGain:15})],['extra-point',match({phase:'try',ball:98})]];
const at=(f:Frame,id:string)=>f.players.find(p=>p.id===id)!;
/** Everything drawn from the set line-up to the end of the play, ten pictures a second, and when it is drawn. */
const film=(r:Replay)=>[...(r.motion??[]).map(f=>({t:f.tick,f})),...Array.from({length:r.frames.at(-1)!.tick+1},(_,t)=>({t,f:samplePresentationFrame(r.frames,t,r.events) as Frame}))];
describe('kickers kick (Step 130)',()=>{
 it('runs up to the ball and is there at the kick; the rest of the play is the replay\'s own',()=>{
  for(const [attack,m] of kicks)for(let seed=1;seed<=12;seed++){
   const raw=simulatePlay(m,attack,'zone',seed),r=stageReplay(raw),kick=raw.events.find(e=>e.kind==='kick');if(!kick)continue;
   const id=kick.player!,tee=raw.frames[0].ball,show=film(r),d=m.possession==='home'?1:-1,name=`${attack} ${m.possession} seed ${seed}`;
   const before=show.filter(x=>x.t<=kick.tick),far=Math.max(...before.map(x=>Math.hypot(at(x.f,id).x-tee.x,at(x.f,id).y-tee.y)));
   const cramped=attack==='punt'&&m.ball<10;// from his own end line there is no room behind him
   expect(far,name).toBeGreaterThan(attack==='kickoff'||attack==='onside-kick'?6:cramped?.3:2.4);
   const strike=at(show.find(x=>x.t===kick.tick)!.f,id);
   expect(Math.hypot(strike.x-tee.x,strike.y-tee.y),name).toBeLessThan(1);
   // He is running forward into the kick, and never jumps from one picture to the next.
   const run=at(show.find(x=>x.t===kick.tick-2)!.f,id);if(!cramped)expect(run.vx*d,name).toBeGreaterThan(1.2);
   show.slice(1).forEach((x,i)=>expect(Math.hypot(at(x.f,id).x-at(show[i].f,id).x,at(x.f,id).y-at(show[i].f,id).y),`${name} at ${x.t}`).toBeLessThan(1.1));
   // Kickoffs start with steps back from the ball.
   if(attack==='kickoff'||attack==='onside-kick'){expect(Math.hypot(at(show[0].f,id).x-tee.x,at(show[0].f,id).y-tee.y)).toBeLessThan(1);expect(show.slice(0,20).every(x=>at(x.f,id).vx*d<=0)).toBe(true);}
   // Nobody else, no event, no result and no later ball position is touched.
   expect(r.events).toBe(raw.events);expect(r.result).toBe(raw.result);
   // (After a touchdown the celebration follows, Step 132: src/celebrate.test.ts.)
   r.frames.slice(0,raw.frames.length).forEach((f,i)=>{expect(f.players.filter(p=>p.id!==id)).toEqual(raw.frames[i].players.filter(p=>p.id!==id));if(f.tick>=kick.tick)expect(f.ball).toEqual(raw.frames[i].ball);});
   expect(r.frames[raw.frames.length-1].players).toEqual(raw.frames.at(-1)!.players);
  }
 });
 it('keeps one staged copy per play, so the screen does not start the replay again',()=>{
  const play={replay:simulatePlay(kicks[0][1],'kickoff','zone',3)};expect(stagedPlay(play)).toBe(stagedPlay(play));expect(stagedPlay({...play}).replay).toBe(stagedPlay(play).replay);expect(stagedPlay(null)).toBeNull();
 });
});
const close=(f:Frame,yards:number)=>{let n=0;for(let i=0;i<f.players.length;i++)for(let j=i+1;j<f.players.length;j++)if(Math.hypot(f.players[i].x-f.players[j].x,f.players[i].y-f.players[j].y)<yards)n++;return n;};
describe('players keep off each other between plays (Step 130)',()=>{
 it('huddle, break and line-up: nobody walks over anybody',()=>{
  let walks=0,over=0,samples=0;
  for(const possession of ['home','away'] as const)for(let seed=1;seed<=25;seed++){
   const m=match({possession,ball:possession==='home'?35:65,lineToGain:possession==='home'?45:55}),attack=(['inside-run','short-pass','play-action','punt'] as const)[seed%4],r=stageReplay(simulatePlay(m,attack,seed%2?'man':'zone',seed,{alignmentSeed:seed}));
   const huddle=huddleFrame(initialPresentationFrame(m),possession);expect(close(huddle,2.1)).toBe(0);
   const plan=planShift(huddle,ballAtTheSnap(r.motion?.[0]??r.frames[0]))!;walks++;
   for(let t=0;t<=plan.duration;t+=.05){samples++;over+=close(sampleReset(plan,t,0),1.1);}
   // After the play: out of the pile, to the next huddle.
   const target=resetTarget(settle(m,r.result),true,false);if(!target)continue;
   const back=planReset(r.frames.at(-1)!,target.frame,{huddle:false});
   for(let t=back.duration*.5;t<=back.duration;t+=.05){samples++;over+=close(sampleReset(back,t,0),1.1);}
  }
  expect(walks).toBe(50);expect(over/samples).toBeLessThan(.05);
 });
 it('the man in motion runs around his teammates and still ends on his own spot',()=>{
  let n=0,over=0,all=0;
  for(let seed=1;seed<=80;seed++){
   const raw=simulatePlay(match(),'short-pass',seed%2?'man':'zone',seed,{alignmentSeed:seed});if(!raw.motion)continue;n++;
   const r=stageReplay(raw),id=raw.events.find(e=>e.kind==='motion')!.player!;
   expect(r.frames.slice(0,raw.frames.length)).toEqual(raw.frames);expect(at(r.motion![0],id)).toMatchObject({x:at(raw.motion[0],id).x,y:at(raw.motion[0],id).y});
   const show=[...r.motion!,r.frames[0]];
   show.forEach((f,k)=>{const p=at(f,id);all++;if(f.players.some(q=>q!==p&&Math.hypot(q.x-p.x,q.y-p.y)<1.2))over++;
    if(k)expect(Math.hypot(p.x-at(show[k-1],id).x,p.y-at(show[k-1],id).y),`seed ${seed}`).toBeLessThan(1.6);});
  }
  expect(n).toBeGreaterThan(15);expect(over/all).toBeLessThan(.08);
 });
});
