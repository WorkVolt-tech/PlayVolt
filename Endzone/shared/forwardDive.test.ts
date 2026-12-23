import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match,type Team} from './football';
import {formation,simulateScrimmage,shouldForwardDive,startForwardDive,stepForwardDive,landForwardDive,cancelForwardDive,chooseCarrierMove,attemptTackle,moveFumbleRisk,FORWARD_DIVE_TICKS,TICK_SECONDS,type Offense} from './simulation';
const match=(team:Team,goal=false):Match=>({...settle(createMatch(),{kind:'kickoff',spot:48,elapsed:0}).match,possession:team,down:3,ball:goal?(team==='home'?96:4):team==='home'?48:52,lineToGain:goal?(team==='home'?100:0):50});
describe('voluntary ball-carrier dive',()=>{
 it('requires a reachable marker, genuine closing pressure, safe footing and downhill speed',()=>{
  const [p]=formation(match('home')),q=formation(match('home'))[11];
  Object.assign(p,{x:48.5,y:25,vx:6,vy:0});Object.assign(q,{x:51,y:25,vx:-4,vy:0});
  expect(shouldForwardDive(p,[q],1,50)).toBe(true);
  expect(shouldForwardDive(p,[],1,50)).toBe(false);
  expect(shouldForwardDive(p,[q],1,52)).toBe(false);
  expect(shouldForwardDive(p,[q],1,48)).toBe(false);
  expect(shouldForwardDive({...p,vx:0},[q],1,50)).toBe(false);
  expect(shouldForwardDive({...p,airUntil:18},[q],1,50)).toBe(false);
  expect(shouldForwardDive({...p,y:1},[q],1,50)).toBe(false);
  expect(shouldForwardDive({...p,x:51.5,vx:-6},[{...q,x:49,vx:4}],-1,50)).toBe(true);
 });
 it('commits momentum without teleportation, remains tackleable and cancels on lost possession',()=>{
  const [p]=formation(match('home')),q=formation(match('home'))[11];
  Object.assign(p,{x:48.5,y:25,vx:6,vy:0});Object.assign(q,{x:50,y:25,vx:-4,vy:0});
  startForwardDive(p,10);expect(p.x).toBe(48.5);expect(p.moveUntil).toBe(10+FORWARD_DIVE_TICKS);
  stepForwardDive(p);expect(p.x).toBeCloseTo(48.5+6*TICK_SECONDS);
  expect(chooseCarrierMove(p,q,11,1,new Map(),()=>0)).toBeNull();
  expect(moveFumbleRisk(p,null)).toBeGreaterThan(0);
  expect(attemptTackle(p,q,0)).toBe(true);expect(p.contactPose).toBe('down');
  cancelForwardDive(p);expect(p.movePose).toBeUndefined();
  startForwardDive(p,20);landForwardDive(p,25);expect(p.contactPose).toBe('down');expect(p.vx).toBe(0);
 });
 it('lets a strip during a dive become a real loose ball and opposing recovery',()=>{
  const m=match('home'),r=simulateScrimmage(m,{offense:'read-option',defense:'zone',seed:16,ratings:{O1:{ballSecurity:1},O2:{ballSecurity:1}}}); // seed re-found in Step 62
  const dive=r.events.find(e=>e.kind==='forward-dive')!;
  const fumble=r.events.find(e=>e.kind==='fumble'&&e.tick>dive.tick)!;
  expect(dive).toBeDefined();expect(fumble.player).toBe(dive.player);
  const frame=r.frames.find(f=>f.tick===fumble.tick)!;
  expect(frame.ball.holder).toBeNull();expect(frame.ball.loose).toBe(true);
  expect(frame.players.find(p=>p.id===dive.player)?.movePose).toBeUndefined();
  expect(r.events.some(e=>e.kind==='recovery'&&e.tick>fumble.tick)).toBe(true);
  // A real opposing recovery is preserved in the original result even
  // when the facemask penalty changes the enforced outcome.
  expect(r.result).toMatchObject({kind:'penalty',original:{kind:'turnover'}});
 });
 it.each([
  // Seeds re-found in Step 62: runners now squeeze past blocked defenders, so inside runs against zone reach the marker
  // on their feet more often — the dive scenarios come from man and blitz looks instead (same checks, same outcomes).
  ['home',false,258,'read-option','zone','first-down','whistle'],
  ['home',false,64,'inside-run','man','next-down','whistle'],
  ['home',true,5,'inside-run','man','next-down','tackle'],
  ['home',true,1,'inside-run','man','touchdown','touchdown'],
  ['away',true,1,'inside-run','blitz','touchdown','touchdown'],
  ['away',false,162,'read-option','zone','next-down','tackle']
 ] as const)('settles a %s dive from real replay positions (%s, seed %s)',(team,goal,seed,offense,defense,outcome,endReason)=>{
  const m=match(team,goal),o={offense:offense as Offense,defense,seed},r=simulateScrimmage(m,o);
  const event=r.events.find(e=>e.kind==='forward-dive');expect(event).toBeDefined();
  const last=r.frames.at(-1)!;expect(r.endReason).toBe(endReason);expect(settle(m,r.result).outcome).toBe(outcome);
  expect(r.result).toMatchObject({kind:'dead-ball',spot:Math.max(0,Math.min(100,last.ball.x))});
  expect(last.ball.holder).toBe(event!.player);
  expect(last.players.find(p=>p.id===last.ball.holder)?.contactPose).toBe('down');
  expect(last.tick-event!.tick).toBeGreaterThan(0);
  expect(last.tick-event!.tick).toBeLessThanOrEqual(FORWARD_DIVE_TICKS);
  for(const frame of r.frames.filter(f=>f.tick>=event!.tick)){
   const p=frame.players.find(p=>p.id===event!.player)!;expect(p.movePose).toBe('forward-dive');
   expect(frame.ball.x).toBe(p.x);expect(frame.ball.y).toBe(p.y);
  }
  expect(simulateScrimmage(m,o)).toEqual(r);
 });
});
