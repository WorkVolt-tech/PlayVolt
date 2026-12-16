// Transactional session persistence adapter for a trusted server.
 // The caller must authenticate coaches and resolve locked choices before invoking advance.
 // The supplied store must implement a durable, atomic, serializable transaction.
import {advanceCareerSession,type CareerSession,type CareerIntent,type CareerReceipt} from './careerSession';
export type StoredCareer={version:1;session:CareerSession;rewardState:'in-progress'|'awaiting-settlement'};
export interface CareerTransaction {
 get<T>(key:string):Promise<T|undefined>;
 put<T>(key:string,value:T):Promise<void>;
}
export interface CareerStore {transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>;}
const key='endzone_career_session';
export class CareerSessionRepository {
 constructor(private readonly store:CareerStore){}
 async initialize(session:CareerSession):Promise<void>{
  await this.store.transaction(async tx=>{
   if(await tx.get(key))throw Error('SESSION_EXISTS');
   if(session.career.lastPlay!==0||session.football.playNumber!==0||session.last!==null)throw Error('INVALID_INITIAL_STATE');
   await tx.put<StoredCareer>(key,{version:1,session:structuredClone(session),rewardState:'in-progress'});
  });
 }
 async read():Promise<StoredCareer>{
  return this.store.transaction(async tx=>{
   const record=await tx.get<StoredCareer>(key);
   if(!record||record.version!==1)throw Error('SESSION_REQUIRED');
   return record;
  });
 }
 async advance(sessionId:string,intent:CareerIntent):Promise<{receipt:CareerReceipt;duplicate:boolean}>{
  return this.store.transaction(async tx=>{
   const record=await tx.get<StoredCareer>(key);
   if(!record||record.version!==1||record.session.id!==sessionId)throw Error('SESSION_REQUIRED');
   const result=advanceCareerSession(record.session,intent);
   if(!result.duplicate){
    // Persist result, next football state, all participant health and settlement marker together.
    // Never award database XP here: a separate verified, idempotent settlement transaction is required.
    await tx.put<StoredCareer>(key,{version:1,session:result.session,rewardState:result.session.football.phase==='finished'?'awaiting-settlement':'in-progress'});
   }
   return {receipt:result.receipt,duplicate:result.duplicate};
  });
 }
}
