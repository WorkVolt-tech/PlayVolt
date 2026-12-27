import type {LockedMatchRoster} from './registeredCareerRoster';
import type {RegisteredSettlementWriter} from './registeredMatchController';
export interface CareerDbBinding {fetch(req:Request):Promise<Response>}
export class CareerDbClient{
 constructor(private readonly binding:CareerDbBinding){}
 private async call(path:string,args:unknown){
  const r=await this.binding.fetch(new Request('https://endzone-db.internal/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)}));
  const data=await r.json() as {data?:unknown;error?:string};
  if(!r.ok)throw Error(data.error??'BRIDGE_UNAVAILABLE');
  return data.data;
 }
 async prepare(match:string,coach:string):Promise<LockedMatchRoster>{
  const r=await this.call('prepare',{p_match:match,p_coach:coach}) as LockedMatchRoster;
  // A ZoneBowl computer-vs-computer game (cpu 'both') is run under its season's coach, who plays in neither team.
  if(!r||r.matchId!==match||r.status!=='locked'||(r.homeUser!==coach&&r.awayUser!==coach&&r.cpu!=='both'))throw Error('INVALID_LOCKED_MATCH');
  return r;
 }
 async acknowledge(match:string,coach:string){const r=await this.call('ack',{p_match:match,p_coach:coach});if(typeof r!=='boolean')throw Error('BRIDGE_UNAVAILABLE');return r;}
 abortUnplayed=async(match:string):Promise<boolean>=>{const r=await this.call('abort-unplayed',{p_match:match});if(typeof r!=='boolean')throw Error('ABORT_UNCONFIRMED');return r;};
 /** Overdue league fixtures nobody started, with the coach ID the runtime prepares them under. */
 async leagueDue(limit:number):Promise<{matchId:string;coach:string}[]>{
  const r=await this.call('league-due',{p_limit:limit});
  if(!Array.isArray(r))throw Error('BRIDGE_UNAVAILABLE');
  const id=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  return r.filter((x):x is {matchId:string;coach:string}=>!!x&&typeof x==='object'&&id.test((x as {matchId:string}).matchId)&&id.test((x as {coach:string}).coach)).slice(0,limit);
 }
 /** Step 109: ZoneBowl computer-vs-computer games of each season's open round. */
 async zoneBowlDue(limit:number):Promise<{matchId:string;coach:string}[]>{
  const r=await this.call('zb-due',{p_limit:limit});
  if(!Array.isArray(r))throw Error('BRIDGE_UNAVAILABLE');
  const id=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  return r.filter((x):x is {matchId:string;coach:string}=>!!x&&typeof x==='object'&&id.test((x as {matchId:string}).matchId)&&id.test((x as {coach:string}).coach)).slice(0,limit);
 }
 async leagueAdvance(limit:number){const r=await this.call('league-advance',{p_limit:limit});if(typeof r!=='number')throw Error('BRIDGE_UNAVAILABLE');return r;}
 settle:RegisteredSettlementWriter=async payload=>{const r=await this.call('settle',payload);if(typeof r!=='boolean')throw Error('SETTLEMENT_UNCONFIRMED');return r;};
}
