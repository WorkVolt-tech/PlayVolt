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
  if(!r||r.matchId!==match||r.status!=='locked'||(r.homeUser!==coach&&r.awayUser!==coach))throw Error('INVALID_LOCKED_MATCH');
  return r;
 }
 async acknowledge(match:string,coach:string){const r=await this.call('ack',{p_match:match,p_coach:coach});if(typeof r!=='boolean')throw Error('BRIDGE_UNAVAILABLE');return r;}
 abortUnplayed=async(match:string):Promise<boolean>=>{const r=await this.call('abort-unplayed',{p_match:match});if(typeof r!=='boolean')throw Error('ABORT_UNCONFIRMED');return r;};
 settle:RegisteredSettlementWriter=async payload=>{const r=await this.call('settle',payload);if(typeof r!=='boolean')throw Error('SETTLEMENT_UNCONFIRMED');return r;};
}
