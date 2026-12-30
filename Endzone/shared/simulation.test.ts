import {sample} from './realism';
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {simulatePlay} from './specialTeams';
import type {Athlete} from './simulation';
import {JET_DEPTH,zoneScheme,COMBO_TICKS,tackleReach,LUNGE_REACH,SQUEEZE_KEEP,CONTEST_RADIUS,MISSED_READ_WINDOW,planMotion,MOTION_YPS,MOTION_ROTATE,SPIN_RATE,MOTION_READ_TICKS,TICK_SECONDS as TICK_S,hardCountUsed,HARD_COUNT_DEFENSE,HARD_COUNT_OFFENSE,snapFormation,alignmentSeed,varyAlignment,containPoint,deepest,shedHash as hash59,fallForward,fumbleChance,stripChance,interceptTime,leadPoint,arrivalScale,throwWindow,breakReaction,hotReadSpotted,manCoveragePoint,zoneCoveragePoint,catchGather,qbReadPlan,pursuitPoint,runLaneScore,contestBlock,separatePlayers,shedHash,selfishThrowChance,simulateScrimmage,formation,FIELD_WIDTH,passHeight,catchOpportunity,contestCatch,deflectionChance,redirectPass,tippedHeight,chooseCarrierMove,applyCarrierMove,advanceAirborne,attemptTackle,moveFumbleRisk,type MoveMemory,type Options} from './simulation';
const start=(spot=25):Match=>settle(createMatch(),{kind:'kickoff',spot,elapsed:0}).match;
const opts:Options={offense:'inside-run',defense:'zone',seed:123};
describe('22-athlete fixed-tick simulation',()=>{
 it('creates legal team counts and mirrors direction',()=>{
  const home=start(),away={...home,possession:'away' as const,ball:100-home.ball,lineToGain:100-home.lineToGain}; // mirrored down and distance (Step 101: the defense's package depends on it)
  const a=formation(home),b=formation(away);expect(a).toHaveLength(22);
  expect(new Set(a.map(p=>p.id)).size).toBe(22);
  expect(a.filter(p=>p.team==='home')).toHaveLength(11);
  for(let i=0;i<a.length;i++){expect(a[i].x+b[i].x).toBeCloseTo(100);expect(a[i].y).toBe(b[i].y);}
 });
 it('produces identical replay for same seed and inputs without mutating match',()=>{
  const m=start(),before=structuredClone(m);
  const a=simulateScrimmage(m,opts),b=simulateScrimmage(m,opts);
  expect(a).toEqual(b);expect(m).toEqual(before);expect(a.frames.length).toBeGreaterThan(1);
  expect(a.events[0].kind).toBe('snap');
 });
 it('has legal positions and terminal spot consistent with replay across seeds and plays',()=>{
  for(const offense of ['inside-run','short-pass'] as const)for(const defense of ['zone','man'] as const)for(let seed=0;seed<8;seed++){
   const m=start(seed%2?95:25),r=simulateScrimmage(m,{offense,defense,seed});
   expect(r.frames.length).toBeLessThanOrEqual(151);
   for(const f of r.frames){
    expect(f.players).toHaveLength(22);
    for(const p of f.players){expect(Number.isFinite(p.x+p.y+p.vx+p.vy)).toBe(true);expect(p.x).toBeGreaterThanOrEqual(-10);expect(p.x).toBeLessThanOrEqual(110);expect(p.y).toBeGreaterThanOrEqual(-.25);expect(p.y).toBeLessThanOrEqual(FIELD_WIDTH+.25);}
    if(f.ball.holder){const p=f.players.find(p=>p.id===f.ball.holder)!;expect(f.ball.x).toBe(p.x);expect(f.ball.y).toBe(p.y);}
   }
   const end=r.frames.at(-1)!;if('spot' in r.result)expect(r.result.spot).toBe(Math.max(0,Math.min(100,end.ball.x)));
   expect(()=>settle(m,r.result)).not.toThrow();
  }
 });
 it('uses actual ratings in motion',()=>{
   const m=start();
   const fast=simulateScrimmage(m,{...opts,ratings:{O8:{speed:100,acceleration:100}}});
   const slow=simulateScrimmage(m,{...opts,ratings:{O8:{speed:1,acceleration:1}}});
   expect(fast.frames[1].players[7]).not.toEqual(slow.frames[1].players[7]);
 });
 it('rejects non-scrimmage, invalid seed and ratings',()=>{
   expect(()=>simulateScrimmage(createMatch(),opts)).toThrow('INVALID_PHASE');
   expect(()=>simulateScrimmage(start(),{...opts,seed:-1})).toThrow('INVALID_OPTIONS');
   expect(()=>simulateScrimmage(start(),{...opts,ratings:{O1:{speed:101}}})).toThrow('INVALID_RATING');
 });
});

describe('contextual carrier moves',()=>{
 it('selects a power move against a real defender without teleportation',()=>{
  const [p]=formation(start()),q=formation(start())[11];
  Object.assign(p,{x:30,y:20,vx:5,vy:0,rating:{speed:75,acceleration:65,strength:95,skill:65,power:95,elusiveness:55}});
  Object.assign(q,{x:31,y:20,vx:-3,vy:0});
  const memory:MoveMemory=new Map();
  const move=chooseCarrierMove(p,q,10,1,memory,()=>0)!;
  expect(move.kind).toBe('truck');
  expect(chooseCarrierMove(p,q,11,1,memory,()=>0)).toBeNull();
  expect(attemptTackle(p,q,0,false,move.modifier)).toBe(true);
  applyCarrierMove(p,q,move,true,10,1);
  expect(p.contactPose).toBe('down');expect(p.x).toBe(30);expect(p.y).toBe(20);
 });
 it('uses agility and changes lateral velocity on a successful evasion, but respects fatigue and range',()=>{
  const [p]=formation(start()),q=formation(start())[11];
  Object.assign(p,{x:30,y:20,vx:5,vy:0,rating:{speed:90,acceleration:90,strength:50,skill:90,elusiveness:90,agility:90,ballSecurity:80}});
  Object.assign(q,{x:31,y:20,vx:-3,vy:0});
  const move=chooseCarrierMove(p,q,10,1,new Map(),()=>0)!;
  expect(move.kind).toBe('double-juke');
  expect(attemptTackle(p,q,.99,false,move.modifier)).toBe(false);
  applyCarrierMove(p,q,move,false,10,1);
  expect(p.vy).not.toBe(0);expect(p.x).toBe(30);
  expect(moveFumbleRisk(p,move)).toBeGreaterThanOrEqual(0);
  expect(chooseCarrierMove({...p,rating:{...p.rating,fatigue:95}},q,20,1,new Map(),()=>0)).toBeNull();
  expect(chooseCarrierMove(p,{...q,x:40},20,1,new Map(),()=>0)).toBeNull();
 });
});

describe('airborne carrier moves',()=>{
 it('selects rare flips against a diving defender, follows an elevation arc and lands',()=>{
  const [p]=formation(start()),q=formation(start())[11];
  Object.assign(p,{x:30,y:20,vx:5,vy:0,rating:{speed:90,acceleration:90,strength:50,skill:90,agility:95,jumping:95,elusiveness:90}});
  Object.assign(q,{x:31.5,y:20,vx:-5,vy:0});
  const move=chooseCarrierMove(p,q,10,1,new Map(),()=>0,true)!;
  expect(move.kind).toBe('flip');
  expect(attemptTackle(p,q,.99,true,move.modifier)).toBe(false);
  applyCarrierMove(p,q,move,false,10,1);
  expect(p.elevation).toBeGreaterThan(0);
  advanceAirborne([p],14);expect(p.elevation).toBeGreaterThan(.9);
  expect(p.x).toBe(30);
  advanceAirborne([p],19);expect(p.elevation??0).toBe(0);expect(p.landingUntil).toBe(24);
  advanceAirborne([p],24);expect(p.landingUntil).toBeUndefined();
 });
 it('does not make an airborne carrier immune to a second tackle',()=>{
  const [p]=formation(start()),q=formation(start())[11];
  Object.assign(p,{x:30,y:20,vx:5,vy:0,elevation:.8,airStart:10,airUntil:16,airPeak:1});
  Object.assign(q,{x:31,y:20,vx:-5,vy:0});
  expect(attemptTackle(p,q,0,true)).toBe(true);
  expect(p.elevation).toBeUndefined();expect(p.contactPose).toBe('down');
 });
});

describe('aerial pass contests',()=>{
 it('requires vertical reach and distinguishes extended and diving attempts',()=>{
  const p=formation(start())[7];
  Object.assign(p,{x:30,y:20,vx:4,vy:0,rating:{speed:85,acceleration:85,strength:60,skill:90,catching:90}});
  expect(passHeight(.5)).toBeGreaterThan(passHeight(0));
  expect(passHeight(1)).toBeCloseTo(.18);
  expect(catchOpportunity(p,{x:30.5,y:20,height:2.1},false)).toBeNull();
  p.elevation=.7;
  expect(catchOpportunity(p,{x:30.5,y:20,height:2.1},false)?.style).toBe('jump');
  delete p.elevation;
  expect(catchOpportunity(p,{x:32,y:20,height:1.1},false)?.style).toBe('one-hand');
  expect(catchOpportunity(p,{x:32,y:20,height:.5},false)?.style).toBe('dive');
  expect(catchOpportunity(p,{x:33,y:20,height:.5},false)).toBeNull();
 });
 it('awards one catch at most and allows both players to miss',()=>{
  const players=formation(start()),p=players[7],q=players[18];
  Object.assign(p,{x:30,y:20,elevation:.45});
  Object.assign(q,{x:30.2,y:20,elevation:.65});
  q.rating.interception=100;
  const ball={x:30.2,y:20,height:1.9};
  const winner=contestCatch(p,[q],ball,()=>0);
  expect(winner?.player.id).toBe(q.id);
  expect(winner?.contested).toBe(true);
  expect(contestCatch(p,[q],ball,()=>.999)).toBeNull();
 });
});

describe('deflected forward passes',()=>{
 it('requires real horizontal and vertical reach and respects fatigue',()=>{
  const p=formation(start())[18];
  Object.assign(p,{x:30,y:20,elevation:.6});
  expect(deflectionChance(p,{x:30.3,y:20,height:2.3})).toBeGreaterThan(0);
  expect(deflectionChance(p,{x:33,y:20,height:1})).toBe(0);
  expect(deflectionChance(p,{x:30.3,y:20,height:3})).toBe(0);
  expect(deflectionChance(p,{x:30.3,y:20,height:0})).toBe(0);
 });
 it('redirects without teleporting and returns toward the turf',()=>{
  const b={x:30,y:20,height:1.5};
  const values=[.9,.5,.5];let i=0;
  const f=redirectPass(b,{x:20,y:20},12,()=>values[i++]);
  expect(f.from).toEqual({x:30,y:20});expect(f.to.y).not.toBe(20);
  expect(tippedHeight(f,0)).toBe(1.5);expect(tippedHeight(f,1)).toBeCloseTo(.12);
  expect(f.duration).toBeGreaterThanOrEqual(6);
 });
 it('allows a different offensive player or defender to secure a redirected pass',()=>{
  const players=formation(start()),p=players[7],q=players[8],d=players[18];
  Object.assign(p,{x:20,y:20});Object.assign(q,{x:30,y:20});Object.assign(d,{x:40,y:20});
  const b={x:30,y:20,height:1};
  expect(contestCatch([p,q],[d],b,()=>0)?.player.id).toBe(q.id);
  Object.assign(d,{x:30,y:20});d.rating.interception=100;
  expect(contestCatch([p,q],[d],b,()=>0)?.player.id).toBe(d.id);
  expect(contestCatch([p,q],[d],b,()=>.999)).toBeNull();
 });
});

describe('play-action pass',()=>{
 it('retains quarterback possession during a fake and permits a legal later pass in either direction',()=>{
  for(const team of ['home','away'] as const){
   const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55};
   let fakes=0,passes=0;
   for(let seed=0;seed<48;seed++){
    const options:Options={offense:'play-action',defense:seed%2?'zone':'man',seed};
    const r=simulateScrimmage(m,options);
    expect(r).toEqual(simulateScrimmage(m,options));
    expect(()=>settle(m,r.result)).not.toThrow();
    expect(r.events.filter(e=>e.kind==='throw').length).toBeLessThanOrEqual(1);
    expect(r.events.some(e=>e.kind==='handoff')).toBe(false);
    const fake=r.events.find(e=>e.kind==='fake-handoff'),pass=r.events.find(e=>e.kind==='throw');
    if(fake){fakes++;expect(r.frames.find(f=>f.tick===fake.tick)?.ball.holder).toBe('O1');}
    if(pass){passes++;expect(pass.tick).toBeGreaterThanOrEqual(17-(r.motion?MOTION_READ_TICKS:0)); // Step 59f: a motion read releases sooner
    if(fake)expect(pass.tick).toBeGreaterThan(fake.tick);expect((pass.spot-m.ball)*(team==='home'?1:-1)).toBeLessThan(0);}
   }
   expect(fakes).toBeGreaterThan(0);expect(passes).toBeGreaterThan(0);
  }
 });
});

describe('option plays',()=>{
 it('uses a single legal decision and never throws after a handoff or keeper',()=>{
  for(const offense of ['rpo','read-option'] as const){
   let decisions=0;
   for(const team of ['home','away'] as const)for(let seed=0;seed<16;seed++){
    const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55};
    const r=simulateScrimmage(m,{offense,defense:seed%2?'zone':'man',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    const picks=r.events.filter(e=>['handoff','option-keep','option-pass'].includes(e.kind));
    expect(picks.length).toBeLessThanOrEqual(1);
    if(picks.length)decisions++;
    const handoff=picks[0]?.kind==='handoff',keep=picks[0]?.kind==='option-keep';
    if(handoff||keep||offense==='read-option')expect(r.events.some(e=>e.kind==='throw')).toBe(false);
    if(keep)expect(r.frames.find(f=>f.tick===picks[0].tick)?.ball.holder).toBe('O1');
   }
   expect(decisions).toBeGreaterThan(0);
  }
 });
});

describe('misdirection runs',()=>{
 it('preserves physical possession, exchange ordering and legal results in both directions',()=>{
  for(const offense of ['counter-run','reverse','end-around'] as const){
   let exchanges=0;
   for(const team of ['home','away'] as const)for(let seed=0;seed<32;seed++){
    const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55};
    const r=simulateScrimmage(m,{offense,defense:seed%2?'zone':'man',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    expect(r.events.some(e=>e.kind==='throw')).toBe(false);
    const kind=offense==='counter-run'?'counter-cut':offense==='reverse'?'reverse-handoff':'end-around-handoff';
    const exchange=r.events.find(e=>e.kind===kind);
    if(exchange){
     exchanges++;
     const f=r.frames.find(f=>f.tick===exchange.tick)!;
     expect(f.ball.holder).toBe(offense==='counter-run'?'O2':'O10');
     if(offense==='reverse'||offense==='end-around')expect((exchange.spot-m.ball)*(team==='home'?1:-1)).toBeLessThan(0);
     if(offense==='reverse')expect(r.events.some(e=>e.kind==='handoff'&&e.tick<exchange.tick)).toBe(true);
    }
    expect(r.events.filter(e=>e.kind===kind).length).toBeLessThanOrEqual(1);
    for(const f of r.frames)if(f.ball.holder){const p=f.players.find(p=>p.id===f.ball.holder)!;expect(f.ball.x).toBe(p.x);expect(f.ball.y).toBe(p.y);}
   }
   expect(exchanges,offense+' must sometimes execute').toBeGreaterThan(0);
  }
 });
});

describe('jet sweep and flea flicker',()=>{
 it('uses legal handoffs and backward tosses before any forward pass',()=>{
  for(const offense of ['jet-sweep','flea-flicker'] as const){
   let executed=0;
   for(const team of ['home','away'] as const)for(let seed=0;seed<32;seed++){
    const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55},d=team==='home'?1:-1;
    const r=simulateScrimmage(m,{offense,defense:seed%2?'zone':'man',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    if(offense==='jet-sweep'){
     expect(r.events.some(e=>e.kind==='throw')).toBe(false);
     const e=r.events.find(e=>e.kind==='jet-handoff');
     if(e){executed++;expect(r.frames.find(f=>f.tick===e.tick)?.ball.holder).toBe('O10');expect((e.spot-m.ball)*d).toBeLessThan(0);}
    }else{
     const toss=r.events.find(e=>e.kind==='flea-lateral'),returned=r.events.find(e=>e.kind==='flea-return'),pass=r.events.find(e=>e.kind==='throw');
     if(toss){executed++;expect(r.events.some(e=>e.kind==='handoff'&&e.tick<toss.tick)).toBe(true);expect((toss.spot-m.ball)*d).toBeLessThan(0);}
     if(returned){expect(toss).toBeDefined();expect(returned.tick).toBeGreaterThan(toss!.tick);expect((returned.spot-toss!.spot)*d).toBeLessThan(0);}
     if(pass){expect(returned).toBeDefined();expect(pass.tick).toBeGreaterThan(returned!.tick);expect((pass.spot-m.ball)*d).toBeLessThan(0);}
     expect(r.events.filter(e=>e.kind==='throw').length).toBeLessThanOrEqual(1);
    }
   }
   expect(executed,offense+' must sometimes execute').toBeGreaterThan(0);
  }
 });
});

describe('halfback and double pass',()=>{
 it('permits exactly one legal forward pass only after the required transfer',()=>{
  for(const offense of ['halfback-pass','double-pass'] as const){
   let passes=0;
   for(const team of ['home','away'] as const)for(let seed=0;seed<40;seed++){
    const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55},d=team==='home'?1:-1;
    const r=simulateScrimmage(m,{offense,defense:seed%2?'zone':'man',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    const throws=r.events.filter(e=>e.kind==='throw');
    expect(throws.length).toBeLessThanOrEqual(1);
    const lateral=r.events.find(e=>e.kind==='double-lateral'),received=r.events.find(e=>e.kind==='double-receive');
    if(received){expect(lateral).toBeDefined();expect(received.tick).toBeGreaterThan(lateral!.tick);expect((received.spot-lateral!.spot)*d).toBeLessThan(0);}
    if(throws.length){
      passes++;
      const pass=throws[0];expect((pass.spot-m.ball)*d).toBeLessThan(0);
      const transfer=r.events.find(e=>e.kind===(offense==='halfback-pass'?'handoff':'double-receive'));
      expect(transfer).toBeDefined();expect(pass.tick).toBeGreaterThan(transfer!.tick);
      expect(pass.player).toBe(offense==='halfback-pass'?'O2':'O10');
    }
   }
   expect(passes,offense+' must sometimes execute').toBeGreaterThan(0);
  }
 });
});

describe('hook and lateral',()=>{
 it('requires a completed forward pass before a single backward exchange',()=>{
  let pitches=0;
  for(const team of ['home','away'] as const)for(let seed=0;seed<64;seed++){
   const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55},d=team==='home'?1:-1;
   const r=simulateScrimmage(m,{offense:'hook-lateral',defense:seed%2?'zone':'man',seed,ratings:{O1:{skill:95},O8:{catching:95},O10:{catching:95}}});
   expect(()=>settle(m,r.result)).not.toThrow();
   expect(r.events.filter(e=>e.kind==='throw').length).toBeLessThanOrEqual(1);
   expect(r.events.filter(e=>e.kind==='hook-lateral').length).toBeLessThanOrEqual(1);
   const pitch=r.events.find(e=>e.kind==='hook-lateral'),receipt=r.events.find(e=>e.kind==='hook-receive');
   if(pitch){
    pitches++;
    expect(r.events.some(e=>e.kind==='catch'&&e.player==='O8'&&e.tick<pitch.tick)).toBe(true);
    expect(pitch.player).toBe('O8');
    const frame=r.frames.find(f=>f.tick===pitch.tick)!;
    const trail=frame.players.find(p=>p.id==='O10')!;
    expect((frame.ball.x-trail.x)*d).toBeGreaterThan(0);
   }
   if(receipt){expect(pitch).toBeDefined();expect(receipt.tick).toBeGreaterThan(pitch!.tick);expect(receipt.player).toBe('O10');expect((receipt.spot-pitch!.spot)*d).toBeLessThan(0);}
  }
  expect(pitches).toBeGreaterThan(0);
 });
});

describe('Wildcat and Statue of Liberty',()=>{
 it('directly snaps to the running back in a distinct formation',()=>{
  for(const team of ['home','away'] as const){
   const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55};
   let snaps=0;
   for(let seed=0;seed<24;seed++){
    const r=simulateScrimmage(m,{offense:'wildcat',defense:'zone',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    if(r.events.some(e=>e.kind==='direct-snap')){
     snaps++;expect(r.frames[0].ball.holder).toBe('O2');
     expect(r.events.find(e=>e.kind==='snap')?.player).toBe('O2');
     const qb=r.frames[0].players.find(p=>p.id==='O1')!,rb=r.frames[0].players.find(p=>p.id==='O2')!;
     expect(Math.abs(qb.y-rb.y)).toBeGreaterThan(10);
    }
    expect(r.events.some(e=>e.kind==='throw')).toBe(false);
   }
   expect(snaps).toBeGreaterThan(0);
  }
 });
 it('sells a fake pass without releasing it and transfers to a nearby receiver behind the line',()=>{
  let exchanges=0;
  for(const team of ['home','away'] as const)for(let seed=0;seed<48;seed++){
   const m={...start(team==='home'?35:65),possession:team,lineToGain:team==='home'?45:55},d=team==='home'?1:-1;
   const r=simulateScrimmage(m,{offense:'statue-of-liberty',defense:seed%2?'zone':'man',seed});
   expect(()=>settle(m,r.result)).not.toThrow();
   expect(r.events.some(e=>e.kind==='throw')).toBe(false);
   const fake=r.events.find(e=>e.kind==='fake-pass'),handoff=r.events.find(e=>e.kind==='statue-handoff');
   if(fake)expect(r.frames.find(f=>f.tick===fake.tick)?.ball.holder).toBe('O1');
   if(handoff){
    exchanges++;expect(fake).toBeDefined();expect(handoff.tick).toBeGreaterThan(fake!.tick);
    const f=r.frames.find(f=>f.tick===handoff.tick)!;
    expect(f.ball.holder).toBe('O10');expect((handoff.spot-m.ball)*d).toBeLessThan(0);
    const qb=f.players.find(p=>p.id==='O1')!,wr=f.players.find(p=>p.id==='O10')!;
    expect(Math.hypot(qb.x-wr.x,qb.y-wr.y)).toBeLessThanOrEqual(2.25);
    expect((qb.x-wr.x)*d).toBeGreaterThanOrEqual(.3);
   }
  }
  expect(exchanges).toBeGreaterThan(0);
 });
});

describe('fake scrimmage kicks',()=>{
 it('uses specialist formations and never awards a kick score or punts the ball',()=>{
  for(const offense of ['fake-punt','fake-field-goal'] as const){
   let fakes=0,decisions=0;
   for(const team of ['home','away'] as const)for(let seed=0;seed<48;seed++){
    const d=team==='home'?1:-1,m={...start(team==='home'?55:45),possession:team,down:4 as const,lineToGain:team==='home'?59:41};
    const r=simulateScrimmage(m,{offense,defense:seed%2?'zone':'man',seed});
    expect(()=>settle(m,r.result)).not.toThrow();
    expect(r.events.some(e=>['kick','kick-made','kick-missed'].includes(e.kind))).toBe(false);
    expect(r.events.filter(e=>e.kind==='throw').length).toBeLessThanOrEqual(1);
    const kicker=r.frames[0].players.find(p=>p.id==='O1')!;
    expect(kicker.role).toBe(offense==='fake-punt'?'P':'K');
    expect(r.frames[0].ball.holder).toBe(offense==='fake-punt'?'O1':'O2');
    const fake=r.events.find(e=>e.kind==='fake-kick');
    if(fake){fakes++;expect(r.frames.find(f=>f.tick===fake.tick)?.ball.holder).toBe(offense==='fake-punt'?'O1':'O2');}
    if(r.events.some(e=>e.kind==='fake-kick-run'||e.kind==='fake-kick-pass')){decisions++;expect(fake).toBeDefined();}
    for(const e of r.events.filter(e=>e.kind==='throw')){expect(fake).toBeDefined();expect(e.tick).toBeGreaterThan(fake!.tick);expect((e.spot-m.ball)*d).toBeLessThan(0);}
   }
   expect(fakes).toBeGreaterThan(0);expect(decisions).toBeGreaterThan(0);
  }
 });
});

describe('defensive playbook',()=>{
 it('uses different pre-snap alignments for pressure, containment and deep coverage',()=>{
  const m=start(50),f=(defense:Options['defense'])=>simulateScrimmage(m,{offense:'short-pass',defense,seed:7}).frames[0].players;
  const at=(defense:Options['defense'],id:string)=>f(defense).find(p=>p.id===id)!;
  expect(at('blitz','D5').x).toBeLessThan(at('zone','D5').x);
  expect(at('run-contain','D1').y).toBeLessThan(at('zone','D1').y);
  expect(at('deep-coverage','D10').x).toBeGreaterThan(at('zone','D10').x);
 });
 it('settles deterministic plays with each new defense against varied offenses',()=>{
  for(const defense of ['blitz','run-contain','deep-coverage'] as const)for(const offense of ['inside-run','short-pass','read-option','hook-lateral'] as const)for(let seed=0;seed<8;seed++){
   const m=start(50),o:Options={offense,defense,seed};
   const r=simulateScrimmage(m,o);expect(r).toEqual(simulateScrimmage(m,o));expect(()=>settle(m,r.result)).not.toThrow();
   expect(r.frames.every(f=>f.players.length===22)).toBe(true);
  }
 });
describe('selfish play (Step 53)',()=>{
 it('only a QB whose ambition clearly exceeds respect forces throws, bounded at 12%',()=>{
  expect(selfishThrowChance({speed:50,acceleration:50,strength:50,skill:50})).toBe(0);
  expect(selfishThrowChance({speed:50,acceleration:50,strength:50,skill:50,ambition:80,respect:70})).toBe(0);
  expect(selfishThrowChance({speed:50,acceleration:50,strength:50,skill:50,ambition:95,respect:60})).toBeCloseTo(.1);
  expect(selfishThrowChance({speed:50,acceleration:50,strength:50,skill:50,ambition:100,respect:0})).toBe(.12);
 });
 it('zero-chance replays are byte-identical to the engine before selfish play existed',()=>{
  const fingerprint=(s:string)=>{let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
   h1=Math.imul(h1^h1>>>16,2246822507)^Math.imul(h2^h2>>>13,3266489909);h2=Math.imul(h2^h2>>>16,2246822507)^Math.imul(h1^h1>>>13,3266489909);return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0');};
  // Pinned replays: a random draw at zero chance would change them. Re-pinned for the Step 55 engine
  // (pursuit angles, ball-carrier vision, wall-off/drive blocks, shedding to the ball), and again for Step 56
  // (ball-tracking receivers, man/zone coverage, catch gather, QB reads), and for Step 57 (interception pursuit,
  // throwing lanes, timed arrival, reaction delay, hot reads, route mix), and for Step 58 (fumble rates, forward
  // progress, end-around path), and for Step 59 (alignment variety, hash finalizer, contain, stalk blocks, deep
  // safety; Step 59b: the alignment seed comes from the game state; Step 59e: pre-snap motion; Step 59f: motion fits the call; Step 61: passes reach their receiver; Step 79: ball placement and open-receiver hands; Step 62: lunge tackles, squeezing past blocks; Step 127: the tackler reaches the carrier before he goes down; Step 137: the QB scrambles, a missed dive is no contact; Step 139: a missed diver stays down; Step 140: chase angles), which deliberately change play.
  const m=start(),gold=['b66bc26d906a283e','ee3c3b51447d6406','8f2cced92c2926b4','59f5c5edba7df3e9','cff999859245c4fc','2ccbee3509a2e18a'];
  [3,17,42,99,256,1024].forEach((seed,i)=>{
   for(const ratings of [undefined,{O1:{ambition:70,respect:70}}])
    expect(fingerprint(JSON.stringify(simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed,...(ratings?{ratings}:{})})))).toBe(gold[i]);
  });
 });
 it('forces throws deep with seeded randomness and leaves zero-chance replays untouched',()=>{
  const m=start(),plain=(seed:number)=>simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed});
  let forced=0,deeper=0;
  for(let seed=1;seed<=120;seed++){
   const neutral=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed,ratings:{O1:{ambition:70,respect:70}}});
   expect(neutral).toEqual(plain(seed));
   const r=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed,ratings:{O1:{ambition:100,respect:40}}});
   const ev=r.events.find(e=>e.kind==='forced-throw');
   if(ev){forced++;expect(ev.player).toBe('O1');expect(r.events.findIndex(e=>e.kind==='forced-throw')).toBeLessThan(r.events.findIndex(e=>e.kind==='throw'));if(r.events.some(e=>e.kind==='throw'))deeper++;}
   expect(simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed,ratings:{O1:{ambition:100,respect:40}}})).toEqual(r);
  }
  expect(forced).toBeGreaterThan(3);expect(forced).toBeLessThan(40);expect(deeper).toBe(forced);
 },30_000);
});
describe('on-field intelligence (Step 55)',()=>{
 const ath=(id:string,team:'home'|'away',x:number,y:number,o:Record<string,unknown>={})=>({id,team,role:'X',x,y,vx:0,vy:0,rating:{speed:70,acceleration:70,strength:70,skill:70},...o}) as never as Athlete;
 it('pursuers lead a moving carrier, read better with skill, and go straight at him when close',()=>{
  const carrier=ath('c','home',50,20,{vx:0,vy:7});
  const sharp=pursuitPoint(ath('d','away',60,20,{rating:{speed:70,acceleration:70,strength:70,skill:90}}),carrier);
  const slow=pursuitPoint(ath('d','away',60,20,{rating:{speed:70,acceleration:70,strength:70,skill:40}}),carrier);
  expect(sharp.y).toBeGreaterThan(slow.y);expect(slow.y).toBeGreaterThan(20);expect(sharp.y-20).toBeLessThanOrEqual(7*2.5+1e-9); // Step 57: look-ahead up to 2.5 s (true interception)
  expect(pursuitPoint(ath('d','away',51.5,20),carrier)).toBe(carrier);
 });
 it('ball carrier prefers a lane without bodies in the way',()=>{
  const from={x:20,y:26},open={x:27,y:20},crowded={x:27,y:26};
  const wall=[ath('o5','home',23,26),ath('d3','away',24,26)];
  expect(runLaneScore(open,[],wall,from)).toBeGreaterThan(runLaneScore(crowded,[],wall,from));
 });
 it('blocks drive the defender away from the carrier; sheds to the ball happen at a bounded rate and are not instantly re-grabbed',()=>{
  const carrier={x:20,y:26},b=ath('b','home',24,26),d=ath('d','away',25,26),engaged=new Set<string>(),mem=new Map();
  contestBlock(b,d,1,mem,engaged,()=>{},'run',carrier);
  expect(d.x).toBeGreaterThan(25);expect(engaged.has('d')).toBe(true);
  let sheds=0,total=0;
  for(let i=0;i<400;i++){const bb=ath('b'+i,'home',22,26),dd=ath('d'+i,'away',22.5,26),m2=new Map(),e2=new Set<string>();
   contestBlock(bb,dd,i,m2,e2,()=>{},'run',{x:21,y:26});total++;if(!e2.has(dd.id)){sheds++;
    const e3=new Set<string>();contestBlock(bb,dd,i+1,m2,e3,()=>{},'run',{x:21,y:26});expect(e3.has(dd.id)).toBe(false);}}
  expect(sheds/total).toBeGreaterThan(.1);expect(sheds/total).toBeLessThan(.3);
  expect(shedHash('a','b',3)).toBe(shedHash('a','b',3));
 });
 it('carrier slides past his own teammate; opponents still collide both ways',()=>{
  const c=ath('c','home',20,26),t=ath('t','home',20.5,26),o=ath('o','away',20.5,26);
  separatePlayers([c,t],'c');expect(c.x).toBe(20);expect(t.x).toBeGreaterThan(20.5);
  const c2=ath('c','home',20,26);separatePlayers([c2,o],'c');expect(c2.x).toBeLessThan(20);
 });
});
});
describe('passing game (Step 56)',()=>{
 const ath=(id:string,x:number,y:number,vx=0,vy=0,skill=70):Athlete=>({id,team:'home',role:'WR',x,y,vx,vy,rating:{speed:70,acceleration:70,strength:60,skill}} as Athlete);
 it('man coverage mirrors where the receiver is heading, a yard on top, better with skill',()=>{
  const r=ath('O8',40,20,0,6);const good=manCoveragePoint(ath('D5',45,20,0,0,90),r,1),poor=manCoveragePoint(ath('D6',45,20,0,0,30),r,1);
  expect(good.x).toBeCloseTo(41);expect(good.y).toBeGreaterThan(poor.y);expect(poor.y).toBeGreaterThan(20);
  expect(manCoveragePoint(ath('D5',35,20,0,0,90),r,-1).x).toBeCloseTo(39);
 });
 it('zone coverage holds the spot until a receiver enters it, then breaks on him',()=>{
  const spot={x:45,y:20};
  expect(zoneCoveragePoint(spot,[ath('O8',30,20)],1)).toEqual(spot);
  const t=zoneCoveragePoint(spot,[ath('O8',30,20),ath('O9',43,24)],1);
  expect(t.x).toBeCloseTo(44.2);expect(t.y).toBeCloseTo(22.8);
 });
 it('securing a catch costs momentum, more when contested, bounded 0.3–0.6',()=>{
  const sure={...ath('O8',0,0),rating:{speed:70,acceleration:70,strength:60,skill:70,catching:100}} as Athlete;
  expect(catchGather(sure,false)).toBe(.6);expect(catchGather(sure,true)).toBeCloseTo(.42);
  expect(catchGather({...sure,rating:{...sure.rating,catching:10}} as Athlete,false)).toBe(.3);
 });
 it('the QB throws hot under pressure, waits for separation, then takes the best option',()=>{
  expect(qbReadPlan(7,15,1,70)).toBeNull();
  expect(qbReadPlan(9,15,3,70)).toBe(0);
  expect(qbReadPlan(12,15,10,70)).toBeNull();
  expect(qbReadPlan(15,15,10,70)).toBe(2.5);
  expect(qbReadPlan(19,15,10,70)).toBe(1.5);
  expect(qbReadPlan(24,15,10,50)).toBeCloseTo(.5);
  expect(qbReadPlan(25,15,10,50)).toBe(0);
  expect(qbReadPlan(25,15,10,95)).toBe(.5);
 });
 it('short passes against man coverage are no longer mostly long gains',()=>{
  // Step 59: measured as the realism harness does (explosive = 15+ yd per attempt over 120 seeds). Step 55 engine: 65%;
  // now ~23%. Re-stated from a 30-seed touchdown share once alignment variety made small samples noisy.
  const r=sample('short-pass','man',120);
  expect(r.big).toBeLessThan(.3);expect(r.avg).toBeLessThan(20);
 },60000);
});
describe('passing game and pursuit, second pass (Step 57)',()=>{
 const ath=(id:string,x:number,y:number,vx=0,vy=0,skill=70):Athlete=>({id,team:'home',role:'WR',x,y,vx,vy,rating:{speed:70,acceleration:70,strength:60,skill}} as Athlete);
 it('interception time solves where a chaser meets a moving target, capped when he never can',()=>{
  expect(interceptTime({x:0,y:0},{x:10,y:0,vx:0,vy:0},5,3)).toBeCloseTo(2);
  expect(interceptTime({x:0,y:0},{x:10,y:0,vx:-5,vy:0},5,3)).toBeCloseTo(1);
  expect(interceptTime({x:0,y:0},{x:10,y:0,vx:8,vy:0},7,2.5)).toBe(2.5);
  const t=interceptTime({x:0,y:0},{x:0,y:10,vx:6,vy:0},8,3);expect(Math.hypot(6*t,10)).toBeCloseTo(8*t);
 });
 it('the throw leads the receiver by his velocity, capped on short passes',()=>{
  expect(leadPoint({x:30,y:20,vx:8,vy:0},1,Infinity)).toEqual({x:38,y:20});
  const c=leadPoint({x:30,y:20,vx:6,vy:8},1,3);expect(c.x).toBeCloseTo(31.8);expect(c.y).toBeCloseTo(22.4);
 });
 it('the receiver paces himself to arrive with the ball, never below a quarter of top speed',()=>{
  const r=ath('O8',30,20);
  expect(arrivalScale(r,{x:36.95,y:20},1)).toBeCloseTo(1);
  expect(arrivalScale(r,{x:33.475,y:20},1)).toBeCloseTo(.5);
  expect(arrivalScale(r,{x:30.1,y:20},1)).toBe(.25);
 });
 it('a defender under the throwing lane closes the window; rushers at the passer do not',()=>{
  const qb={x:20,y:26},wr={x:35,y:26};
  expect(throwWindow(qb,wr,[{x:35,y:30}])).toBeCloseTo(4);
  expect(throwWindow(qb,wr,[{x:35,y:30},{x:28,y:26.5}])).toBeCloseTo(1);
  expect(throwWindow(qb,wr,[{x:35,y:30},{x:21,y:26}])).toBeCloseTo(4);
 });
 it('breaking on the ball takes a reaction, sharper with skill',()=>{
  expect(breakReaction(30)).toBe(5);expect(breakReaction(70)).toBe(3);expect(breakReaction(95)).toBe(2);
 });
 it('the hot read is spotted most plays, deterministically, more often by better QBs',()=>{
  const count=(skill:number)=>{let n=0;for(let s=1;s<=400;s++)if(hotReadSpotted(ath('O1',0,0,0,0,skill),s))n++;return n/400;};
  expect(hotReadSpotted(ath('O1',0,0),7)).toBe(hotReadSpotted(ath('O1',0,0),7));
  const low=count(30),high=count(95);expect(high).toBeGreaterThan(low);expect(low).toBeGreaterThan(.45);expect(high).toBeLessThan(.97);
 });
 it('a QB who misses the hot read only throws to a real window',()=>{
  expect(qbReadPlan(9,15,3,70,true)).toBe(0);expect(qbReadPlan(9,15,3,70,false)).toBe(MISSED_READ_WINDOW);
 });
 it('zone defenders squeeze a receiver but never leave their area by more than 4 yd',()=>{
  const spot={x:45,y:20},t=zoneCoveragePoint(spot,[ath('O9',44,26.8,0,0)],1);
  expect(Math.hypot(t.x-spot.x,t.y-spot.y)).toBeLessThanOrEqual(4+1e-9);
 });
});
describe('run game, first pass (Step 58)',()=>{
 const ath=(id:string,strength=60,skill=70):Athlete=>({id,team:'home',role:'RB',x:30,y:26,vx:0,vy:0,rating:{speed:70,acceleration:70,strength,skill}} as Athlete);
 it('a tackled carrier falls forward, more going downhill and when stronger, 0–2 yd',()=>{
  const c=ath('O2'),t=ath('D3');
  expect(fallForward(c,t,1)).toBeCloseTo(.3);
  expect(fallForward({...c,vx:5},t,1)).toBeCloseTo(.9);
  expect(fallForward({...c,vx:5},t,-1)).toBeCloseTo(.3);
  expect(fallForward(ath('O2',90),ath('D3',40),1)).toBe(1.05);
  expect(fallForward({...ath('O2',99),vx:9},ath('D3',20),1)).toBe(2);
  expect(fallForward(ath('O2',20),ath('D3',99),1)).toBe(0);
 });
 it('contact fumbles are rare (about a third of the provisional rates)',()=>{
  const c=ath('O2'),t=ath('D3');
  expect(fumbleChance(c,t)).toBeCloseTo(.008);expect(stripChance(c,t)).toBeCloseTo(.003);
  expect(fumbleChance(ath('O2',20,20),ath('D3',99,99))).toBe(.03);
  expect(moveFumbleRisk(c,{kind:'juke'} as never)).toBeCloseTo(.002);
 });
 it('runs fumble far less often than the ~10% the provisional rates gave',()=>{
  const m=start();let f=0,n=0;
  for(const defense of ['zone','man','blitz'] as const)for(let seed=1;seed<=150;seed++){n++;if(simulateScrimmage(m,{offense:'counter-run',defense,seed}).events.some(e=>e.kind==='fumble'))f++;}
  expect(f/n).toBeLessThan(.07);
 },30000);
});
describe('alignment variety and the edge (Step 59)',()=>{
 it('the play hash mixes well: keys differing only in the seed spread across the range',()=>{
  const v=[1,2,3,4,5,6,7,8].map(seed=>hash59('D5','align-x',seed));
  expect(Math.max(...v)-Math.min(...v)).toBeGreaterThan(.4);
  let low=0;for(let s=1;s<=1000;s++)if(hash59('O1','hot-read',s)<.5)low++;
  expect(low).toBeGreaterThan(440);expect(low).toBeLessThan(560);
 });
 it('each snap varies the alignment within bounds; defenders stay a yard off the ball; QB, back and line do not move',()=>{
  const m=start(),d=1;
  for(const seed of [1,2,3,9]){
   const base=formation(m),ps=formation(m),off=ps.slice(0,11),def=ps.slice(11);varyAlignment(off,def,m.ball,d,seed);
   off.slice(0,7).forEach((p,i)=>expect([p.x,p.y]).toEqual([base[i].x,base[i].y]));
   off.slice(7).forEach((p,i)=>{expect(p.x).toBe(base[7+i].x);expect(Math.abs(p.y-base[7+i].y)).toBeLessThanOrEqual(1.5+1e-9);});
   def.forEach((p,i)=>{const b=base[11+i];if(i>=4)expect((p.x-m.ball)*d).toBeGreaterThanOrEqual(1-1e-9);expect(Math.abs(p.y-b.y)).toBeLessThanOrEqual((i<4?.4:i<7?1.2:1.5)+1e-9);if(i<4)expect(p.x).toBe(b.x);});
  }
  const a=formation(m),b=formation(m);varyAlignment(a.slice(0,11),a.slice(11),m.ball,d,1);varyAlignment(b.slice(0,11),b.slice(11),m.ball,d,2);
  expect(a.slice(11).some((p,i)=>Math.abs(p.y-b[11+i].y)>.3)).toBe(true);
 });
 it('an edge defender keeps contain only when the carrier is outside him',()=>{
  expect(containPoint({x:30,y:40},{x:28,y:35,vx:4,vy:2},26.67,1)).toBeNull();
  const t=containPoint({x:30,y:40},{x:28,y:44,vx:4,vy:2},26.67,1)!;expect(t.x).toBeCloseTo(30.9);expect(t.y).toBeCloseTo(46.2);
  const u=containPoint({x:30,y:10},{x:28,y:6,vx:4,vy:-2},26.67,-1)!;expect(u.x).toBeCloseTo(27.9);expect(u.y).toBeCloseTo(3.8);
 });
 it('the deep safety reads the deepest receiver',()=>{
  expect(deepest([{x:30,y:0},{x:41,y:0},{x:20,y:0}],25,1)).toBe(16);
  expect(deepest([{x:30,y:0}],35,-1)).toBe(5);
  expect(deepest([{x:20,y:0}],25,1)).toBe(0);
 });
});
describe('alignment from the game state (Step 59b)',()=>{
 it('the snap alignment is known before the call: same game state, same spots, whatever the play seed',()=>{
  const m=start();
  // The line-up is where each play starts: its pre-snap motion's first frame, or the snap when there is none.
  const lineUp=(r:ReturnType<typeof simulateScrimmage>)=>r.motion?.[0]??r.frames[0];
  const a=lineUp(simulateScrimmage(m,{offense:'inside-run',defense:'zone',seed:1})),b=lineUp(simulateScrimmage(m,{offense:'short-pass',defense:'man',seed:999}));
  const pos=(f:typeof a)=>f.players.map(p=>[p.id,p.x,p.y]);
  expect(pos(a)).toEqual(pos(b));
  expect(pos(a)).toEqual(snapFormation(m).map(p=>[p.id,p.x,p.y]));
 });
 it('the next snap (new play number) lines up differently',()=>{
  const m=start(),n={...m,playNumber:m.playNumber+1};
  expect(snapFormation(m).slice(11).some((p,i)=>Math.abs(p.y-snapFormation(n)[11+i].y)>.3)).toBe(true);
  expect(alignmentSeed(m)).toBe(alignmentSeed({...m}));
 });
});
describe('pre-snap: hard count and flinches (owner request 2026-12-21)',()=>{
 it('the QB uses the hard count mostly on short yardage, deterministically',()=>{
  const m=start(),short={...m,lineToGain:m.ball+1},long={...m,lineToGain:m.ball+10};
  const rate=(x:typeof m)=>{let n=0;for(let s=1;s<=1000;s++)if(hardCountUsed(x,s))n++;return n/1000;};
  expect(rate(short)).toBeGreaterThan(.38);expect(rate(short)).toBeLessThan(.52);
  expect(rate(long)).toBeGreaterThan(.08);expect(rate(long)).toBeLessThan(.16);
  expect(hardCountUsed(short,7)).toBe(hardCountUsed(short,7));
  expect(HARD_COUNT_DEFENSE).toBeGreaterThan(HARD_COUNT_OFFENSE);
 });
 it('a hard count is announced before the snap and draws offside more often than a normal cadence',()=>{
  const m={...start(),lineToGain:start().ball+1};let hard=0,hardOff=0,plain=0,plainOff=0;
  for(let seed=1;seed<=1500;seed++){const r=simulateScrimmage(m,{offense:'inside-run',defense:'zone',seed});
   const h=r.events.some(e=>e.kind==='hard-count'),off=r.events.find(e=>e.foul)?.foul?.code==='offside';
   if(h){hard++;if(off)hardOff++;const snap=r.events.findIndex(e=>e.kind==='snap');if(snap>=0)expect(r.events.findIndex(e=>e.kind==='hard-count')).toBeLessThan(snap);}else{plain++;if(off)plainOff++;}}
  expect(hard).toBeGreaterThan(500);expect(hardOff/hard).toBeGreaterThan(3*plainOff/Math.max(1,plain)); // 4.0% vs 1.1% now; a 1.3× multiplier gives ~2×
 },60000);
 it('a pre-snap foul shows the offender flinching across his stance before the whistle',()=>{
  const m={...start(),lineToGain:start().ball+1};
  for(let seed=1;seed<=3000;seed++){const r=simulateScrimmage(m,{offense:'inside-run',defense:'zone',seed}),foul=r.events.find(e=>e.foul)?.foul;if(!foul||!['offside','false-start'].includes(foul.code))continue;
   const id=foul.player!,x0=r.frames[0].players.find(p=>p.id===id)!.x,x1=r.frames.at(-1)!.players.find(p=>p.id===id)!.x,d=foul.code==='offside'?-1:1;
   expect((x1-x0)*d*(m.possession==='home'?1:-1)).toBeCloseTo(1.2);expect(r.frames.at(-1)!.tick).toBeGreaterThan(0);return;}
  throw new Error('no pre-snap foul found');
 },60000);
});
describe('touchback (owner check 2026-12-21)',()=>{
 it('a kickoff caught in the end zone is downed: the returner takes a knee and the drive starts at the 25',()=>{
  const m0=createMatch();
  for(let seed=1;seed<=200;seed++){const r=simulatePlay(m0,'kickoff' as never,'zone' as never,seed);if(r.result.kind!=='kickoff'||r.result.spot!==0||!r.events.some(e=>e.kind==='catch'))continue;
   const who=r.events.find(e=>e.kind==='touchback')!.player!;expect(r.frames.at(-1)!.players.find(p=>p.id===who)!.contactPose).toBe('down');
   const st=settle(m0,r.result);expect(st.outcome).toBe('touchback');expect(st.match.down).toBe(1);expect(Math.abs(st.match.ball-(st.match.possession==='home'?0:100))).toBe(25);return;}
  throw new Error('no caught touchback found');
 });
});
describe('pre-snap motion (owner request 2026-12-21)',()=>{
 it('about a third of base plays use motion; trick plays and kicks never do; deterministic',()=>{
  let n=0;for(let s=1;s<=1000;s++)if(planMotion('short-pass',s))n++;
  expect(n/1000).toBeGreaterThan(.3);expect(n/1000).toBeLessThan(.4);
  for(const o of ['reverse','wildcat','fake-punt','flea-flicker'] as const)for(let s=1;s<=50;s++)expect(planMotion(o,s)).toBeNull();
  for(let s=1;s<=50;s++)expect(planMotion('end-around',s)).toEqual({who:'slot',kind:'around'}); // Step 66
  for(let s=1;s<=50;s++)expect(planMotion('jet-sweep',s)).toEqual({who:'slot',kind:'jet'}); // Step 64: the jet sweep is built on jet motion
  for(let s=1;s<=200;s++){const p=planMotion('inside-run',s);if(p)expect(p.who).not.toBe('rb');}
  expect(planMotion('short-pass',4)).toEqual(planMotion('short-pass',4));
 });
 it('motion runs before the snap, sideways at the snap (never toward the line), and the play starts where it ends',()=>{
  const m=start();let checked=0;
  for(let seed=1;seed<=60;seed++){if(!planMotion('short-pass',seed))continue;const r=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed});
   const mo=r.motion!,id=r.events.find(e=>e.kind==='motion')!.player!;
   expect(mo.length).toBeGreaterThanOrEqual(10);expect(mo.every(f=>f.tick<0)).toBe(true);expect(r.frames[0].tick).toBe(0);
   const end=mo.at(-1)!.players.find(p=>p.id===id)!,snap=r.frames[0].players.find(p=>p.id===id)!;
   expect([snap.x,snap.y]).toEqual([end.x,end.y]);expect(snap.vx).toBe(0);expect(Math.abs(snap.vy)).toBeGreaterThan(1);
   expect(Math.abs(end.y-mo[0].players.find(p=>p.id===id)!.y)).toBeGreaterThan(6);
   for(let k=1;k<mo.length;k++){const a=mo[k-1].players.find(p=>p.id===id)!,b=mo[k].players.find(p=>p.id===id)!;expect(Math.hypot(b.x-a.x,b.y-a.y)).toBeLessThan(MOTION_YPS*TICK_S+.05);}
   checked++;}
  expect(checked).toBeGreaterThan(10);
 });
 it('in man coverage the defender across trails the motion when he reads it; zone rotates the safeties; run-contain holds; the blitz holds except its safeties on orbit motion',()=>{
  const m=start();let trails=0,man=0;
  for(let seed=1;seed<=120;seed++){if(!planMotion('short-pass',seed))continue;
   const r=simulateScrimmage(m,{offense:'short-pass',defense:'man',seed}),z=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed});man++;
   const t=r.events.find(e=>e.kind==='motion-trail');
   if(t){trails++;const mo=r.motion!,id=r.events.find(e=>e.kind==='motion')!.player!;
    const dy=(f:typeof mo[number],pid:string)=>f.players.find(p=>p.id===pid)!.y;
    expect(Math.abs((dy(mo.at(-1)!,t.player!)-dy(mo[0],t.player!))-(dy(mo.at(-1)!,id)-dy(mo[0],id)))).toBeLessThan(.6);}
   expect(z.events.some(e=>e.kind==='motion-trail')).toBe(false);
   // Zone rotates only the two safeties, a quarter of the motion; run-contain and blitz hold every spot.
   const shift=(r:typeof z)=>{const mo=r.motion!;return mo[0].players.filter(p=>p.team!==m.possession).map(p=>[p.id,Math.abs(mo.at(-1)!.players.find(q=>q.id===p.id)!.y-p.y)] as const);};
   for(const [id,dy] of shift(z))if(!['D10','D11'].includes(id))expect(dy).toBe(0);else expect(dy).toBeLessThanOrEqual(MOTION_ROTATE*18+.01);
   expect(Math.max(...shift(z).map(([,dy])=>dy))).toBeGreaterThan(.5);
   // Run-contain holds every spot; the blitz holds too, except that (Step 82) its deep safeties spin with an orbit motion.
   const kind=planMotion('short-pass',seed)!.kind;
   for(const [,dy] of shift(simulateScrimmage(m,{offense:'short-pass',defense:'run-contain',seed})))expect(dy).toBe(0);
   for(const [id,dy] of shift(simulateScrimmage(m,{offense:'short-pass',defense:'blitz',seed})))if(kind!=='orbit'||!['D10','D11'].includes(id))expect(dy).toBe(0);else expect(dy).toBeLessThanOrEqual(SPIN_RATE*30+.01);}
  expect(trails).toBeGreaterThan(man*.25);expect(trails).toBeLessThan(man*.95);
 });
});
describe('motion fits the call and tells the QB the coverage (Step 59f)',()=>{
 it('runs zip the slot or tight end in to a wing on his side, moving toward the ball at the snap',()=>{
  const m=start(),center=FIELD_WIDTH/2;let n=0;
  for(let seed=1;seed<=80;seed++){const plan=planMotion('inside-run',seed);if(!plan)continue;expect(plan.kind).toBe('zip');expect(plan.who).not.toBe('rb');
   const r=simulateScrimmage(m,{offense:'inside-run',defense:'zone',seed}),id=r.events.find(e=>e.kind==='motion')!.player!;
   const a=r.motion![0].players.find(p=>p.id===id)!,b=r.frames[0].players.find(p=>p.id===id)!;
   expect(Math.sign(b.y-center)).toBe(Math.sign(a.y-center));expect(Math.abs(b.y-center)).toBeCloseTo(8,5);expect(b.vy*Math.sign(a.y-center)).toBeLessThan(0);n++;}
  expect(n).toBeGreaterThan(15);
  for(let seed=1;seed<=200;seed++){const p=planMotion('short-pass',seed);if(p)expect(['across','orbit','out']).toContain(p.kind);}
 });
 it('a motion that gives the coverage away lets the QB throw sooner',()=>{
  const m=start(),avg=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/Math.max(1,xs.length);const withRead:number[]=[],without:number[]=[];
  for(let seed=1;seed<=200;seed++){const r=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed}),t=r.events.find(e=>e.kind==='throw');if(!t||r.events.some(e=>e.kind==='hard-count'))continue;(r.motion?withRead:without).push(t.tick);}
  expect(withRead.length).toBeGreaterThan(20);expect(avg(withRead)).toBeLessThan(avg(without)-MOTION_READ_TICKS/2);
 },60000);
});
describe('running back motion (owner report 2026-12-21: glitch when the back ran across)',()=>{
 it('only plain short passes send the back out wide',()=>{
  for(let s=1;s<=400;s++)for(const o of ['play-action','rpo','inside-run','read-option'] as const){const p=planMotion(o,s);if(p)expect(p.who).not.toBe('rb');}
  let n=0;for(let s=1;s<=400;s++)if(planMotion('short-pass',s)?.who==='rb')n++;expect(n).toBeGreaterThan(20);
 });
 it('after motioning wide the back runs down his side instead of cutting back across the formation',()=>{
  const m=start(),center=FIELD_WIDTH/2;let n=0;
  for(let seed=1;seed<=200&&n<12;seed++){if(planMotion('short-pass',seed)?.who!=='rb')continue;
   const r=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed}),id=r.events.find(e=>e.kind==='motion')!.player!;
   const y0=r.frames[0].players.find(p=>p.id===id)!.y,side=Math.sign(y0-center);
   for(const f of r.frames.filter(f=>f.tick<=15)){const p=f.players.find(q=>q.id===id)!;expect((p.y-y0)*side).toBeGreaterThan(-2);}
   n++;}
  expect(n).toBeGreaterThan(5);
 });
});
describe('sacks (Step 60)',()=>{
 it('the rush gets home sometimes — most against the blitz — but nowhere near every dropback',()=>{
  const m={...start(),lineToGain:start().ball+10},rate=(defense:'blitz'|'zone'|'man')=>{let n=0;for(let seed=1;seed<=300;seed++)if(simulatePlay(m,'short-pass',defense,seed,{alignmentSeed:seed}).events.some(e=>e.kind==='sack'))n++;return n/300;};
  const blitz=rate('blitz'),zone=rate('zone');
  expect(blitz).toBeGreaterThan(.02);expect(blitz).toBeLessThan(.14);expect(zone).toBeLessThan(blitz);
 },60000);
});
describe('passing game, third pass (Step 61)',()=>{
 const ath=(id:string,team:'home'|'away',x:number,y:number,vx=0,vy=0)=>({id,team,role:id.startsWith('O')?'WR':'CB',x,y,vx,vy,rating:{speed:70,acceleration:70,strength:60,skill:70}} as Athlete);
 it('near the catch point the intended receiver and a defender contest the same spot instead of shoving apart',()=>{
  const r=ath('O9','home',36,44),d=ath('D9','away',36.4,44.2);separatePlayers([r,d],null,{id:'O9',to:{x:36.2,y:44.1}});
  expect(Math.hypot(r.x-d.x,r.y-d.y)).toBeLessThan(.5);
  const r2=ath('O9','home',36,44),d2=ath('D9','away',36.4,44.2);separatePlayers([r2,d2],null,{id:'O9',to:{x:36+CONTEST_RADIUS+2,y:44}});
  expect(Math.hypot(r2.x-d2.x,r2.y-d2.y)).toBeGreaterThan(1);
 });
 it('a receiver who must turn hard to reach the ball goes full speed; one already heading there paces himself',()=>{
  expect(arrivalScale(ath('O9','home',30,20,0,7),{x:33,y:20},1)).toBe(1);
  expect(arrivalScale(ath('O9','home',30,20,7,0),{x:33,y:20},1)).toBeLessThan(1);
 });
 it('short passes against deep coverage are mostly completed underneath (the ball no longer dies in the air)',()=>{
  const r=sample('short-pass','deep-coverage',120);expect(r.incomplete).toBeLessThan(.5);expect(r.avg).toBeGreaterThan(4); // 43% now; 59% if a defender's empty try still ends the pass
 },60000);
});
describe('run game, open field and the pile (Step 62)',()=>{
 const ath=(id:string,team:'home'|'away',x:number,y:number,vx=0,vy=0)=>({id,team,role:id.startsWith('O')?'RB':'LB',x,y,vx,vy,rating:{speed:70,acceleration:70,strength:60,skill:70}} as Athlete);
 it('a defender running stride for stride just behind a breakaway can lunge for the ankles',()=>{
  const c=ath('O2','home',50,20,7.5,0);
  expect(tackleReach(c,ath('D6','away',48,20,7.5,0))).toBe('dive');
  expect(tackleReach(c,ath('D6','away',50-LUNGE_REACH-.3,20,7.5,0))).toBeNull();
  expect(tackleReach(c,ath('D6','away',48,20,3,0))).toBeNull();
  expect(tackleReach(c,ath('D6','away',48,20,-6,0))).toBeNull();
 });
 it('the carrier squeezes past a defender tied up in a block (losing speed) but not past a free one',()=>{
  const c=ath('O2','home',30,26,5,0),d=ath('D3','away',30.5,26.1);separatePlayers([c,d],'O2',null,new Set(['D3']));
  expect(c.x).toBe(30);expect(c.vx).toBeCloseTo(5*SQUEEZE_KEEP);
  const c2=ath('O2','home',30,26,5,0),d2=ath('D3','away',30.5,26.1);separatePlayers([c2,d2],'O2',null,new Set());
  expect(c2.x).toBeLessThan(30); // a free defender is a wall: the carrier is pushed back
 });
 it('end-arounds against the blitz no longer break a long run a third of the time',()=>{
  const r=sample('end-around','blitz',120);expect(r.big).toBeLessThan(.2); // 12% with a 3 yd lunge (Step 65); 24% at 2.4 yd; 32% without the lunge
 },60000);
});
describe('zone run scheme (Step 63)',()=>{
 const ath=(id:string,role:string,x:number,y:number)=>({id,team:id.startsWith('O')?'home':'away',role,x,y,vx:0,vy:0,rating:{speed:70,acceleration:70,strength:60,skill:70}} as Athlete);
 const line=[16,20.5,25,29.5,34].map((y,i)=>ath('O'+(i+3),'OL',24.4,y));
 const front=[ath('D1','DL',25.6,18),ath('D2','DL',25.6,24.6),ath('D3','DL',25.6,30),ath('D4','DL',25.6,35),ath('D5','LB',29,22),ath('D6','LB',29,27),ath('D7','LB',29,32)];
 it('covered linemen block the man across; the uncovered one doubles, then climbs to a linebacker',()=>{
  const early=zoneScheme(line,front,2),late=zoneScheme(line,front,COMBO_TICKS);
  expect(early.get('O3')!.id).toBe('D1');expect(early.get('O5')!.id).toBe('D2');expect(early.get('O6')!.id).toBe('D3');expect(early.get('O7')!.id).toBe('D4');
  expect(early.get('O4')!.role).toBe('DL'); // double team
  expect(late.get('O4')!.role).toBe('LB'); // climb
  expect(new Set([...late.values()].map(t=>t.id)).size).toBe(5);
 });
 it('read-options no longer lose yards a quarter of the time',()=>{
  const neg=['zone','man','blitz','run-contain','deep-coverage'].map(d=>sample('read-option',d as never,120).neg);
  expect(neg.reduce((a,b)=>a+b,0)/neg.length).toBeLessThan(.17); // ~10% now; 24% without the scheme
 },120000);
});
describe('jet sweep on jet motion (Step 64)',()=>{
 it('the jet man is at full speed at the snap, takes the handoff on the run, and runs for the edge',()=>{
  const m=start();for(const seed of [1,2,3]){const r=simulateScrimmage(m,{offense:'jet-sweep',defense:'zone',seed});
   const id=r.events.find(e=>e.kind==='motion')!.player!,snap=r.frames[0].players.find(p=>p.id===id)!;
   expect(Math.abs(snap.vy)).toBeGreaterThan(6);expect((snap.x-m.ball)*(m.possession==='home'?1:-1)).toBeCloseTo(-JET_DEPTH,5);
   const hand=r.events.find(e=>e.kind==='jet-handoff');expect(hand?.player).toBe(id);expect(hand!.tick).toBeLessThanOrEqual(4);}
 });
 it('against the blitz the jet sweep is a real play — not all-or-nothing',()=>{
  const r=sample('jet-sweep','blitz',120);expect(r.neg).toBeLessThan(.3);expect(r.big).toBeLessThan(.2);expect(r.avg).toBeGreaterThan(2); // was 42% losses, 31% explosive
 },60000);
});
describe('end-around on motion (Step 66)',()=>{
 it('the receiver loops behind the quarterback at speed and takes the handoff on the run',()=>{
  const m=start();for(const seed of [1,2,3]){const r=simulateScrimmage(m,{offense:'end-around',defense:'zone',seed});
   const id=r.events.find(e=>e.kind==='motion')!.player!,snap=r.frames[0].players.find(p=>p.id===id)!,qb=r.frames[0].players.find(p=>p.role==='QB')!;
   expect(Math.abs(snap.vy)).toBeGreaterThan(6);expect((snap.x-qb.x)*(m.possession==='home'?1:-1)).toBeLessThan(0); // behind the quarterback
   const hand=r.events.find(e=>e.kind==='end-around-handoff');expect(hand?.player).toBe(id);expect(hand!.tick).toBeLessThanOrEqual(5);}
 });
 it('end-arounds lose yards about a quarter of the time against zone, man and blitz, not four times in ten',()=>{
  const neg=['zone','man','blitz'].map(d=>sample('end-around',d as never,120).neg);
  expect(neg.reduce((a,b)=>a+b,0)/neg.length).toBeLessThan(.3); // ~23% now against zone, man and blitz; ~41% on the Step 65 engine
 },120000);
});
describe('quarterback reads deep zones (Step 67)',()=>{
 it('play-action into zone coverage is no longer an interception one time in eight',()=>{
  const r=sample('play-action','zone',120);expect(r.turnover).toBeLessThan(.09); // ~6% now; 12% when the QB expected 2 yd/s of closing
 },60000);
});

describe('head-on tackles (Step 68)',()=>{
 it('a defender meeting the carrier head-on does not lunge from 3 yards, a trailer still does',async()=>{
  const {tackleReach}=await import('./simulation');
  const base={team:'away',role:'S',rating:{speed:80,strength:70,skill:70,acceleration:70,fatigue:0,skills:[]}} as any;
  const carrier={...base,id:'C',team:'home',role:'WR',x:50,y:20,vx:7,vy:0};
  const headOn={...base,id:'H',x:52.7,y:20,vx:-6,vy:0};
  const trailer={...base,id:'T',x:47.3,y:20,vx:7.5,vy:0};
  expect(tackleReach(carrier,headOn)).toBeNull();
  expect(tackleReach(carrier,trailer)).toBe('dive');
 });
});

describe('tackling a receiver at the catch (Step 69)',()=>{
 it('a defender breaking on a receiver who is still securing the ball wraps him up instead of diving',async()=>{
  const {tackleReach}=await import('./simulation');
  const base={team:'away',role:'CB',rating:{speed:80,strength:70,skill:70,acceleration:70,fatigue:0,skills:[]}} as any;
  const receiver={...base,id:'R',team:'home',role:'WR',x:50,y:20,vx:1.5,vy:0};
  const corner={...base,id:'C',x:51.6,y:20.5,vx:-6,vy:-1};
  expect(tackleReach(receiver,corner)).toBe('dive');
  expect(tackleReach(receiver,corner,true)).toBe('normal');
 });
 it('short passes against zone no longer average double-digit yards',async()=>{
  const {sample}=await import('./realism');
  expect(sample('short-pass','zone',120).avg).toBeLessThan(11.5);
 },60000);
});

describe('finishing tackles and chased runners (Step 70)',()=>{
 it('a made diving tackle ends with the tackler at the ball carrier, not yards away',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');
  const m=openingDown();let dives=0;
  for(const play of ['inside-run','short-pass','jet-sweep'])for(const def of ['zone','man','deep-coverage'])for(let seed=1;seed<=30;seed++){
   const r:any=simulatePlay(m,play as never,def as never,seed,{alignmentSeed:seed});const t=r.events.find((e:any)=>e.kind==='tackle');if(!t||r.result.kind!=='dead-ball')continue;
   const f=r.frames.at(-1);const c=f.players.find((p:any)=>p.id===t.player);const q=f.players.find((p:any)=>p.contactTarget===c.id&&p.contactPose==='dive');
   if(!q)continue;dives++;expect(Math.hypot(q.x-c.x,q.y-c.y)).toBeLessThanOrEqual(1.05);}
  expect(dives).toBeGreaterThan(10);
 },120000);
});

describe('read-option reads the end (Step 71)',()=>{
 it('the QB keeps on some reads, and his keeps gain ground against zone',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');
  const m=openingDown();const keeps:number[]=[];let n=0;
  for(let seed=1;seed<=120;seed++){const r:any=simulatePlay(m,'read-option' as never,'zone' as never,seed,{alignmentSeed:seed});if(r.result.kind!=='dead-ball')continue;n++;
   if(r.events.some((e:any)=>e.kind==='option-keep'))keeps.push(r.result.spot-m.ball);}
  expect(keeps.length/n).toBeGreaterThan(.2);expect(keeps.length/n).toBeLessThan(.6);
  expect(keeps.reduce((a,b)=>a+b,0)/keeps.length).toBeGreaterThan(1); // Step 70: 0.5 yd
 },120000);
 it('nobody blocks the read key before the decision',async()=>{
  const {simulateScrimmage}=await import('./simulation');const {openingDown}=await import('./realism');
  const m=openingDown();
  for(let seed=1;seed<=20;seed++){const r:any=simulateScrimmage(m,{offense:'read-option',defense:'zone',seed});const decide=r.events.find((e:any)=>e.kind==='option-keep'||e.kind==='handoff')?.tick??4;
   const snap=r.frames.find((f:any)=>f.tick>=0);const key=snap.players.filter((p:any)=>p.team!==snap.players[0].team).slice(0,4).reduce((a:any,b:any)=>b.y<a.y?b:a);
   for(const f of r.frames.filter((f:any)=>f.tick>=0&&f.tick<decide))expect(f.players.find((p:any)=>p.id===key.id).contactPose).not.toBe('blocked');}
 },60000);
});

describe('surer hands, shorter short routes (Step 72)',()=>{
 it('the base catch chance and short-pass outside depth',async()=>{
  const {CATCH_BASE,SHORT_OUT_DEPTH}=await import('./simulation');
  expect(CATCH_BASE).toBe(.41);expect(SHORT_OUT_DEPTH).toBe(7);
 });
 it('play-action against zone is no longer incomplete half the time',async()=>{
  const {sample}=await import('./realism');
  expect(sample('play-action','zone',120).incomplete).toBeLessThan(.48);
 },60000);
});

describe('Cover 1 behind the blitz (Step 73)',()=>{
 it('every receiver has a man defender when the blitz comes against a pass',async()=>{
  const {simulateScrimmage}=await import('./simulation');const {openingDown}=await import('./realism');
  const m=openingDown();let tight=0,n=0;
  for(let seed=1;seed<=30;seed++){const r:any=simulateScrimmage(m,{offense:'short-pass',defense:'blitz',seed});const th=r.events.find((e:any)=>e.kind==='throw');if(!th)continue;
   const f=r.frames.find((f:any)=>f.tick>=th.tick);const off=f.players.filter((p:any)=>p.team===f.players[0].team).slice(7);const def=f.players.filter((p:any)=>p.team!==f.players[0].team);
   for(const p of off){n++;if(Math.min(...def.map((q:any)=>Math.hypot(q.x-p.x,q.y-p.y)))<3)tight++;}}
  expect(tight/n).toBeGreaterThan(.7);
 },60000);
 it('the QB gets the ball out against the blitz (sacks under 10%)',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');
  const m=openingDown();let sacks=0;for(let seed=1;seed<=120;seed++){const r:any=simulatePlay(m,'short-pass' as never,'blitz' as never,seed,{alignmentSeed:seed});if(r.events.some((e:any)=>e.kind==='sack'))sacks++;}
  expect(sacks/120).toBeLessThan(.1);
 },60000);
});

describe('play clock (Step 74)',()=>{
 it('an expired play clock is whistled dead before the snap as delay of game on the offense',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');
  const m=openingDown();const r:any=simulatePlay(m,'inside-run' as never,'zone' as never,7,{delayOfGame:true});
  expect(r.result.kind).toBe('penalty');expect(r.result.foul.code).toBe('delay-of-game');expect(r.result.foul.team).toBe(m.possession);
  expect(r.events.some((e:any)=>e.kind==='snap')).toBe(false);
 });
});

describe('pre-snap whistles (Step 74)',()=>{
 it('false starts, offside and delay of game use no time and offer no phantom play to decline',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');const {penaltyOptions}=await import('./football');
  const m=openingDown();const seen=new Set<string>();
  const check=(r:any)=>{expect(r.result.elapsed).toBe(0);expect(r.result.original).toBeUndefined();expect(penaltyOptions(m,r.result)!.declined).toBeNull();seen.add(r.result.foul.code);};
  check(simulatePlay(m,'inside-run' as never,'zone' as never,7,{delayOfGame:true}));
  for(let s=1;s<6000&&seen.size<3;s++){const r:any=simulatePlay(m,'inside-run' as never,'zone' as never,s);if(r.result.kind==='penalty'&&['false-start','offside'].includes(r.result.foul.code))check(r);}
  expect([...seen].sort()).toEqual(['delay-of-game','false-start','offside']);
 },120000);
});

describe('deep zones carry vertical routes (Step 77)',()=>{
 it('play-action against zone no longer gives up explosive plays behind the deep defenders',async()=>{
  const {sample}=await import('./realism');
  const s=sample('play-action','zone',120);expect(s.big).toBeLessThan(.21);expect(s.incomplete).toBeLessThan(.46);
 },60000);
});

describe('interceptions at a realistic rate (Step 78)',()=>{
 it('short passes and play-action are intercepted far less often against zone and man',async()=>{
  const {openingDown}=await import('./realism');const {simulatePlay}=await import('./specialTeams');
  const m=openingDown();
  for(const play of ['short-pass','play-action'])for(const def of ['zone','man']){let ints=0;
   // Step 79: 400 plays per pair (200 gave ±1.5 pts of noise around the ~3.5% short-pass-vs-zone rate).
   for(let seed=1;seed<=400;seed++){const r:any=simulatePlay(m,play as never,def as never,seed,{alignmentSeed:seed});if(r.events.some((e:any)=>e.kind==='interception'))ints++;}
   expect(ints/400).toBeLessThan(.045);
  }
 },240000);
 it('a defender reaching around the receiver from behind rarely gets the ball',async()=>{
  const {contestCatch}=await import('./simulation');
  const base={team:'away',role:'CB',vx:0,vy:0,rating:{speed:80,strength:70,skill:85,acceleration:70,fatigue:0,skills:[],interception:85,catching:40}} as any;
  const rec={...base,id:'R',team:'home',role:'WR',x:10,y:20,rating:{...base.rating,catching:50,skill:50}};const d={...base,id:'D',x:10.2,y:20.3};
  const ball={x:10.1,y:20.2,height:1.2};let picks=0,shielded=0;
  for(let i=0;i<2000;i++){let k=i;const roll=()=>{k=(k*1103515245+12345)%2147483648;return k/2147483648;};
   if(contestCatch(rec,[d],ball,roll)?.player===d)picks++;if(contestCatch(rec,[d],ball,roll,()=>true)?.player===d)shielded++;}
  expect(shielded).toBeLessThan(picks*.6);
 });
});
describe('open receivers hold on to the ball (Step 79)',()=>{
 it('an open receiver catches a reachable ball about nine times in ten; a covered one about half the time',async()=>{
  const {contestCatch}=await import('./simulation');
  const base={vx:0,vy:0,rating:{speed:80,strength:70,skill:60,acceleration:70,fatigue:0,skills:[],interception:60,catching:60}} as any;
  const rec={...base,id:'R',team:'home',role:'WR',x:10,y:20};const ball={x:10.5,y:20.2,height:1.2};
  const far={...base,id:'D',team:'away',role:'CB',x:13,y:20};const near={...far,x:11.2,y:20.4};
  let open=0,covered=0;
  for(let i=0;i<4000;i++){let k=i*7919+1;const roll=()=>{k=(k*1103515245+12345)%2147483648;return k/2147483648;};
   if(contestCatch(rec,[far],ball,roll)?.player===rec)open++;if(contestCatch(rec,[near],ball,roll)?.player===rec)covered++;}
  expect(open/4000).toBeGreaterThan(.85);expect(covered/4000).toBeLessThan(.65);
 });
 it('a defender rarely picks a ball the intended receiver is fighting for just out of reach',async()=>{
  const {contestCatch}=await import('./simulation');
  const base={vx:0,vy:0,rating:{speed:80,strength:70,skill:80,acceleration:70,fatigue:0,skills:[],interception:80,catching:60}} as any;
  const rec={...base,id:'R',team:'home',role:'WR',x:10,y:20};const d={...base,id:'D',team:'away',role:'CB',x:12.2,y:20.1};
  const ball={x:12.1,y:20,height:1.1};let fought=0,alone=0;
  for(let i=0;i<4000;i++){let k=i*104729+3;const roll=()=>{k=(k*1103515245+12345)%2147483648;return k/2147483648;};
   if(contestCatch(rec,[d],ball,roll,()=>false,rec)?.player===d)fought++;if(contestCatch(rec,[d],ball,roll)?.player===d)alone++;}
  expect(fought).toBeLessThan(alone*.5);
 });
 it('with surer hands the short pass keeps a realistic incompletion rate (off-target throws)',async()=>{
  const {openingDown,sample}=await import('./realism');
  const m=openingDown();let inc=0,att=0;
  for(const d of ['zone','man','deep-coverage']){const s=sample('short-pass',d,200,m);inc+=s.incomplete*s.n;att+=s.n;
   expect(s.incomplete).toBeGreaterThan(.25);expect(s.incomplete).toBeLessThan(.5);}
  expect(inc/att).toBeGreaterThan(.3);
 },240000);
});
describe('defenders win at the snap on runs (Step 80)',()=>{
 it('a beaten block frees the defender at once and the blocker cannot grab him straight back',async()=>{
  const {contestBlock,simulateScrimmage}=await import('./simulation');const {openingDown}=await import('./realism');
  const mk=(id:string,strength:number,skill:number)=>({id,team:'x',role:'OL',x:20,y:25,vx:0,vy:0,rating:{speed:60,strength,skill,acceleration:60,fatigue:0,skills:[]}}) as any;
  let wins=0,n=0;
  for(let seed=1;seed<=400;seed++){
   simulateScrimmage(openingDown(),{offense:'inside-run',defense:'zone',seed});
   const b=mk('O5',70,60),d=mk('D1',70,60);d.x=20.8;const mem=new Map(),e=new Set<string>();
   contestBlock(b,d,1,mem as never,e,()=>{},'run',{x:16,y:25});n++;
   if(!e.has(d.id)){wins++;const e2=new Set<string>();contestBlock(b,d,2,mem as never,e2,()=>{},'run',{x:16,y:25});expect(e2.has(d.id)).toBe(false);}
  }
  expect(wins/n).toBeGreaterThan(.03);expect(wins/n).toBeLessThan(.25);
 });
 it('inside runs are sometimes stopped behind the line, as in real football',async()=>{
  const {openingDown,sample}=await import('./realism');
  let neg=0;for(const d of ['zone','man','deep-coverage'])neg+=sample('inside-run',d,200,openingDown()).neg;
  expect(neg/3).toBeGreaterThan(.04);
 },240000);
});
describe('the counter fools the linebackers with its first step (Step 81)',()=>{
 it('counters against the blitz gain yards instead of being met in the backfield',async()=>{
  const {openingDown,sample}=await import('./realism');
  const s=sample('counter-run',('blitz') as never,200,openingDown());
  expect(s.avg).toBeGreaterThan(2);expect(s.neg).toBeLessThan(.25);
 },120000);
});
describe('the blitz spins its safety with motion behind the quarterback (Step 82)',()=>{
 it('the end-around against the blitz no longer breaks for long runs most of the time',async()=>{
  const {openingDown,sample}=await import('./realism');
  const s=sample('end-around',('blitz') as never,200,openingDown());
  expect(s.avg).toBeLessThan(8.5);expect(s.big).toBeLessThan(.13);
 },120000);
 it('jet motion still leaves the blitz in place, so jet sweeps are unchanged',async()=>{
  const {openingDown,sample}=await import('./realism');
  const s=sample('jet-sweep',('blitz') as never,200,openingDown());
  expect(s.neg).toBeLessThan(.3);expect(s.avg).toBeGreaterThan(2.5);
 },120000);
});
describe('deep coverage reads the run a beat late (Step 83)',()=>{
 it('inside runs against deep coverage sometimes break past the safeties, while short passes are unchanged',async()=>{
  const {openingDown,sample}=await import('./realism');
  const run=sample('inside-run',('deep-coverage') as never,900,openingDown()); // Step 140: 1.5% over 900 plays (2.0% before the better chase angles)
  expect(run.big).toBeGreaterThan(.01);expect(run.avg).toBeLessThan(6);
  const pass=sample('short-pass',('deep-coverage') as never,200,openingDown());
  expect(pass.big).toBeLessThan(.2);
 },120000);
});


describe('deep coverage reads the read-option mesh (Step 84)',()=>{
 it('the read-option sometimes loses yards against deep coverage, as it does against zone',()=>{
  const s=sample('read-option','deep-coverage',200);
  expect(s.neg).toBeGreaterThan(.05);expect(s.neg).toBeLessThan(.25);expect(s.avg).toBeGreaterThan(3);
 },120000);
});

describe('run-contain deep defenders carry vertical routes (Step 85)',()=>{
 it('play-action against run-contain gains a realistic average instead of running free behind the deep four',()=>{
  const s=sample('play-action','run-contain',200);
  expect(s.avg).toBeLessThan(9);expect(s.avg).toBeGreaterThan(5);expect(s.big).toBeLessThan(.22);
 },120000);
});

describe('receivers sight-adjust against the blitz (Step 86)',()=>{
 it('the short pass against the blitz completes at a realistic rate',()=>{
  // Step 87: a QB who misses the blitz read now throws some would-be sacks away (incomplete ~40% → ~46%, sacks 11% → 8%).
  const s=sample('short-pass','blitz',300);
  expect(s.incomplete).toBeLessThan(.48);expect(s.neg).toBeLessThan(.09);expect(s.avg).toBeGreaterThan(4);
 },120000);
});

describe('the QB throws the ball away under pressure (Step 87)',()=>{
 it('play-action against man is sacked at a realistic rate, the throwaways falling incomplete',()=>{
  const m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;let sacks=0,away=0,n=0;
  for(let seed=1;seed<=200;seed++){const r=simulatePlay(m,'play-action','man',seed,{alignmentSeed:seed});
   if(r.result.kind==='penalty'||r.result.kind==='offsetting')continue;n++;
   if(r.events.some(e=>e.kind==='sack'))sacks++;
   if(r.events.some(e=>e.kind==='throwaway')&&r.result.kind==='incomplete')away++;}
  // Step 137: a quarterback who tries to run is sometimes caught behind the line (13% → 15% over 400 plays).
  expect(sacks/n).toBeLessThan(.14);expect(away).toBeGreaterThan(0);
 },120000);
});

describe('linebackers read the inside run (Step 88)',()=>{
 it('inside runs against man gain a realistic average and still lose yards sometimes',()=>{
  const s=sample('inside-run','man',300);
  expect(s.avg).toBeGreaterThan(3);expect(s.neg).toBeGreaterThan(.04);expect(s.big).toBeGreaterThan(.02);
 },120000);
});

describe('intentional grounding (Step 93)',()=>{
 it('a throwaway from the pocket lands near a receiver or is flagged, at about the NFL rate',()=>{
  const m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;let drop=0,ground=0,legal=0;
  for(const p of ['short-pass','play-action'] as const)for(const d of ['zone','man','blitz'] as const)for(let seed=1;seed<=300;seed++){
   const r=simulatePlay(m,p,d,seed,{alignmentSeed:seed});drop++;
   if(!r.events.some(e=>e.kind==='throwaway'))continue;
   const res=r.result;
   if(res.kind==='penalty'&&res.foul.code==='intentional-grounding'){ground++;expect(res.original?.kind).toBe('incomplete');
    const qb=r.frames[0].players.find(q=>q.id===res.foul.player)!;expect(qb.role).toBe('QB');continue;}
   if(res.kind!=='incomplete')continue; // another foul already on the play (the engine keeps the first)
   // 'In the area' is judged where the receivers are when the ball is thrown.
   legal++;const at=r.events.find(e=>e.kind==='throwaway')!.tick,f=r.frames.find(q=>q.tick>=at)??r.frames[0],land=r.frames.at(-1)!.ball;
   const near=f.players.filter(q=>q.team===m.possession&&['WR','TE','RB'].includes(q.role)).some(q=>Math.hypot(q.x-land.x,q.y-land.y)<5);
   expect(near).toBe(true);
  }
  expect(legal).toBeGreaterThan(0);expect(ground).toBeGreaterThan(0);expect(ground/drop).toBeLessThan(.012);
 },240000);
});
