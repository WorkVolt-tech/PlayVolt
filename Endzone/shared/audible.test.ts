// Step 117: QB audibles — a called run checked to a short pass against a stacked box.
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {simulatePlay,audibleCheck,audibleChance,type Attack} from './specialTeams';
import {openRoom,choosePlay} from './matchRoom';
import {settleLockedPlay} from '../server/exhibition';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
import {aiCareerRoster} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
const seeds=(n:number)=>Array.from({length:n},(_,i)=>i+1);
const gain=(r:ReturnType<typeof simulatePlay>)=>{const x=r.result as {kind:string;spot?:number};return x.kind==='dead-ball'?Math.min(100,x.spot!)-opening.ball:x.kind==='incomplete'?0:null;};
describe('QB audibles',()=>{
 it('checks a run to a short pass only against a stacked box, by QB skill',()=>{
  const rate=(attack:Attack,defense:'blitz'|'run-contain'|'zone'|'man'|'deep-coverage',skill?:number)=>seeds(400).filter(s=>audibleCheck(opening,attack,defense,s,skill)).length/400;
  expect(rate('inside-run','blitz')).toBeCloseTo(audibleChance(75),1);   // ~55% for a 75 QB
  expect(rate('counter-run','run-contain',95)).toBeGreaterThan(rate('counter-run','run-contain',50));
  expect(rate('inside-run','blitz',10)).toBeGreaterThan(.08);            // floor 15%
  for(const d of ['zone','man','deep-coverage'] as const)expect(rate('inside-run',d)).toBe(0);
  for(const a of ['short-pass','play-action','read-option','jet-sweep'] as Attack[])expect(rate(a,'blitz'),a).toBe(0);
  expect(audibleCheck({...opening,phase:'try'} as Match,'inside-run','blitz',1)).toBeNull();
  expect(audibleChance(50)).toBeCloseTo(.35);expect(audibleChance(100)).toBeCloseTo(.75);expect(audibleChance(200)).toBe(.8);expect(audibleChance(0)).toBe(.15);
 });
 it('runs the short pass, says so, and leaves everything else untouched',()=>{
  const seed=seeds(50).find(s=>audibleCheck(opening,'inside-run','blitz',s))!;
  const a=simulatePlay(opening,'inside-run','blitz',seed,{audibles:true});
  expect(a.audible).toEqual({from:'inside-run',to:'short-pass'});
  expect(a.events[0].kind).toBe('audible');
  const {audible:_a,events:e1,...restA}=a,{events:e2,...restP}=simulatePlay(opening,'short-pass','blitz',seed);
  expect(restA).toEqual(restP);expect(e1.slice(1)).toEqual(e2);
  const none=seeds(50).find(s=>!audibleCheck(opening,'inside-run','blitz',s))!;
  expect(simulatePlay(opening,'inside-run','blitz',none,{audibles:true})).toEqual(simulatePlay(opening,'inside-run','blitz',none));
  expect(simulatePlay(opening,'inside-run','blitz',seed)).not.toHaveProperty('audible'); // off unless asked (harness, goldens)
 });
 it('gains yards against the blitz (5 × 80 plays)',()=>{
  let on=0,off=0,n=0;for(const s of seeds(400)){const a=gain(simulatePlay(opening,'inside-run','blitz',s,{audibles:true,alignmentSeed:s})),b=gain(simulatePlay(opening,'inside-run','blitz',s,{alignmentSeed:s}));if(a===null||b===null)continue;on+=a;off+=b;n++;}
  expect(on/n).toBeGreaterThan(off/n+.8);
 },60000);
 it('rooms and Career: on by default, the offensive coach can turn it off',()=>{
  const seed=seeds(50).find(s=>audibleCheck(opening,'inside-run','blitz',s))!;
  const room=openRoom({offense:'o',defense:'d'},1000,20000);
  expect(()=>choosePlay(room,'d',{round:1,requestId:'x',play:'blitz',audibles:false},1001)).toThrow('INVALID_AUDIBLES');
  const lock=(audibles?:boolean)=>choosePlay(choosePlay(room,'o',{round:1,requestId:'a',play:'inside-run',...(audibles===undefined?{}:{audibles})},1001),'d',{round:1,requestId:'b',play:'blitz'},1002);
  expect(settleLockedPlay(lock(),seed,opening).replay.audible?.to).toBe('short-pass');
  expect(settleLockedPlay(lock(false),seed,opening).replay.audible).toBeUndefined();
  const o=choosePlay(room,'o',{round:1,requestId:'a',play:'inside-run',audibles:false},1001);
  expect(()=>choosePlay(o,'o',{round:1,requestId:'a',play:'inside-run'},1002)).toThrow('REQUEST_CONFLICT');
  const rosters={home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())};
  const s1=advanceCareerSession(createCareerSession('aud',7,rosters),{round:1,requestId:'k',attack:'kickoff',defense:'zone'}).session;
  const intent={round:2,requestId:'p',attack:'inside-run',defense:'blitz'} as const;
  // The session draws the play's seed itself; over a few sessions at least one checks out, and "off" never does.
  let checked=false;for(let k=0;k<20&&!checked;k++){const s=advanceCareerSession(createCareerSession('aud'+k,k,rosters),{round:1,requestId:'k',attack:'kickoff',defense:'zone'}).session;checked=!!advanceCareerSession(s,{...intent}).receipt.replay.audible;}
  expect(checked).toBe(true);
  expect(advanceCareerSession(s1,{...intent,audibles:false}).receipt.replay.audible).toBeUndefined();
  const a=advanceCareerSession(s1,{...intent,audibles:false});
  expect(()=>advanceCareerSession(a.session,{...intent})).toThrow('REQUEST_CONFLICT');
 });
});
