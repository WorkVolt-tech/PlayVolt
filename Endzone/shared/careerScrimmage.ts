// Shared career play adapter. No public room activation or database writes.
import {formation,rng,type Rating,type Options,type Replay} from './simulation';
import type {Match,Team} from './football';
import {simulatePlay,availableAttacks,type Attack} from './specialTeams';
import type {Position} from './athleteProgress';
import type {Trait} from './athleteTraining';
import {freshHealth,selectAvailable,resolveExposure,restBetweenPlays,fatigueMultiplier,playable,type Health} from './athleteHealth';
import type {RosterPlayer} from './coachRoster';
export type CareerPlayer={id:string;position:Position;depth:number;ratings:Rating;stamina:number;durability:number;trait?:Trait|null;health:Health};
export type CareerRoster=Record<Team,CareerPlayer[]>;
export type CareerState={rosters:CareerRoster;lastPlay:number;lastSeed:number|null};
export type Assignment={slot:string;athleteId:string;team:Team;position:Position;ratings:Rating};
export type CareerReplay=Replay&{lineup:Assignment[];injuries:{athleteId:string;team:Team;health:Health}[]};
export function aiCareerRoster(teamId:string,players:readonly RosterPlayer[]):CareerPlayer[]{
 if(!teamId.trim())throw Error('INVALID_TEAM');
 if(players.some(p=>p.human))throw Error('REGISTERED_ROSTER_ADAPTER_REQUIRED');
 return players.map(p=>({id:teamId+':ai:'+p.slot,position:p.position,depth:p.depth,ratings:{speed:p.rating,acceleration:p.rating,strength:p.rating,skill:p.rating},stamina:50,durability:50,health:freshHealth()}));
}
export function newCareerState(rosters:CareerRoster):CareerState{
 const ids=[...rosters.home,...rosters.away].map(p=>p.id);
 if(ids.some(x=>!x.trim())||new Set(ids).size!==ids.length)throw Error('DUPLICATE_ATHLETE');
 return {rosters:structuredClone(rosters),lastPlay:0,lastSeed:null};
}
export function chooseCareerLineup(m:Match,rosters:CareerRoster,attack?:Attack):Assignment[]{
 const used=new Set<string>();
 return formation(m).map(slot=>{
  const position:Position=slot.id==='O1'&&attack==='punt'?'P':slot.id==='O1'&&(attack==='kickoff'||attack==='field-goal'||attack==='extra-point')?'K':slot.role;
  const p=selectAvailable(rosters[slot.team],position,used);
  if(!p)throw Error('NO_ELIGIBLE_PLAYER:'+slot.team+':'+position);
  used.add(p.id);
  const factor=fatigueMultiplier(p.health);
  const ratings={speed:Math.max(1,p.ratings.speed*factor),acceleration:Math.max(1,p.ratings.acceleration*factor),strength:Math.max(1,p.ratings.strength*factor),skill:Math.max(1,p.ratings.skill*factor)};
  return {slot:slot.id,athleteId:p.id,team:slot.team,position:p.position,ratings};
 });
}
export function resolveCareerPlay(m:Match,state:CareerState,o:{attack:Attack;defense:Options['defense'];seed:number},playOrdinal:number,restSeconds=25):{state:CareerState;replay:CareerReplay}{
 if(!availableAttacks(m).includes(o.attack))throw Error('INVALID_PLAY');
 if(!Number.isSafeInteger(playOrdinal)||playOrdinal!==state.lastPlay+1)throw Error('STALE_OR_GAPPED_PLAY');
 if(!Number.isFinite(restSeconds)||restSeconds<0||restSeconds>120)throw Error('INVALID_REST');
 const rosters:CareerRoster={home:state.rosters.home.map(p=>({...p,health:restBetweenPlays(p.health,p.stamina,restSeconds)})),away:state.rosters.away.map(p=>({...p,health:restBetweenPlays(p.health,p.stamina,restSeconds)}))};
 const lineup=chooseCareerLineup(m,rosters,o.attack);
 const ratings=Object.fromEntries(lineup.map(p=>[p.slot,p.ratings]));
 const replay=simulatePlay(m,o.attack,o.defense,o.seed,{ratings,trackContacts:true});
 const exposureRoll=rng((o.seed^0x9e3779b9)>>>0);
 const contact=new Map<string,number>();
 for(const c of replay.contacts??[]){contact.set(c.a,Math.max(contact.get(c.a)??0,c.intensity));contact.set(c.b,Math.max(contact.get(c.b)??0,c.intensity));}
 const injuries:CareerReplay['injuries']=[];
 const duration=replay.frames.at(-1)!.tick*.1;
 for(const slot of lineup){
  const player=rosters[slot.team].find(p=>p.id===slot.athleteId)!;
  const prior=player.health;
  // One exposure per actual participant per play; stable per-athlete sequence, independent of possession.
  player.health=resolveExposure(prior,{position:player.position,stamina:player.stamina,durability:player.durability,trait:player.trait,kind:'match',intensity:Math.min(1,duration/12),contact:contact.get(slot.slot)??0,workload:Math.min(1,prior.fatigue/100)},prior.lastExposure+1,exposureRoll(),exposureRoll());
  if(player.health.injuryHistory>prior.injuryHistory)injuries.push({athleteId:player.id,team:slot.team,health:player.health});
 }
 return {state:{rosters,lastPlay:playOrdinal,lastSeed:o.seed},replay:{...replay,lineup,injuries}};
}
export function resolveCareerScrimmage(m:Match,state:CareerState,o:Pick<Options,'offense'|'defense'|'seed'>,playOrdinal:number,restSeconds=25){
 if(m.phase!=='scrimmage')throw Error('INVALID_PHASE');return resolveCareerPlay(m,state,{attack:o.offense,defense:o.defense,seed:o.seed},playOrdinal,restSeconds);
}
export function unavailableAthletes(state:CareerState){return [...state.rosters.home,...state.rosters.away].filter(p=>!playable(p.health)).map(p=>p.id);}
