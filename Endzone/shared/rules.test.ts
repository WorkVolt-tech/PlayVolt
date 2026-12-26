import {describe,it,expect} from 'vitest';
import {simulatePlay,availableAttacks,PAT_LINE} from './specialTeams';
import {availableDefenses} from './simulation';
import {openingDown} from './realism';
import type {Match} from './football';
// Step 92: the written rule set (docs/FOOTBALL_RULES.md) checked against what the simulator actually produces.
const situations:Record<string,Match>={
 'first and 10':openingDown(),
 'fourth down':{...openingDown(),down:4,ball:45,lineToGain:52},
 'goal line':{...openingDown(),ball:97,lineToGain:100},
 'try':{...openingDown(),phase:'try',ball:98,lineToGain:100},
};
const SEEDS=6;
function plays(m:Match){
 const out:{label:string;line:number;r:ReturnType<typeof simulatePlay>}[]=[];const goal=m.possession==='home'?100:0,dir=m.possession==='home'?1:-1;
 // The extra point is snapped from the 15 (NFL since 2015), not from the try's 2-yard line.
 for(const a of availableAttacks(m))for(const d of availableDefenses(m))for(let s=1;s<=SEEDS;s++)out.push({label:`${a}/${d}/${s}`,line:a==='extra-point'?goal-dir*PAT_LINE:m.ball,r:simulatePlay(m,a,d,s,{alignmentSeed:s})});
 return out;
}
describe('rule set: legal formations and eligible receivers (Step 92)',()=>{
 for(const [name,m] of Object.entries(situations))it(`${name}: 11 a side, 7+ offensive players on the line and 4 or fewer in the backfield at the snap; only eligible players catch unless a defender touched the ball`,()=>{
  const dir=m.possession==='home'?1:-1,bad:string[]=[];let catches=0;
  for(const {label,line,r} of plays(m)){
   const snap=r.events.find(e=>e.kind==='snap'||e.kind==='direct-snap')?.tick;
   if(snap===undefined)continue; // pre-snap whistles (false start, delay of game) have no snap
   const f=r.frames.find(q=>q.tick>=snap)??r.frames[0];
   const off=f.players.filter(p=>p.team===m.possession),def=f.players.filter(p=>p.team!==m.possession);
   const onLine=off.filter(p=>Math.abs(p.x-line)<=1.2).length;
   if(off.length!==11||def.length!==11)bad.push(`${label}: ${off.length}v${def.length}`);
   if(onLine<7||off.length-onLine>4)bad.push(`${label}: ${onLine} on the line`);
   if(off.some(p=>(p.x-line)*dir>1.2))bad.push(`${label}: offense beyond the line at the snap`);
   for(const [i,e] of r.events.entries()){
    if(e.kind!=='catch')continue;const p=r.frames[0].players.find(q=>q.id===e.player);
    if(!p||p.team!==m.possession)continue;catches++;
    const touched=r.events.slice(0,i).some(x=>x.kind==='deflection'&&r.frames[0].players.find(q=>q.id===x.player)?.team!==m.possession);
    if(!['WR','TE','RB','QB'].includes(p.role)&&!touched)bad.push(`${label}: ${p.role} ${p.id} caught an untouched pass`);
   }
  }
  expect(bad).toEqual([]);if(name==='first and 10')expect(catches).toBeGreaterThan(20);
 },240000);
});
