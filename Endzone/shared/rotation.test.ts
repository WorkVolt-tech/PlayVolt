// Step 103: fatigue rotation, sideline recovery and snap sharing in Career matches.
import {describe,it,expect} from 'vitest';
import {createMatch,settle} from './football';
import {aiCareerRoster,newCareerState,resolveCareerPlay,chooseCareerLineup,sidelineRecovery,type CareerRoster} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {restBetweenPlays} from './athleteHealth';
import {supportStamina} from './careerScrimmage';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
import {chooseCoachAttack,chooseCoachDefense} from './coachPlayAI';
import {availableAttacks} from './specialTeams';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match; // home offense
const rosters=():CareerRoster=>({home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
const find=(r:CareerRoster,pos:string,depth:number)=>r.home.find(p=>p.position===pos&&p.depth===depth)!;
const on=(lineup:ReturnType<typeof chooseCareerLineup>,id:string)=>lineup.some(p=>p.athleteId===id);
describe('Step 103 rotation',()=>{
 it('sideline players recover faster than the huddle rest, more with a better trainer',()=>{
  expect(sidelineRecovery(1)).toBe(1.5);expect(sidelineRecovery(20)).toBeCloseTo(2.45);
  const run=(trainerLevel:number)=>{
   const s=newCareerState(rosters()),r=s.rosters;const backup=find(r,'OL',7),starter=find(r,'OL',1);backup.health.fatigue=50;starter.health.fatigue=20;
   s.support={home:{medicalLevel:1,trainerLevel},away:{medicalLevel:1,trainerLevel:1}};
   const out=resolveCareerPlay(opening,s,{attack:'inside-run',defense:'zone',seed:9},1).state.rosters.home;
   return {bench:50-out.find(p=>p.id===backup.id)!.health.fatigue,huddle:50-restBetweenPlays({...backup.health},supportStamina(backup.stamina,s.support.home),25).fatigue,field:out.find(p=>p.id===starter.id)!.health.fatigue};
  };
  const basic=run(1),pro=run(20);
  expect(basic.bench).toBeGreaterThan(basic.huddle*1.5); // more than the 25 s huddle rest alone
  expect(pro.bench).toBeGreaterThan(basic.bench);
  expect(basic.field).toBeGreaterThan(20-2.6); // on the field: huddle rest only, then the play's own fatigue
 });
 it('a tired back sits until recovered; no backup or a quarterback means no rotation',()=>{
  let s=newCareerState(rosters());const rb1=find(s.rosters,'RB',1),rb2=find(s.rosters,'RB',2);rb1.health.fatigue=40;
  const first=resolveCareerPlay(opening,s,{attack:'inside-run',defense:'zone',seed:3},1);
  expect(on(first.replay.lineup,rb1.id)).toBe(false);expect(on(first.replay.lineup,rb2.id)).toBe(true);
  s=first.state;const flagged=s.rosters.home.find(p=>p.id===rb1.id)!;expect(flagged.resting).toBe(true);
  // Below the 30 that took him out but still above the return threshold (12): he stays out while the backup is fresher.
  flagged.health.fatigue=20;s.rosters.home.find(p=>p.id===rb2.id)!.health.fatigue=8;
  expect(on(chooseCareerLineup(opening,s.rosters,'inside-run'),rb1.id)).toBe(false);
  // Once the backup is as tired as he is, the starter goes back in.
  s.rosters.home.find(p=>p.id===rb2.id)!.health.fatigue=15;
  expect(on(chooseCareerLineup(opening,s.rosters,'inside-run'),rb1.id)).toBe(true);
  flagged.health.fatigue=5;s.rosters.home.find(p=>p.id===rb2.id)!.snaps=0;
  expect(on(chooseCareerLineup(opening,s.rosters,'inside-run'),rb1.id)).toBe(true);
  // Defensive line: four on the roster, four on the field — exhausted or not, they play (no spare to rotate).
  const t=rosters();for(const p of t.away.filter(p=>p.position==='DL'))p.health.fatigue=95;
  expect(t.away.filter(p=>p.position==='DL').every(p=>on(chooseCareerLineup(opening,t,'inside-run'),p.id))).toBe(true);
  // Quarterback: worn-down threshold 50 for fatigue, and he shares snaps with the backup like every position.
  const qb1=find(t,'QB',1),qb2=find(t,'QB',2);qb1.health.fatigue=45;qb2.health.fatigue=40;
  expect(on(chooseCareerLineup(opening,t,'inside-run'),qb1.id)).toBe(true);
  qb1.snaps=30;qb2.snaps=0;qb2.health.fatigue=0;expect(on(chooseCareerLineup(opening,t,'inside-run'),qb2.id)).toBe(true);
  qb1.snaps=2;qb1.health.fatigue=55;expect(on(chooseCareerLineup(opening,t,'inside-run'),qb2.id)).toBe(true);
  // A 3rd quarterback: the backup with the fewest snaps comes in.
  t.home.push({...structuredClone(qb2),id:'h:qb3',depth:3,snaps:0});qb1.health.fatigue=0;qb1.snaps=30;qb2.snaps=5;
  expect(on(chooseCareerLineup(opening,t,'inside-run'),'h:qb3')).toBe(true);
  t.home.splice(t.home.findIndex(p=>p.id==='h:qb3'),1);
  // Kicker: with a second kicker signed, a worn-down kicker sits on a field goal; with one, he always kicks.
  const k1=find(t,'K',1);k1.health.fatigue=60;
  const kicks=(r:CareerRoster)=>chooseCareerLineup({...opening,down:4},r,'field-goal').find(p=>p.slot==='O1')!.athleteId;
  expect(kicks(t)).toBe(k1.id);
  t.home.push({...structuredClone(k1),id:'h:k2',depth:2,health:{...k1.health,fatigue:0}});
  expect(kicks(t)).toBe('h:k2');
 });
 it('backups share snaps (about 1 in 4) at rotating positions, for one play at a time',()=>{
  const s=newCareerState(rosters()),r=s.rosters;const rb1=find(r,'RB',1),rb2=find(r,'RB',2);rb1.snaps=9;rb2.snaps=2;
  const a=resolveCareerPlay(opening,s,{attack:'inside-run',defense:'zone',seed:4},1);
  expect(on(a.replay.lineup,rb2.id)).toBe(true);expect(a.state.rosters.home.find(p=>p.id===rb1.id)!.resting).toBeUndefined();
  expect(a.state.rosters.home.find(p=>p.id===rb2.id)!.snaps).toBe(3);
  rb1.snaps=8;expect(on(chooseCareerLineup(opening,r,'inside-run'),rb1.id)).toBe(true);
 });
 it('over full matches, backups at rotating positions get real snaps and the result is deterministic',()=>{
  const share:Record<string,[number,number]>={};
  const play=(g:number)=>{
   let s=createCareerSession('rot'+g,500+g,rosters());
   for(let round=1;round<400&&availableAttacks(s.football).length;round++){
    const m=s.football,seed=round*7919+g;
    s=advanceCareerSession(s,{round,requestId:'r'+round,attack:chooseCoachAttack(m,seed,{},availableAttacks(m)),defense:chooseCoachDefense(m,seed^5)}).session;
    if(s.football.phase==='finished'||s.football.phase==='overtime-pending')break;
   }
   return s;
  };
  for(let g=0;g<4;g++){const s=play(g);for(const pos of ['RB','TE'])for(const p of s.career.rosters.home.filter(p=>p.position===pos&&p.depth<=2)){const x=share[pos]??=[0,0];x[p.depth-1]+=p.snaps??0;}}
  for(const pos of ['RB','TE']){const [a,b]=share[pos]!;expect(b/(a+b),pos).toBeGreaterThan(.15);expect(b/(a+b),pos).toBeLessThan(.45);}
  expect(play(7).career.rosters.home.map(p=>p.snaps)).toEqual(play(7).career.rosters.home.map(p=>p.snaps));
 },120000);
});
