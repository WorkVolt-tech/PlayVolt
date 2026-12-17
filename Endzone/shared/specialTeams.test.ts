import {describe,it,expect} from 'vitest';
import {createMatch,settle} from './football';
import {exhibitionStart} from './exhibitionScenario';
import {simulatePlay,availableAttacks,kickBlockChance} from './specialTeams';
import {formation} from './simulation';
describe('special teams',()=>{
 it('runs deterministic kickoffs and advances receiving possession',()=>{
  const m=createMatch(),a=simulatePlay(m,'kickoff','zone',42),b=simulatePlay(m,'kickoff','zone',42);
  expect(a).toEqual(b);expect(a.frames[0].players).toHaveLength(22);expect(a.events.some(e=>e.kind==='kick')).toBe(true);
  expect(settle(m,a.result).match.possession).toBe('home');
 });
 it('allows punt and field goal only on fourth down',()=>{
  const m={...exhibitionStart(),down:4 as const,ball:65};
  expect(availableAttacks(m)).toContain('punt');
  for(const attack of ['punt','field-goal'] as const){const r=simulatePlay(m,attack,'zone',7);expect(()=>settle(m,r.result)).not.toThrow();}
  expect(()=>simulatePlay(exhibitionStart(),'punt','zone',7)).toThrow('INVALID_PLAY');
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
     expect(r.events.some(e=>e.kind==='fumble')).toBe(false);
     if(attack==='extra-point')expect(r.result).toEqual({kind:'try',points:0});
    }
   }
  }
 });
});
