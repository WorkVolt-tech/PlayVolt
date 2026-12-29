// Step 127 (owner report 2026-12-29: "the players were nowhere near my player and he still got tackled... I'd like for
// the player to actually reach and tackle"): in whole Career games, kick returns included, a carrier goes down only when
// the tackler is on him, and nobody is moved faster than a man can lunge to get there.
import {expect,it} from 'vitest';
import {createRegisteredCareerSession} from './registeredCareerRoster';
import {advanceCareerSession,type CareerSession} from './careerSession';
import {makeStartingRoster} from '../shared/coachRoster';
import {freshHealth} from '../shared/athleteHealth';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
import {availableDefenses,type Athlete} from '../shared/simulation';
const id='20000000-0000-4000-8000-000000000001',home='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002';
const rows=(side:string,owner:string)=>makeStartingRoster().map((p,i)=>({id:id+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:Math.min(95,p.rating+(i%4)*10),contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
type Seen=Omit<Athlete,'rating'>;const apart=(a:Seen,b:Seen)=>Math.hypot(a.x-b.x,a.y-b.y);
it('a tackler reaches the ball carrier before he goes down',()=>{
 const far:string[]=[],rush:string[]=[];let tackles=0,dives=0,returns=0;
 for(let g=0;g<8;g++){
  let s:CareerSession=createRegisteredCareerSession({matchId:id,homeUser:home,awayUser:away,status:'locked',home:rows('home',home),away:rows('away',away)} as never,g+7).session;
  for(let n=1;n<220&&!['finished','overtime-pending'].includes(s.football.phase);n++){
   const m=s.football,legal=availableDefenses(m),want=chooseCoachDefense(m,n*31+g);
   const r=advanceCareerSession(s,{round:n,requestId:'r'+n,attack:chooseCoachAttack(m,n*97+g),defense:legal.includes(want)?want:legal[0]});s=r.session;
   const frames=r.receipt.replay.frames,kick=r.receipt.replay.events.some(e=>e.kind==='return');
   for(let i=0;i<frames.length;i++)for(const c of frames[i].players){
    if(c.contactPose!=='down'||!c.contactTarget||c.movePose==='forward-dive'||i&&frames[i-1].players.find(p=>p.id===c.id)?.contactPose==='down')continue;
    const q=frames[i].players.find(p=>p.id===c.contactTarget)!;tackles++;if(q.contactPose==='dive')dives++;if(kick)returns++;
    if(apart(c,q)>1.3)far.push(`game ${g} play ${n}: ${apart(c,q).toFixed(2)} yd (${q.contactPose})`);
    const prev=frames[i-1];if(prev)for(const p of [c,q]){const o=prev.players.find(x=>x.id===p.id)!,yards=apart(p,o)/(frames[i].tick-prev.tick);if(yards>1.6)rush.push(`game ${g} play ${n}: ${p.id} ${yards.toFixed(2)} yd in 0.1 s`);}
   }
  }
 }
 expect(tackles).toBeGreaterThan(250);expect(dives).toBeGreaterThan(80);expect(returns).toBeGreaterThan(10);
 expect({far,rush}).toEqual({far:[],rush:[]});
},60000);
