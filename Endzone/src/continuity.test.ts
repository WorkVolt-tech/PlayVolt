import {stageReplay} from './stageReplay';
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from '../shared/football';
import {simulatePlay,availableAttacks} from '../shared/specialTeams';
import {initialPresentationFrame} from './playback';
import {matchToTargets,huddleFrame,HUDDLE_DEPTH,BREAK_MIN_SECONDS,BREAK_MAX_SECONDS,planReset,planShift,shiftTicks,sampleReset,RESET_MIN_SECONDS,RESET_MAX_SECONDS,GETUP_SECONDS,HUDDLE_RADIUS} from './continuity';
import {resetTarget} from './useResetTransition';
const start=(spot=25):Match=>settle(createMatch(),{kind:'kickoff',spot,elapsed:0}).match;
const finished=(seed:number)=>{const before=start(),replay=simulatePlay(before,'inside-run','zone',seed);return {before,replay,after:settle(before,replay.result)};};
const pos=(f:{players:{id:string;x:number;y:number}[]})=>Object.fromEntries(f.players.map(p=>[p.id,[+p.x.toFixed(6),+p.y.toFixed(6)]]));
describe('continuous on-field action between plays',()=>{
 it('the reset ends in both huddles (or on the formation); breaking on the call ends exactly at the snap, so nobody teleports',()=>{
  for(const seed of [1,2,3,4,5,6,7,8]){
   const {after}=finished(seed),target=resetTarget(after,true,false);
   if(!target)continue;
   // After a score the try is next: the two-point try starts from the scrimmage formation (the extra-point alignment is a pre-snap shift, tested below).
   const play=availableAttacks(after.match).includes('inside-run')?'inside-run':'two-point';
   const next=after.match.phase==='kickoff'?stageReplay(simulatePlay(after.match,'kickoff' as never,'zone',seed+100)):simulatePlay(after.match,play as never,'zone',seed+100);
   const first=next.motion?.[0]??next.frames[0]; // the play starts with its pre-snap motion when it has one
   if(target.huddle){
    // Owner feedback 2026-12-21: both teams wait in their huddles for the call, then break to the line.
    const brk=planShift(target.frame,first)!;
    expect(brk.duration).toBeGreaterThanOrEqual(BREAK_MIN_SECONDS);expect(brk.duration).toBeLessThanOrEqual(BREAK_MAX_SECONDS);
    expect(pos(sampleReset(brk,0,0))).toEqual(pos(target.frame));expect(pos(sampleReset(brk,brk.duration,0))).toEqual(pos(first));
   }else expect(pos(target.frame)).toEqual(pos(first)); // Step 59b: the varied alignment is taken during the reset
  }
  // Kickoff after a score uses the kickoff alignment, not the scrimmage formation.
  const kick=createMatch();expect(pos(initialPresentationFrame(kick))).toEqual(pos(stageReplay(simulatePlay(kick,'kickoff' as never,'zone',9)).motion![0])); // Step 130: the kicker behind the tee
 });
 it('starts from the final whistle frame, ends on the formation, bounded duration, deterministic',()=>{
  const {replay,after}=finished(3),from=replay.frames.at(-1)!,to=initialPresentationFrame(after.match);
  const plan=planReset(from,to,{huddle:true});
  expect(plan.duration).toBeGreaterThanOrEqual(RESET_MIN_SECONDS);expect(plan.duration).toBeLessThanOrEqual(RESET_MAX_SECONDS);
  expect(pos(sampleReset(plan,0,from.tick))).toEqual(pos(from));
  expect(pos(sampleReset(plan,plan.duration,from.tick+40))).toEqual(pos(to));
  expect(sampleReset(plan,plan.duration,99).ball).toEqual(to.ball);
  expect(planReset(from,to,{huddle:true})).toEqual(plan);
 });
 it('moves smoothly: no player jumps between 60 fps samples, and joggers carry velocity for the running gait',()=>{
  const {replay,after}=finished(5),from=replay.frames.at(-1)!,plan=planReset(from,initialPresentationFrame(after.match),{huddle:true});
  let prev=sampleReset(plan,0,0),moving=0,maxStep=0;
  for(let s=1/60;s<=plan.duration+1e-9;s+=1/60){
   const f=sampleReset(plan,s,0);
   for(const p of f.players){const q=prev.players.find(x=>x.id===p.id)!;maxStep=Math.max(maxStep,Math.hypot(p.x-q.x,p.y-q.y));expect(Number.isFinite(p.x)&&Number.isFinite(p.y)).toBe(true);}
   moving+=f.players.filter(p=>Math.hypot(p.vx,p.vy)>.18).length;prev=f;
  }
  expect(maxStep).toBeLessThan(1.2);expect(moving).toBeGreaterThan(200);
  expect(sampleReset(plan,plan.duration,0).players.every(p=>p.vx===0&&p.vy===0)).toBe(true);
 });
 it('offense gathers in a huddle behind the ball and holds before breaking; defense does not',()=>{
  const {replay,after}=finished(4),from=replay.frames.at(-1)!,to=initialPresentationFrame(after.match);
  const plan=planReset(from,to,{huddle:true});
  expect(plan.huddle).not.toBeNull();
  const offense=to.players.find(p=>p.role==='OL')!.team; // the ball is set in front of the center (no holder) before the snap
  const legs=plan.plans.filter(p=>p.legs.length===2);
  expect(legs.length).toBe(11);
  const arrive=Math.max(...legs.map(p=>p.legs[0].end)),breakAt=Math.min(...legs.map(p=>p.legs[1].start));
  expect(breakAt).toBeGreaterThan(arrive);
  const mid=sampleReset(plan,(arrive+breakAt)/2,0);
  for(const p of mid.players.filter(p=>p.team===offense))expect(Math.hypot(p.x-plan.huddle!.x,p.y-plan.huddle!.y)).toBeLessThanOrEqual(HUDDLE_RADIUS+.8); // Step 130: he gives way to a defender walking by
  // Huddle sits behind the offense's front line, on the side away from the defense.
  const off=to.players.filter(p=>p.team===offense),def=to.players.filter(p=>p.team!==offense);
  const dir=Math.sign(def.reduce((s,p)=>s+p.x,0)/def.length-off.reduce((s,p)=>s+p.x,0)/off.length);
  const front=dir>0?Math.max(...off.map(p=>p.x)):Math.min(...off.map(p=>p.x));
  expect((front-plan.huddle!.x)*dir).toBeCloseTo(HUDDLE_DEPTH,5);
  for(const d of def)expect((d.x-plan.huddle!.x)*dir).toBeGreaterThan(7);
  // Both directions: mirror the next formation across the field and the huddle flips side.
  const mirror=(f:typeof to)=>({...f,ball:{...f.ball,x:100-f.ball.x},players:f.players.map(p=>({...p,x:100-p.x}))});
  const flipped=planReset(mirror(from),mirror(to),{huddle:true});
  expect(flipped.huddle!.x).toBeCloseTo(100-plan.huddle!.x,5);
  expect(planReset(from,to,{huddle:false}).plans.every(p=>p.legs.length===1)).toBe(true);
 });
 it('a tackled player stays down briefly, then gets up; poses from the play are cleared once moving',()=>{
  const {replay,after}=finished(2),from=structuredClone(replay.frames.at(-1)!),to=initialPresentationFrame(after.match);
  const downed=from.players[3];downed.contactPose='down';
  const plan=planReset(from,to,{huddle:false});
  expect(sampleReset(plan,GETUP_SECONDS*.5,0).players.find(p=>p.id===downed.id)!.contactPose).toBe('down');
  const later=sampleReset(plan,plan.duration*.8,0).players.find(p=>p.id===downed.id)!;
  expect(later.contactPose).toBeUndefined();expect(later.ballPose).toBeUndefined();
 });
 it('holds the field when the next spot is not final or the game is over',()=>{
  const {after}=finished(1);
  expect(resetTarget(after,true,true)).toBeNull();
  expect(resetTarget(after,false,false)).toBeNull();
  expect(resetTarget({...after,match:{...after.match,phase:'finished'}},true,false)).toBeNull();
  expect(resetTarget(undefined,true,false)).toBeNull();
  expect(resetTarget({...after,outcome:'touchdown',match:{...after.match,phase:'try'}},true,false)?.huddle).toBe(true); // owner check 2026-12-21: both teams huddle for the try
  // Owner report 2026-12-21: after a change of possession both teams huddle too; a kickoff lines up directly.
  for(const outcome of ['turnover','turnover-on-downs','punt','missed-field-goal','kickoff','touchback'] as const){
   const flipped={...after.match,ball:50,lineToGain:after.match.possession==='home'?40:60,possession:after.match.possession==='home'?'away' as const:'home' as const,phase:'scrimmage' as const}; // midfield: huddles are not squeezed by a goal line
   const t=resetTarget({...after,outcome,match:flipped},true,false)!;
   expect(t.huddle).toBe(true);
   const off=t.frame.players.filter(p=>p.team===flipped.possession),def=t.frame.players.filter(p=>p.team!==flipped.possession);
   const dir=flipped.possession==='home'?1:-1,mean=(ps:typeof off)=>ps.reduce((a,p)=>a+p.x,0)/ps.length;
   expect((mean(def)-mean(off))*dir).toBeGreaterThan(10); // the new offense huddles on its own side of the ball
  }
  expect(resetTarget({...after,outcome:'field-goal',match:{...after.match,phase:'kickoff'}},true,false)?.huddle).toBe(false);
 });
 it('pre-snap shift carries players from the shared formation into special alignments; ordinary calls need none',()=>{
  const m={...start(),down:4 as const},base=initialPresentationFrame(m);
  // Step 59b: ordinary calls snap from where the reset left everyone — no shift, whatever the seed.
  for(const seed of [1,7,99])for(const call of ['inside-run','short-pass','counter-run'] as const){const r=simulatePlay(m,call,'zone',seed);expect(planShift(base,r.motion?.[0]??r.frames[0])).toBeNull();}
  for(const call of ['punt','wildcat','fake-field-goal','reverse'] as const){
   const first=simulatePlay(m,call,'zone',7).frames[0],plan=planShift(base,first)!;
   expect(plan.duration).toBeLessThanOrEqual(BREAK_MAX_SECONDS); // a whole unit trotting on (punt team) takes break time
   expect(pos(sampleReset(plan,0,0))).toEqual(pos(base));
   expect(pos(sampleReset(plan,plan.duration,0))).toEqual(pos(first));
   expect(shiftTicks(plan,.1)).toBe(Math.ceil(plan.duration/.1));
  }
  expect(shiftTicks(null,.1)).toBe(0);
 });
 it('huddles: offense behind the line, defense beyond it, each in a tight ring, ball spotted on the line',()=>{
  for(const m of [start(),{...start(),possession:'away' as const}]){
   const to=initialPresentationFrame(m),h=huddleFrame(to),off=h.players.filter(p=>p.team===m.possession),def=h.players.filter(p=>p.team!==m.possession);
   const front=to.players.filter(p=>p.team===m.possession),dir=Math.sign(def.reduce((s,p)=>s+p.x,0)-off.reduce((s,p)=>s+p.x,0));
   const los=dir>0?Math.max(...front.map(p=>p.x)):Math.min(...front.map(p=>p.x));
   for(const p of off)expect((p.x-los)*dir).toBeLessThan(-5);
   for(const p of def)expect((p.x-los)*dir).toBeGreaterThan(4);
   const spread=(ps:typeof off)=>Math.max(...ps.map(p=>Math.hypot(p.x-ps[0].x,p.y-ps[0].y)));
   expect(spread(off)).toBeLessThan(8.3);expect(spread(def)).toBeLessThan(8.3); // 4.1-yd rings (shoulder room)
   expect(h.ball.holder).toBeNull();expect(h.ball.x).toBeCloseTo(los);
  }
 });
 it('after an interception every player walks to his own team\'s spot and keeps his uniform (owner report 2026-12-21)',()=>{
  const m=start();let found=0;
  for(let seed=1;seed<=600&&found<3;seed++){
   const r=simulatePlay(m,'short-pass','zone',seed,{alignmentSeed:seed}),st=settle(m,r.result);
   if(st.outcome!=='turnover'||st.match.possession===m.possession||!r.events.some(e=>e.kind==='interception'))continue;found++;
   const last=r.frames.at(-1)!,target=resetTarget(st,true,false)!;
   const plan=planReset(last,target.frame,{huddle:false});
   const teamAt=(f:typeof last)=>new Map(f.players.map(p=>[p.id,p.team]));
   const start=teamAt(sampleReset(plan,0,0));
   for(let t=0;t<=plan.duration+.05;t+=.05){const f=sampleReset(plan,t,0);for(const p of f.players)expect(p.team).toBe(start.get(p.id));}
   // Nobody changes team between the last drawn frame of the play and the walk: same people, same uniforms.
   const before=last.players.map(p=>p.team).sort().join(),after=sampleReset(plan,0,0).players.map(p=>p.team).sort().join();expect(after).toBe(before);
   for(const p of last.players){const q=sampleReset(plan,0,0).players.find(x=>Math.hypot(x.x-p.x,x.y-p.y)<1e-9);expect(q?.team).toBe(p.team);}
   // Each walk ends on a target of the same team.
   const end=sampleReset(plan,plan.duration,0);for(const p of end.players)expect(p.team).toBe(start.get(p.id));
  }
  expect(found).toBeGreaterThan(0);
  const same=initialPresentationFrame(m);expect(matchToTargets(same,same)).toBe(same);
 },30000); // searches up to 600 plays for interceptions — slow CI runners exceed the 5 s default
});

describe('huddle facing (owner playtest 2026-12-23)',()=>{
 it('everyone in a huddle faces the man who calls the play, he faces them (Step 132), and a transition keeps the target facing',async()=>{
  const {simulatePlay}=await import('../shared/specialTeams');const {openingDown}=await import('../shared/realism');
  const {blendFrames}=await import('./continuity');
  const m=openingDown();const r:any=simulatePlay(m,'inside-run' as never,'zone' as never,3);
  const h=huddleFrame(r.frames.at(-1),m.possession);
  for(const team of new Set(h.players.map(p=>p.team))){
   const ps=h.players.filter(p=>p.team===team),middle=(qs:typeof ps)=>({x:qs.reduce((s,p)=>s+p.x,0)/qs.length,y:qs.reduce((s,p)=>s+p.y,0)/qs.length}),c=middle(ps);
   const caller=[...ps].sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y))[0];expect(caller.role).toBe(team===m.possession?'QB':'LB');
   for(const p of ps){
    const to=p===caller?middle(ps.filter(q=>q!==p)):caller,toMiddle=Math.atan2(to.y-p.y,to.x-p.x)*180/Math.PI,d=((p.face!-toMiddle)%360+540)%360-180;
    expect(Math.abs(d)).toBeLessThan(1);
   }
  }
  expect(new Set(h.players.map(p=>Math.round(p.face!))).size).toBeGreaterThan(10);
  const arrived=blendFrames(r.frames.at(-1),h,1);expect(arrived.players.map(p=>p.face)).toEqual(h.players.map(p=>p.face));
  const lined=blendFrames(h,r.frames[0],1);expect(lined.players.every(p=>p.face===undefined)).toBe(true);
 });
});

describe('huddle spacing (owner playtest 2026-12-23)',()=>{
 it('neighbors in a huddle stand far enough apart that their shoulders do not overlap',async()=>{
  const {simulatePlay}=await import('../shared/specialTeams');const {openingDown}=await import('../shared/realism');
  const m=openingDown();const h=huddleFrame((simulatePlay(m,'inside-run' as never,'zone' as never,3) as any).frames.at(-1),m.possession);
  const SHOULDERS=2.1; // drawn width across the shoulders since Step 128 (it was 1.54)
  for(const team of new Set(h.players.map(p=>p.team))){
   const ps=h.players.filter(p=>p.team===team);
   for(const a of ps)for(const b of ps)if(a!==b)expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeGreaterThan(SHOULDERS);
  }
 });
});
describe('Step 101: package substitutions between plays',()=>{
 it('swaps the player in a slot halfway through the reset, not at the snap',()=>{
  const first=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match; // 1st & 10: base
  const third={...first,down:3 as const,lineToGain:first.ball+6}; // 3rd & 6: nickel (a corner in the D5 slot)
  const from=initialPresentationFrame(first),to=initialPresentationFrame(third);
  expect(from.players.find(p=>p.id==='D5')!.role).toBe('LB');expect(to.players.find(p=>p.id==='D5')!.role).toBe('CB');
  const plan=planReset(from,to,{huddle:false});
  const at=(f:number)=>sampleReset(plan,plan.duration*f,0).players.find(p=>p.id==='D5')!.role;
  expect([at(0),at(.25),at(.49),at(.5),at(.75),at(1)]).toEqual(['LB','LB','LB','CB','CB','CB']);
  // Everybody else keeps their role all the way.
  for(const f of [.25,.75])for(const p of sampleReset(plan,plan.duration*f,0).players)if(p.id!=='D5')expect(p.role).toBe(from.players.find(q=>q.id===p.id)!.role);
 });
});
