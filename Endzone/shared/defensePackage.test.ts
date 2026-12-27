// Step 101 (P06): defensive personnel packages — base 4-3, nickel and dime by situation.
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {defensePackage,formation,snapFormation,type DefensePackage} from './simulation';
import {simulatePlay,type Attack} from './specialTeams';
import {aiCareerRoster,chooseCareerLineup} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match; // home 1st & 10 at its 25, going up the field
const at=(down:Match['down'],ball:number,toGo:number,extra:Partial<Match>={}):Match=>({...opening,down,ball,lineToGain:ball+toGo,...extra});
const defenders=(m:Match,pkg?:DefensePackage)=>formation(m,undefined,pkg).slice(11);
describe('defensive personnel packages',()=>{
 it('substitutes by down, distance and field position',()=>{
  const cases:[Match,DefensePackage][]=[
   [at(1,25,10),'base'],[at(2,25,7),'base'],[at(2,25,8),'nickel'],[at(3,25,3),'base'],[at(3,25,4),'nickel'],[at(3,25,7),'nickel'],
   [at(3,25,8),'dime'],[at(3,25,15),'dime'],[at(1,25,15),'nickel'],[at(2,25,20),'nickel'],
   [at(3,25,2),'base'],[at(4,25,12),'base'],[at(3,96,4),'base'],[at(3,94,6),'nickel'],
   [at(1,25,10,{phase:'try'}),'base'],
  ];
  for(const [m,pkg] of cases)expect(defensePackage(m),`down ${m.down}, ball ${m.ball}, line ${m.lineToGain}, ${m.phase}`).toBe(pkg);
  // Mirrored for the away offense (going down the field): same down and distance, same package.
  const away=(m:Match):Match=>({...m,possession:'away',ball:100-m.ball,lineToGain:100-m.lineToGain});
  for(const [m,pkg] of cases)expect(defensePackage(away(m))).toBe(pkg);
 });
 it('lines up the personnel of each package: a corner for a linebacker, then a safety for another',()=>{
  const roles=(pkg:DefensePackage)=>defenders(at(3,25,8),pkg).map(p=>p.role).join(' ');
  expect(roles('base')).toBe('DL DL DL DL LB LB LB CB CB S S');
  expect(roles('nickel')).toBe('DL DL DL DL CB LB LB CB CB S S');
  expect(roles('dime')).toBe('DL DL DL DL CB LB S CB CB S S');
  for(const pkg of ['base','nickel','dime'] as const){
   const all=formation(at(3,25,8),undefined,pkg);expect(all).toHaveLength(22);expect(new Set(all.map(p=>p.id)).size).toBe(22);
   expect(all.slice(11).every(p=>(p.x-25)>=.8)).toBe(true); // all defenders on their side of the ball
  }
  // The nickel corner sets up over the slot receiver (O10).
  const m=at(3,25,5),slot=formation(m).find(p=>p.id==='O10')!,nickel=formation(m).find(p=>p.id==='D5')!;
  expect(Math.abs(nickel.y-slot.y)).toBeLessThan(.5);
  // The presentation lines up in the same package (the reset walks the substitutes into place).
  expect(snapFormation(at(3,25,8)).slice(11).map(p=>p.role)).toEqual(defenders(at(3,25,8),'dime').map(p=>p.role));
 });
 it('defaults to the situation; an explicit package overrides it in the simulation',()=>{
  const m=at(3,25,8),auto=simulatePlay(m,'short-pass','zone',7),base=simulatePlay(m,'short-pass','zone',7,{defensePackage:'base'});
  expect(auto.frames[0].players.find(p=>p.id==='D7')!.role).toBe('S');
  expect(base.frames[0].players.find(p=>p.id==='D7')!.role).toBe('LB');
  expect(simulatePlay(m,'short-pass','zone',7,{defensePackage:'dime'})).toEqual(auto);
  // 1st & 10 is base: the realism harness and the golden replays are unchanged.
  expect(simulatePlay(at(1,25,10),'inside-run','man',3)).toEqual(simulatePlay(at(1,25,10),'inside-run','man',3,{defensePackage:'base'}));
 });
 it('the dime takes yards away from passes on 3rd & long, at the cost of its run defense',{timeout:60000},()=>{
  const m=at(3,35,8),defs=['zone','man','blitz','run-contain','deep-coverage'] as const;
  const yards=(plays:Attack[],pkg:DefensePackage,seeds=120)=>{let sum=0,n=0;
   for(const play of plays)for(const def of defs)for(let seed=1;seed<=seeds;seed++){
    const r=simulatePlay(m,play,def,seed,{alignmentSeed:seed,defensePackage:pkg}).result as {kind:string;spot?:number};
    if(r.kind==='dead-ball'){sum+=Math.min(100,r.spot!)-m.ball;n++;}else if(r.kind==='incomplete'||r.kind==='turnover')n++;
   }
   return sum/n;};
  const pass=['short-pass','play-action'] as Attack[],run=['inside-run','read-option'] as Attack[];
  expect(yards(pass,'dime')).toBeLessThan(yards(pass,'base')-.3);
  expect(yards(run,'dime')).toBeGreaterThan(yards(run,'base'));
 });
 it('career lineups substitute the third corner, and a missing sixth back falls on the extra slot, not a deep safety',()=>{
  const rosters={home:aiCareerRoster('home',makeStartingRoster(1)),away:aiCareerRoster('away',makeStartingRoster(2))};
  const lineup=(m:Match)=>Object.fromEntries(chooseCareerLineup(m,rosters).filter(a=>a.team==='away').map(a=>[a.slot,a.position]));
  const base=lineup(at(1,25,10)),nickel=lineup(at(3,25,5)),dime=lineup(at(3,25,9));
  expect([base.D5,base.D6,base.D7]).toEqual(['LB','LB','LB']);
  expect([nickel.D5,nickel.D8,nickel.D9,nickel.D10,nickel.D11]).toEqual(['CB','CB','CB','S','S']);
  // A starting roster has 3 corners and 2 safeties: the dime's sixth back is the emergency fill (a linebacker), and
  // both deep safeties are real safeties.
  expect([dime.D5,dime.D8,dime.D9,dime.D10,dime.D11]).toEqual(['CB','CB','CB','S','S']);
  expect(dime.D7).toBe('LB');
 });
});
