// Step 133: the box score adds up, over whole matches played from a real database snapshot.
import {describe,expect,it} from 'vitest';
// @ts-expect-error node built-in, only in tests
import {readFileSync} from 'node:fs';
import {createRegisteredCareerSession} from './registeredCareerRoster';
import {advanceCareerSession,type CareerSession} from './careerSession';
import {matchReport,impact,type PlayerStats} from '../shared/boxScore';
import {availableAttacks} from '../shared/specialTeams';
import {availableDefenses} from '../shared/simulation';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
const snapshot=JSON.parse(readFileSync(new URL('./fixtures/cpu-snapshot.json',import.meta.url),'utf8'));
function play(seed:number):CareerSession{
 let {session:s}=createRegisteredCareerSession(snapshot,seed);
 for(let i=1;i<400&&s.football.phase!=='finished'&&s.football.phase!=='overtime-pending';i++){
  const attack=chooseCoachAttack(s.football,seed*1000+i,{},availableAttacks(s.football)),wanted=chooseCoachDefense(s.football,seed*77+i,{}),legal=availableDefenses(s.football);
  s=advanceCareerSession(s,{round:i,requestId:'r'+i,attack,defense:(legal as readonly string[]).includes(wanted)?wanted:legal[0]}).session;
 }
 return s;
}
describe('box score (Step 133)',()=>{
 const games=Array.from({length:12},(_,i)=>play(i+1));
 it('scoring lines end on the final score and players add up to their team',()=>{
  for(const s of games){
   const b=s.box!,sum=(team:string,k:keyof PlayerStats)=>Object.values(b.players).filter(p=>p.team===team).reduce((n,p)=>n+(p[k]??0),0);
   for(const team of ['home','away'] as const){
    const t=b.teams[team],other=b.teams[team==='home'?'away':'home'];
    expect(b.scoring.filter(x=>x.team===team).reduce((n,x)=>n+x.points,0)).toBe(s.football.score[team]);
    expect(sum(team,'attempts')).toBe(t.attempts);expect(sum(team,'completions')).toBe(t.completions);expect(sum(team,'catches')).toBe(t.completions);expect(sum(team,'rushes')).toBe(t.rushes);expect(sum(team,'rushYards')).toBe(t.rushYards);
    expect(sum(team,'receivingYards')).toBe(sum(team,'passYards'));expect(sum(team,'sacks')).toBe(t.sacks);
    expect(t.plays).toBe(t.attempts+t.rushes+other.sacks);expect(t.completions).toBeLessThanOrEqual(t.attempts);expect(t.thirdDownsMade).toBeLessThanOrEqual(t.thirdDowns);
    expect(t.plays).toBeGreaterThan(5);expect(sum(team,'tackles')).toBeGreaterThan(3);
   }
   const last=b.scoring.at(-1);if(last)expect({home:last.home,away:last.away}).toEqual(s.football.score);
   for(const x of b.scoring.filter(x=>x.kind!=='safety'))expect(x.athleteId,x.kind).toBeTruthy();
  }
 },60000);
 it('the report names people, never IDs, and the star is on the winning side',()=>{
  for(const s of games){
   const {home,away}=s.football.score,winner=home===away?null:home>away?'home' as const:'away' as const,r=matchReport(s.box!,s.career.rosters,winner),text=JSON.stringify(r);
   for(const p of [...s.career.rosters.home,...s.career.rosters.away])expect(text).not.toContain(p.id);
   if(winner)expect(r.star!.team).toBe(winner);expect(impact(r.star!)).toBeGreaterThan(0);
   expect(['QB','RB','WR']).toContain(r.leaders.home.passing?.position);// a back or receiver can lead with one long halfback or double pass
  }
 },60000);
 it('a match that started before Step 133 simply has no report',()=>{
  const {session}=createRegisteredCareerSession(snapshot,5);const {box:_box,...old}=session;
  expect(advanceCareerSession(old,{round:1,requestId:'a',attack:availableAttacks(old.football)[0],defense:availableDefenses(old.football)[0]}).session.box).toBeUndefined();
 });
});
