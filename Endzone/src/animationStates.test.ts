/**
 * Step 96 (P03): every animation state named in the checklist is reached by real replays and drawn as that state.
 * States are found in simulated plays (no hand-made frames), then the scene description is checked mid-action.
 */
import {describe,expect,it} from 'vitest';
import {simulatePlay,availableAttacks,type Attack} from '../shared/specialTeams';
import {availableDefenses,type Replay,type SimEvent} from '../shared/simulation';
import {createMatch,type Match} from '../shared/football';
import {openingDown} from '../shared/realism';
import {CELEBRATION_TICKS,presentationEnd,samplePresentationFrame} from './playback';
import {describeField,type AthleteSpec} from './fieldScene';

const situations:Match[]=[openingDown(),{...openingDown(),down:4,ball:40,lineToGain:48},{...createMatch(),phase:'kickoff'},{...openingDown(),down:4,ball:70,lineToGain:80}];
type Found={m:Match;r:Replay;e?:SimEvent;attack:Attack};
/** First replay (in a fixed search order) with an event of this kind, or meeting `test`. */
function find(kind:string|null,test?:(r:Replay,attack:Attack)=>boolean):Found{
 for(let s=1;s<=60;s++)for(const m of situations)for(const attack of availableAttacks(m))for(const d of availableDefenses(m).slice(0,2)){
  const r=simulatePlay(m,attack,d,s*31+attack.length*7+d.length,{alignmentSeed:s});
  const e=kind?r.events.find(x=>x.kind===kind&&x.player):undefined;
  if((kind?e:true)&&(!test||test(r,attack)))return {m,r,e,attack};
 }
 throw new Error(`no replay with ${kind}`);
}
const at=(f:Found,tick:number,id:string)=>describeField(samplePresentationFrame(f.r.frames,tick,f.r.events),f.m,false).athletes.find(a=>a.id===id)!;
const spread=(xs:number[])=>Math.max(...xs)-Math.min(...xs);
const turnDiff=(a:number,b:number)=>{const d=((a-b)%360+540)%360-180;return Math.abs(d);};

describe('animation states (Step 96)',()=>{
 it('juke: the carrier sways side to side during the move',()=>{
  const f=find('juke',r=>r.events.some(e=>e.kind==='juke'&&e.moveSucceeded)),e=f.r.events.find(x=>x.kind==='juke'&&x.moveSucceeded)!;
  const rot=[0,1,2,3,4,5].map(k=>at(f,e.tick+k,e.player!).rotate);
  expect(Math.max(...rot.slice(1).map(r=>turnDiff(r,rot[0])))).toBeGreaterThan(10);
 },60000);
 it('spin: the carrier turns most of a full circle',()=>{
  const f=find('spin',r=>{const e=r.events.find(e=>e.kind==='spin'&&e.moveSucceeded);return !!e&&r.frames.at(-1)!.tick>=e.tick+6;}),e=f.r.events.find(x=>x.kind==='spin'&&x.moveSucceeded)!;
  const rot=[0,1,2,3,4,5].map(k=>at(f,e.tick+k,e.player!).rotate);
  expect(spread(rot)).toBeGreaterThan(200);
 },60000);
 it('stiff arm: the free arm is fully extended at the tackler',()=>{
  const f=find('stiff-arm',r=>r.events.some(e=>e.kind==='stiff-arm'&&e.moveSucceeded)),e=f.r.events.find(x=>x.kind==='stiff-arm'&&x.moveSucceeded)!;
  const a=at(f,e.tick+1,e.player!);expect(a.kind).toBe('upright');expect(a.art.arms[0].hand.x).toBeGreaterThan(1.7);
 },60000);
 it('hurdle: the carrier leaves the ground, drawn larger and squashed',()=>{
  const f=find('hurdle',r=>r.events.some(e=>e.kind==='hurdle'&&e.moveSucceeded)),e=f.r.events.find(x=>x.kind==='hurdle'&&x.moveSucceeded)!;
  const a=at(f,e.tick+2,e.player!) as Extract<AthleteSpec,{kind:'upright'}>;expect(a.lift).toBeGreaterThan(.2);expect(a.scale).toBe('1.12 .9');
 },60000);
 it('truck: the carrier lowers his shoulder into the tackler',()=>{
  const f=find('truck',r=>r.events.some(e=>e.kind==='truck'&&e.moveSucceeded)),e=f.r.events.find(x=>x.kind==='truck'&&x.moveSucceeded)!;
  const rot=[0,1,2,3].map(k=>at(f,e.tick+k,e.player!).rotate);expect(spread(rot)).toBeGreaterThan(5);
 },120000);
 it('fumble and recovery: a loose ball is marked, the recoverer reaches for it',()=>{
  const f=find('fumble',r=>r.events.some(e=>e.kind==='recovery'));
  const loose=f.r.frames.find(fr=>fr.ball.loose)!;
  expect(describeField(samplePresentationFrame(f.r.frames,loose.tick,f.r.events),f.m,false).ball.loose).toBeTruthy();
  const rec=f.r.frames.find(fr=>fr.players.some(p=>p.ballPose==='recover'&&fr.tick<(p.ballPoseUntil??0)))!;
  const id=rec.players.find(p=>p.ballPose==='recover')!.id,a=at(f,rec.tick,id);
  expect(a.art.handOpen).toBe(true);for(const arm of a.art.arms)expect(arm.hand.x).toBeGreaterThan(1.2);
 },60000);
 it('kick and punt: the kicking leg swings through the ball',()=>{
  for(const kind of ['kickoff','punt'] as const){
   const f=find(null,(r,attack)=>attack===kind),fr=f.r.frames.find(x=>x.players.some(p=>p.ballPose==='kick'&&x.tick<(p.ballPoseUntil??0)))!;
   const a=at(f,fr.tick,fr.players.find(p=>p.ballPose==='kick')!.id);
   expect(Math.max(...a.art.legs.map(l=>l.foot.x))).toBeGreaterThan(1.2);
  }
 },60000);
 it('touchdown celebration: the scorer hops with both arms up, in place, before the reset',()=>{
  const f=find('touchdown',r=>r.endReason==='touchdown'&&!r.frames.at(-1)!.players.find(p=>p.id===r.frames.at(-1)!.ball.holder)?.contactPose);
  const last=f.r.frames.at(-1)!,id=last.ball.holder!;
  expect(presentationEnd(f.r.frames,f.r.endReason)).toBe(last.tick+CELEBRATION_TICKS);
  const hop=at(f,last.tick+CELEBRATION_TICKS/4,id) as Extract<AthleteSpec,{kind:'upright'}>;
  expect(hop.lift).toBeGreaterThan(.25);for(const arm of hop.art.arms)expect(Math.abs(arm.hand.y)).toBeGreaterThan(.9);
  expect(hop.ball).toBeTruthy();
  // Presentation only: everyone stays where the replay ended, the ball stays with the scorer.
  const fr=samplePresentationFrame(f.r.frames,last.tick+CELEBRATION_TICKS,f.r.events);
  expect(fr.ball.holder).toBe(id);for(const p of fr.players){const q=last.players.find(x=>x.id===p.id)!;expect([p.x,p.y]).toEqual([q.x,q.y]);}
  expect((at(f,last.tick+CELEBRATION_TICKS,id) as Extract<AthleteSpec,{kind:'upright'}>).lift).toBeLessThan(.01);
 },60000);
 it('no celebration without a touchdown',()=>{
  const f=find(null,r=>r.endReason==='tackle');
  expect(samplePresentationFrame(f.r.frames,f.r.frames.at(-1)!.tick+3,f.r.events).celebration).toBeUndefined();
 },60000);
});
