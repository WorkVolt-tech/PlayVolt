import {describe,it,expect} from 'vitest';
import {createMatch,settle,direction} from './football';
import {exhibitionStart} from './exhibitionScenario';
import {simulatePlay,availableAttacks,kickBlockChance,onsideEligible} from './specialTeams';
import {formation} from './simulation';
describe('special teams',()=>{
 it('runs deterministic kickoffs and advances receiving possession',()=>{
  const m=createMatch(),a=simulatePlay(m,'kickoff','zone',42),b=simulatePlay(m,'kickoff','zone',42);
  expect(a).toEqual(b);expect(a.frames[0].players).toHaveLength(22);expect(a.events.some(e=>e.kind==='kick')).toBe(true);
  expect(settle(m,a.result).match.possession).toBe('home');
 });
 it('allows punt and field goal on any down (owner report 2026-12-21); fakes only on fourth down',()=>{
  const m={...exhibitionStart(),down:4 as const,ball:65};
  expect(availableAttacks(m)).toContain('punt');
  for(const attack of ['punt','field-goal'] as const){const r=simulatePlay(m,attack,'zone',7);expect(()=>settle(m,r.result)).not.toThrow();}
  for(const down of [1,2,3] as const){const e={...exhibitionStart(),down,ball:65};
   for(const attack of ['punt','field-goal'] as const){expect(availableAttacks(e)).toContain(attack);const r=simulatePlay(e,attack,'zone',7);expect(()=>settle(e,r.result)).not.toThrow();}
   for(const attack of ['fake-punt','fake-field-goal'] as const){expect(availableAttacks(e)).not.toContain(attack);expect(()=>simulatePlay(e,attack,'zone',7)).toThrow('INVALID_PLAY');}}
 });
 it('handles a touchdown try and subsequent kickoff',()=>{
  const td=settle(exhibitionStart(),{kind:'dead-ball',spot:100,elapsed:1}).match;
  for(const attack of ['extra-point','two-point'] as const){const r=simulatePlay(td,attack,'man',3);expect(r.result.kind).toBe('try');expect(settle(td,r.result).match.phase).toBe('kickoff');}
 });
});

describe('blocked kicks',()=>{
 it('requires a reachable airborne ball and uses jumping reach',()=>{
  const p=formation(exhibitionStart())[11];
  Object.assign(p,{x:30,y:20,elevation:.6});
  const ball={x:30.5,y:20,height:2.2,holder:null,flight:true};
  expect(kickBlockChance(p,ball)).toBeGreaterThan(0);
  expect(kickBlockChance({...p,elevation:0},ball)).toBe(0);
  expect(kickBlockChance(p,{...ball,x:34})).toBe(0);
  expect(kickBlockChance(p,{...ball,flight:false})).toBe(0);
 });
 it('keeps the punt in the protection phase until the punter releases it',()=>{
  const m={...exhibitionStart(),down:4 as const,ball:55};
  const r=simulatePlay(m,'punt','zone',7);
  const release=r.events.find(e=>e.kind==='kick')!;
  expect(release.tick).toBeGreaterThan(1);
  expect(r.frames.filter(f=>f.tick<release.tick).every(f=>f.ball.holder==='O1')).toBe(true);
  expect(()=>settle(m,r.result)).not.toThrow();
 });
 it('keeps all simulated blocked-kick outcomes legal',()=>{
  for(const attack of ['punt','field-goal','extra-point'] as const){
   const m=attack==='extra-point'?settle(exhibitionStart(),{kind:'dead-ball',spot:100,elapsed:1}).match:{...exhibitionStart(),down:4 as const,ball:65};
   for(let seed=0;seed<32;seed++){
    const r=simulatePlay(m,attack,'zone',seed);
    expect(()=>settle(m,r.result)).not.toThrow();
    if(r.events.some(e=>e.kind==='kick-blocked')){
     expect(r.events.some(e=>e.kind==='kick-made')).toBe(false);
     const recovery=r.events.find(e=>e.kind==='kick-recovery');
     // A deflected kick itself is not a fumble. Only an established returner can fumble.
     for(const e of r.events.filter(e=>e.kind==='fumble')){expect(recovery).toBeDefined();expect(e.tick).toBeGreaterThan(recovery!.tick);}
     if(attack==='extra-point')expect(r.result).toEqual({kind:'try',points:0});
    }
   }
  }
 });
});

describe('onside kicks',()=>{
 it('allows receiving recovery anytime, kicking recovery after ten yards or a receiving touch',()=>{
  expect(onsideEligible(true,9.999,false)).toBe(false);
  expect(onsideEligible(true,10,false)).toBe(true);
  expect(onsideEligible(true,4,true)).toBe(true);
  expect(onsideEligible(false,0,false)).toBe(true);
 });
 it('is a kickoff-only choice and preserves the usual kickoff default',()=>{
  const m=createMatch();expect(availableAttacks(m)).toEqual(['kickoff','onside-kick']);
  expect(availableAttacks({...m,phase:'free-kick'})).toEqual(['kickoff']);
  expect(()=>simulatePlay(exhibitionStart(),'onside-kick','zone',7)).toThrow('INVALID_PLAY');
 });
 it('produces physical short kicks with legal recoveries by either team',()=>{
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),d=m.possession==='home'?1:-1;
   let retained=0,received=0;
   for(let seed=0;seed<128;seed++){
    const r=simulatePlay(m,'onside-kick','zone',seed);
    expect(r.result.kind).toBe('kickoff');
    if(r.result.kind!=='kickoff')throw Error('unexpected result');
    const result=settle(m,r.result);
    expect(result.match.phase).toBe('scrimmage');
    expect(r.events.some(e=>e.kind==='onside-kick')).toBe(true);
    expect(r.frames.some(f=>f.ball.height!==undefined&&f.ball.height>0)).toBe(true);
    if(r.result.kickingRecovery){
     retained++;expect(result.match.possession).toBe(m.possession);
     const recovery=r.events.find(e=>e.kind==='onside-recovery')!;
     const travel=(r.result.spot-m.ball)*d;
     expect(travel>=10||r.events.some(e=>e.kind==='onside-muff'&&e.tick<=recovery.tick)).toBe(true);
     expect(recovery.player?.startsWith('O')).toBe(true);
    }else{received++;expect(result.match.possession).toBe(receiver);}
    expect((r.result.spot-m.ball)*d).toBeGreaterThanOrEqual(0);
    expect((r.result.spot-m.ball)*d).toBeLessThan(18);
   }
   expect(retained).toBeGreaterThan(0);expect(received).toBeGreaterThan(retained);
  }
  expect(simulatePlay(createMatch(),'onside-kick','zone',42)).toEqual(simulatePlay(createMatch(),'onside-kick','zone',42));
 });
});

describe('live blocked kick returns',()=>{
 it('actually recovers blocked kicks and advances without inventing a kick score',()=>{
  const ratings=Object.fromEntries(Array.from({length:22},(_,i)=>i<11?['O'+(i+1),{speed:45,acceleration:40,strength:35,skill:35}]:['D'+(i-10),{speed:97,acceleration:98,strength:98,skill:96,jumping:98}]));
  let blocks=0,returns=0;
  for(const possession of ['home','away'] as const)for(const attack of ['punt','field-goal'] as const)for(let seed=0;seed<64;seed++){
   const m={...exhibitionStart(),possession,down:4 as const,ball:possession==='home'?65:35,lineToGain:possession==='home'?70:30};
   const r=simulatePlay(m,attack,'zone',seed,{ratings});
   expect(()=>settle(m,r.result)).not.toThrow();
   const blocked=r.events.find(e=>e.kind==='kick-blocked');
   if(!blocked)continue;blocks++;
   expect(r.events.some(e=>e.kind==='kick-made')).toBe(false);
   const recovery=r.events.find(e=>e.kind==='kick-recovery'),returned=r.events.find(e=>e.kind==='return');
   if(returned){returns++;expect(recovery).toBeDefined();expect(returned.player).toBe(recovery!.player);expect(returned.tick).toBeGreaterThanOrEqual(recovery!.tick);expect(r.frames.at(-1)!.tick).toBeGreaterThan(returned.tick);}
   if(recovery){expect(recovery.tick).toBeGreaterThan(blocked.tick);expect(returned).toBeDefined();}
  }
  expect(blocks).toBeGreaterThan(0);expect(returns).toBeGreaterThan(0);
 },30000); // ~1.3 s locally; CI runners are several times slower than the 5 s default allows
 it('settles a kicking-side advance as ordinary fourth-down yardage, not an automatic first down',()=>{
  const m={...exhibitionStart(),down:4 as const,ball:55,lineToGain:60};
  expect(settle(m,{kind:'dead-ball',spot:58,elapsed:4}).outcome).toBe('turnover-on-downs');
  expect(settle(m,{kind:'dead-ball',spot:61,elapsed:4}).outcome).toBe('first-down');
  expect(settle(m,{kind:'turnover',spot:0,elapsed:4}).outcome).toBe('touchdown');
  expect(settle(m,{kind:'dead-ball',spot:0,elapsed:4}).outcome).toBe('safety');
 });
});

describe('realistic normal kickoff setup and returns',()=>{
 it('keeps the receiving team in a legal layered formation, with only two deep returners, in both directions',()=>{
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),d=direction(m.possession),goal=d===1?100:0;
   const a=simulatePlay(m,'kickoff','zone',0,{trackContacts:true}),b=simulatePlay(m,'kickoff','zone',4);
   expect(a.frames[0].players).toEqual(b.frames[0].players);
   const receiving=a.frames[0].players.filter(p=>p.team===receiver);
   expect(receiving).toHaveLength(11);
   expect(receiving.filter(p=>(goal-p.x)*d>=15)).toHaveLength(9);
   expect(receiving.filter(p=>(goal-p.x)*d>=0&&(goal-p.x)*d<15)).toHaveLength(2);
   expect(receiving.every(p=>(p.x-m.ball)*d>=10)).toBe(true);
   expect(a.frames[0].ball).toMatchObject({x:m.ball,holder:null,flight:false});
   const arriving=a.frames.find(f=>f.tick>=42)!;
   expect(arriving.players.filter(p=>p.team===receiver&&(goal-p.x)*d>=15).length).toBeGreaterThanOrEqual(7);
   expect(a.contacts?.some(c=>c.intensity===.45&&c.a.startsWith('D')&&c.b.startsWith('O'))).toBe(true);
  }
 });
 it('varies deep placement, produces returnable kicks more frequently than touchbacks, and retains the actual landing on touchbacks',()=>{
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),d=direction(m.possession),goal=d===1?100:0;
   let touchbacks=0,returns=0,caughtTouchbacks=0;
   for(let seed=0;seed<48;seed++){
    const r=simulatePlay(m,'kickoff','zone',seed),after=settle(m,r.result);
    expect(r.frames[0].players).toHaveLength(22);
    if(r.events.some(e=>e.kind==='return'))returns++;
    if(r.endReason==='touchback'){
     touchbacks++;
     const ball=r.frames.at(-1)!.ball;expect(after.outcome).toBe('touchback');
     expect(after.match.ball).toBe(goal-d*25);expect(after.match.possession).toBe(receiver);
     expect((ball.x-goal)*d).toBeGreaterThanOrEqual(-1.35);
     expect(ball.x).not.toBe(after.match.ball);
     if(r.events.some(e=>e.kind==='catch')){
      caughtTouchbacks++;
      const p=r.frames.at(-1)!.players.find(q=>q.id===ball.holder)!;
      expect(p.team).toBe(receiver);expect(ball.x).toBe(p.x);expect(ball.y).toBe(p.y);
     }
    }
   }
   expect(touchbacks).toBeGreaterThan(0);expect(returns).toBeGreaterThan(touchbacks*2);expect(caughtTouchbacks).toBeGreaterThan(0);
  }
 });
 it('permits a physical kicking-team recovery of a live untouched normal kickoff after ten yards',()=>{
  const ratings=Object.fromEntries(Array.from({length:22},(_,i)=>i<11?['O'+(i+1),{speed:98,acceleration:98,strength:i===0?20:85,skill:i===0?15:85}]:['D'+(i-10),{speed:1,acceleration:1,strength:10,skill:10}]));
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),d=direction(m.possession);
   const r=simulatePlay(m,'kickoff','zone',7,{ratings});
   expect(r.result.kind).toBe('kickoff');if(r.result.kind!=='kickoff')throw Error('wrong kickoff');
   expect(r.result.kickingRecovery).toBe(true);
   const loose=r.frames.find(f=>f.ball.loose)!;
   const recovery=r.events.find(e=>e.kind==='recovery')!;
   expect(loose).toBeDefined();expect(recovery.player?.startsWith('O')).toBe(true);expect(recovery.tick).toBeGreaterThan(loose.tick);
   expect(r.events.some(e=>e.kind==='fumble')).toBe(false);
   expect((r.result.spot-m.ball)*d).toBeGreaterThanOrEqual(10);
   expect(settle(m,r.result).match.possession).toBe(m.possession);
   const frame=r.frames.at(-1)!;const holder=frame.players.find(p=>p.id===frame.ball.holder)!;
   expect(holder.team).toBe(m.possession);expect(frame.ball.x).toBe(holder.x);
  }
 });
});
