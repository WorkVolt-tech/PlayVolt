// Step 126 (owner report 2026-12-29: "the uniform colors, constantly changing while playing... sometimes it looks like
// my own players are tackling each other"). Two real Career games are played through the match screen's own logic
// (line-up, motion, replay, huddle). In every drawn frame each side wears one uniform, never the other side's; nobody
// changes sides; players only make contact with opponents; nobody loses his own look on the way to the huddle.
import {expect,it} from 'vitest';
import {createRegisteredCareerSession} from '../server/registeredCareerRoster';
import {advanceCareerSession,type CareerSession} from '../server/careerSession';
import {makeStartingRoster} from '../shared/coachRoster';
import {freshHealth} from '../shared/athleteHealth';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
import {availableDefenses,type Athlete,type Frame} from '../shared/simulation';
import {ballAtTheSnap,initialPresentationFrame,samplePresentationFrame} from './playback';
import {resetTarget} from './useResetTransition';
import {blendFrames,planReset,planShift,sampleReset} from './continuity';
import {describeField} from './fieldScene';
import type {Match,Team} from '../shared/football';

const id='20000000-0000-4000-8000-000000000001',home='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002';
const rows=(side:string,owner:string)=>makeStartingRoster().map((p,i)=>({id:id+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:Math.min(95,p.rating+(i%4)*10),contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
it('each side keeps one uniform, different from the opponent, through whole Career games',()=>{
 const worn:Record<Team,Set<string>>={home:new Set(),away:new Set()};let changedSides=0,ownContact=0,contacts=0,lostLook=0,plays=0,geared=0;
 for(const seed of [7,8]){
  let s:CareerSession=createRegisteredCareerSession({matchId:id,homeUser:home,awayUser:away,status:'locked',home:rows('home',home),away:rows('away',away)} as never,seed).session;
  let shown:Frame|null=null;
  const see=(f:Frame,m:Match)=>{
   for(const a of describeField(f,m,true).athletes)worn[a.team].add([a.art.gear.jersey,a.art.gear.helmet,a.art.gear.pants].join(' '));
   // Changed sides: he stands where an opponent stood a moment ago, and none of his own team was near.
   const near=(p:Pick<Athlete,'x'|'y'|'team'>,team:boolean,yards:number)=>shown!.players.some(q=>(q.team===p.team)===team&&Math.hypot(q.x-p.x,q.y-p.y)<yards);
   if(shown)for(const p of f.players)if(near(p,false,.8)&&!near(p,true,3))changedSides++;
   shown=f;
  };
  see(initialPresentationFrame(s.football),s.football);
  for(let n=1;n<220&&!['finished','overtime-pending'].includes(s.football.phase);n++){
   const m=s.football,legal=availableDefenses(m),want=chooseCoachDefense(m,n*31+seed);
   const r=advanceCareerSession(s,{round:n,requestId:'r'+n,attack:chooseCoachAttack(m,n*97+seed),defense:legal.includes(want)?want:legal[0]});
   s=r.session;plays++;const {replay,after}=r.receipt,frames=replay.frames,motion=replay.motion;
   for(const f of frames)for(const p of f.players){if(p.appearance?.jersey)geared++;const q=p.contactTarget&&f.players.find(x=>x.id===p.contactTarget);if(q){contacts++;if(q.team===p.team)ownContact++;}}
   const shift=planShift(shown!,ballAtTheSnap(motion?.[0]??frames[0]));
   if(shift)for(let t=0;t<=shift.duration;t+=.1)see(sampleReset(shift,t,0),m);
   if(motion)for(let i=0;i<motion.length-1;i++)see(blendFrames(motion[i],motion[i+1],.5),m);
   const end=frames.at(-1)!;for(let t=0;t<=end.tick;t++)see(samplePresentationFrame(frames,t,replay.events),m);
   const to=resetTarget(after,true,false);if(!to)continue;
   const plan=planReset(end,to.frame,{huddle:false});
   for(let t=0;t<=plan.duration+.1;t+=.1){const f=sampleReset(plan,t,0);see(f,after.match);lostLook+=f.players.filter(p=>!p.appearance).length;}
  }
 }
 expect(plays).toBeGreaterThan(80);expect(geared,'the players do own jerseys of other colours').toBeGreaterThan(1000);expect(contacts).toBeGreaterThan(1000);
 expect({home:[...worn.home],away:[...worn.away]}).toEqual({home:[expect.any(String)],away:[expect.any(String)]});
 const h=[...worn.home][0].split(' '),a=[...worn.away][0].split(' ');
 expect(h[0]).not.toBe(a[0]);expect(h[1]).not.toBe(a[1]);
 expect({changedSides,ownContact,lostLook}).toEqual({changedSides:0,ownContact:0,lostLook:0});
},60000);
