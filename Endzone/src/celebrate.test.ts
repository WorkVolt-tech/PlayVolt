// Step 132 (owner report 2026-12-29: "when a touchdown is scored, usually all players celebrate, some more than others";
// "when in a huddle, they are not facing the center").
import {describe,expect,it} from 'vitest';
import {simulatePlay} from '../shared/specialTeams';
import {createMatch,type Match} from '../shared/football';
import type {Frame,Replay} from '../shared/simulation';
import {initialPresentationFrame,presentationEnd,samplePresentationFrame} from './playback';
import {huddleFrame} from './continuity';
import {stageReplay} from './stageReplay';
import {describeField} from './fieldScene';
const goalLine=(possession:'home'|'away'):Match=>({...createMatch(),phase:'scrimmage',ball:possession==='home'?92:8,lineToGain:possession==='home'?100:0,down:1,possession,seconds:600});
const scores:{m:Match;raw:Replay;r:Replay}[]=[];
for(const side of ['home','away'] as const)for(const play of ['inside-run','short-pass'] as const)for(let seed=1;seed<60&&scores.length<(side==='home'?14:28);seed++){
 const m=goalLine(side);const raw=simulatePlay(m,play,'zone',seed);
 // (Since Step 137 an interception can be run back the whole way: that is the other side's touchdown.)
 if(raw.endReason==='touchdown'&&!raw.events.some(e=>e.kind==='interception'||e.kind==='fumble'))scores.push({m,raw,r:stageReplay(raw)});
}
describe('touchdown celebration (Step 132)',()=>{
 it('follows the replay without touching it, and everybody takes part',()=>{
  expect(scores.length).toBeGreaterThan(12);const ways=new Set<string>();
  for(const {m,raw,r} of scores){
   expect(r.frames.slice(0,raw.frames.length)).toEqual(raw.frames);expect(r.events).toBe(raw.events);expect(r.result).toBe(raw.result);
   const end=r.frames.at(-1)!,own=end.players.filter(p=>p.team===m.possession),other=end.players.filter(p=>p.team!==m.possession);
   expect(presentationEnd(r.frames,r.endReason)).toBe(end.tick);
   for(const p of own)expect(p.cheer?.kind,p.id).not.toBe('dejected');for(const p of own)expect(p.cheer,p.id).toBeTruthy();
   for(const p of other)expect(p.cheer?.kind).toBe('dejected');
   for(const p of own)ways.add(p.cheer!.kind);
   expect(new Set(own.map(p=>p.cheer!.kind)).size).toBeGreaterThan(1);
   const scorer=own.find(p=>p.id===raw.events.filter(e=>e.kind==='touchdown').at(-1)!.player)!;
   expect(m.possession==='home'?scorer.x:100-scorer.x).toBeGreaterThan(100);
   expect(own.filter(p=>p!==scorer&&Math.hypot(p.x-scorer.x,p.y-scorer.y)<6.5).length,'teammates around him').toBeGreaterThanOrEqual(4);
  }
  expect(ways.size).toBeGreaterThanOrEqual(5);
 });
 it('nobody jumps from one picture to the next or stands on somebody at the end',()=>{
  for(const {raw,r} of scores){
   const from=raw.frames.length-1;let before:Frame=r.frames[from];
   for(const f of r.frames.slice(from+1)){for(const p of f.players){const q=before.players.find(x=>x.id===p.id)!;expect(Math.hypot(p.x-q.x,p.y-q.y),`${p.id} at ${f.tick}`).toBeLessThan(1.35);}before=f;}
   const ps=r.frames.at(-1)!.players;for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)expect(Math.hypot(ps[i].x-ps[j].x,ps[i].y-ps[j].y)).toBeGreaterThan(1.2);
  }
 });
 it('is drawn: arms up and jumping, heads down on the other side',()=>{
  const {m,r}=scores[0],lifts=new Set<string>();
  for(let t=r.frames.at(-1)!.tick-20;t<r.frames.at(-1)!.tick;t++)for(const a of describeField(samplePresentationFrame(r.frames,t,r.events),m,true).athletes)if(a.kind==='upright'&&a.lift>.2)lifts.add(a.id);
  expect(lifts.size).toBeGreaterThanOrEqual(2);
 });
});
describe('huddle (Step 132)',()=>{
 it('the quarterback stands in the opening with his back to the line; everyone else leans in toward the middle',()=>{
  for(const side of ['home','away'] as const){
   const m={...goalLine(side),ball:50,lineToGain:side==='home'?60:40},h=huddleFrame(initialPresentationFrame(m),side),d=side==='home'?1:-1;
   const scene=describeField(h,m,true);
   for(const team of ['home','away'] as const){
    const ps=h.players.filter(p=>p.team===team),caller=ps.find(p=>p.role===(team===side?'QB':'LB')&&Math.abs(Math.cos(p.face!*Math.PI/180))>.999&&Math.abs(p.y-h.ball.y)<.01)!;
    expect(caller).toBeTruthy();const line=team===side?d:-d;expect(Math.cos(caller.face!*Math.PI/180)*line).toBeCloseTo(-1,5);
    for(const p of ps.filter(p=>p!==caller)){
     const a=scene.athletes.find(x=>x.id===p.id)!;expect(a.kind).toBe('upright');expect(a.art.head.x).toBeGreaterThan(.6);
     // He looks at the caller's side of the middle, never past him.
     const to=Math.atan2(caller.y-p.y,caller.x-p.x)-p.face!*Math.PI/180;expect(Math.cos(to)).toBeGreaterThan(.999);
    }
   }
  }
 });
});
