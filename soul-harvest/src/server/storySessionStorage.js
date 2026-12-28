import {chestClaimKey} from './storyChests.js';
// Trusted session storage boundary. No client endpoint or reward writes.
// Production store must atomically execute update(current, authoritativeNow)
// and persist its returned record before resolving. Callbacks may be retried;
// they must be synchronous and side-effect-free. Failed updates must not commit.
// Handle clock must share the store's trusted time base.
import {createRecoverableStoryMap,restoreRecoverableStoryMap} from './storyRecovery.js';
export const STORY_SESSION_STORAGE_VERSION=1;
const MAX_BYTES=8*1024*1024;
const clone=x=>JSON.parse(JSON.stringify(x));
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
function bounded(record){
 if(new TextEncoder().encode(JSON.stringify(record)).length>MAX_BYTES)throw Error('session checkpoint too large');
 return record;
}
function validate(record,id){
 if(!record||record.version!==STORY_SESSION_STORAGE_VERSION||record.id!==id||!Number.isSafeInteger(record.revision)||record.revision<1||!Number.isSafeInteger(record.epoch)||record.epoch<1||!(record.owner===null||validId(record.owner))||!Number.isFinite(record.leaseUntil)||!record.checkpoint)throw Error('invalid stored session');
 return record;
}
export function createStorySessionStorage({store,clock=Date.now,leaseMs=30000,rewards=null,chests=null,barriers=null,quests=null}={}){
 if(typeof store?.transact!=='function'||typeof clock!=='function'||!Number.isInteger(leaseMs)||leaseMs<1000||leaseMs>60000)throw Error('trusted session store required');
 function checkIds(id,owner){if(!validId(id)||!validId(owner))throw Error('invalid session or owner');}
 function wrap(runtime,initial,seats){
  let record=initial,closed=false,busy=false,pending=clone(record.pendingRewards||[]),pendingBarriers=clone(record.pendingBarriers||[]);
  const seen=new Set(runtime.snapshot().barriers?.broken||[]);
  const accounts=new Map(seats.filter(s=>s.character.fighter.rewardEligible&&!s.character.fighter.guest).map(s=>[s.character.fighter.id,s.character.fighter.userId]));
  const claimed=clone(record.claimedChests||{});
  for(const s of seats){const id=s.character.fighter.id;if(accounts.has(id)){const saved=s.character.progress.chestClaims||{};claimed[id]={...Object.fromEntries(Object.keys(saved).map(k=>[k,true])),...claimed[id]};}}
  function available(){if(closed||busy||!Number.isFinite(clock())||clock()>=record.leaseUntil)throw Error('session ownership unavailable');}
  async function persist(release,hold=false){
   available();busy=true;
   try{
    const cp=runtime.recoveryCheckpoint();
    const next=await store.transact(record.id,(raw,now)=>{
     const old=validate(raw,record.id);
     if(old.owner!==record.owner||old.epoch!==record.epoch||old.revision!==record.revision||now>=old.leaseUntil)throw Error('stale session ownership');
     if(cp.frame<old.checkpoint.frame||cp.commands.length<old.checkpoint.commands.length)throw Error('checkpoint rollback');
     return bounded({...old,revision:old.revision+1,owner:release?null:old.owner,leaseUntil:release?0:now+leaseMs,checkpoint:cp,pendingRewards:pending,pendingBarriers,claimedChests:claimed});
    });
    record=validate(next,record.id);
    if(release||clock()>=record.leaseUntil)closed=true;
    return {revision:record.revision,epoch:record.epoch,frame:record.checkpoint.frame,closed};
   }catch(e){closed=true;throw e;}finally{if(!hold||closed)busy=false;}
  }
  function collectBarriers(){if(!barriers)return;const s=runtime.snapshot();for(const id of s.barriers?.broken||[]){if(seen.has(id))continue;seen.add(id);for(const p of s.players){const userId=accounts.get(p.id);if(userId&&p.connected&&!p.dead)pendingBarriers.push({userId,map:s.map,journey:record.checkpoint.roster.find(r=>r.id===p.id).progress.journey,broken:[id]});}}}
  async function saveProgress(release=false){
   collectBarriers();if(!pendingBarriers.length)return persist(release);
   await persist(false,true);
   try{for(const entry of record.pendingBarriers||[]){if(entry.action){if(!quests)throw Error('quest service unavailable');await quests.settle(entry);}else await barriers.settle(entry);}
    const next=await store.transact(record.id,(raw,now)=>{const old=validate(raw,record.id);if(old.owner!==record.owner||old.epoch!==record.epoch||old.revision!==record.revision||now>=old.leaseUntil)throw Error('stale barrier acknowledgement');return bounded({...old,revision:old.revision+1,pendingBarriers:[],owner:release?null:old.owner,leaseUntil:release?0:now+leaseMs});});record=validate(next,record.id);pendingBarriers=[];if(release)closed=true;return {revision:record.revision,epoch:record.epoch,frame:record.checkpoint.frame,closed};
   }catch(e){closed=true;throw e;}finally{busy=false;}
  }
  async function flushRewards(){
   if(!rewards||typeof rewards.settle!=='function')throw Error('reward service unavailable');
   await saveProgress(false);
   await persist(false,true);
   try{
    if(closed||clock()>=record.leaseUntil)throw Error('session ownership unavailable');
    const results=[];for(const entry of record.pendingRewards||[])results.push(await rewards.settle({session:record.id,...entry}));
    const next=await store.transact(record.id,(raw,now)=>{const old=validate(raw,record.id);if(old.owner!==record.owner||old.epoch!==record.epoch||old.revision!==record.revision||now>=old.leaseUntil)throw Error('stale reward acknowledgement');return bounded({...old,revision:old.revision+1,leaseUntil:now+leaseMs,pendingRewards:[]});});
    record=validate(next,record.id);pending=[];return results;
   }catch(e){closed=true;throw e;}finally{busy=false;}
  }
  return {
   submit(id,intent){available();return runtime.submit(id,intent);},
   setConnected(id,value){available();return runtime.setConnected(id,value);},
   tick(dt){available();const out=runtime.tick(dt);collectBarriers();if(rewards){for(const event of out.defeats||[])if(!event.minion)for(const seatId of event.eligibleSeats||[]){const userId=accounts.get(seatId);if(userId)pending.push({userId,event:clone(event)});}if(pending.length>1024){closed=true;throw Error('reward outbox capacity exceeded');}}return out;},
   flushRewards,
   async flushBarriers(){
    available();if(!barriers||typeof barriers.settle!=='function')throw Error('barrier service unavailable');
    const snapshot=runtime.snapshot(),broken=snapshot.barriers?.broken||[];
    await persist(false,true);
    try{const results=[];for(const p of snapshot.players){const userId=accounts.get(p.id);if(userId&&p.connected&&!p.dead)results.push(await barriers.settle({userId,map:snapshot.map,journey:record.checkpoint.roster.find(s=>s.id===p.id).progress.journey,broken}));}return results;}catch(e){closed=true;throw e;}finally{busy=false;}
   },
   async questAction(id,qid,action){
    available();if(!quests||!rewards)throw Error('quest service unavailable');
    const event=runtime.questIntent(id,qid,action);if(!event)return null;
    // Commit prior defeats before accepting a hunt or checking its completion.
    // Quest outbox is checkpointed before settlement and retried after recovery.
    await flushRewards();
    for(const seat of event.eligibleSeats){const userId=accounts.get(seat);if(userId)pendingBarriers.push({userId,map:event.map,journey:event.journey,qid,action});}
    await saveProgress(false);
    return {accepted:true,eligible:event.eligibleSeats.length};
   },
   async turnInRescue(id,qid){
    available();if(typeof barriers?.turnIn!=='function')throw Error('rescue service unavailable');const userId=accounts.get(id),event=runtime.rescueIntent(id,qid);if(!userId||!event)return null;
    await saveProgress(false);await persist(false,true);try{return await barriers.turnIn({userId,...event});}catch(e){closed=true;throw e;}finally{busy=false;}
   },
   async openChest(id,chestId){
    available();if(!chests||typeof chests.settle!=='function')throw Error('chest service unavailable');
    const userId=accounts.get(id),event=runtime.chestIntent(id,chestId);if(!userId||!event)return null;
    const key=chestClaimKey(event.journey,event.map,event.id);
    await persist(false,true);
    try{
     const result=await chests.settle({userId,event});
     const next=await store.transact(record.id,(raw,now)=>{const old=validate(raw,record.id);if(old.owner!==record.owner||old.epoch!==record.epoch||old.revision!==record.revision||now>=old.leaseUntil)throw Error('stale chest acknowledgement');return bounded({...old,revision:old.revision+1,leaseUntil:now+leaseMs,claimedChests:{...claimed,[id]:{...claimed[id],[key]:true}}});});
     record=validate(next,record.id);Object.assign(claimed,record.claimedChests);return result;
    }catch(e){closed=true;throw e;}finally{busy=false;}
   },
   snapshot(){available();return {...runtime.snapshot(),claimedChests:clone(claimed)};},
   save:()=>saveProgress(false),close:()=>saveProgress(true),
   ownership:()=>({revision:record.revision,epoch:record.epoch,leaseUntil:record.leaseUntil,closed})
  };
 }
 async function create({id,owner,map,seats,seed}){
  checkIds(id,owner);
  const runtime=createRecoverableStoryMap(map,{seats,seed}),cp=runtime.recoveryCheckpoint();
  const record=await store.transact(id,(old,now)=>{
   if(old!==null)throw Error('session already exists');
   return bounded({version:STORY_SESSION_STORAGE_VERSION,id,revision:1,epoch:1,owner,leaseUntil:now+leaseMs,checkpoint:cp,pendingRewards:[]});
  });
  return wrap(runtime,validate(record,id),seats);
 }
 async function resume({id,owner,seats}){
  checkIds(id,owner);
  const record=validate(await store.transact(id,(raw,now)=>{
   const old=validate(raw,id);
   if(old.owner!==null&&now<old.leaseUntil)throw Error('session already owned');
   return bounded({...old,revision:old.revision+1,epoch:old.epoch+1,owner,leaseUntil:now+leaseMs});
  }),id);
  // Failed replay keeps claim fenced until expiry; never overwrites last checkpoint.
  const runtime=restoreRecoverableStoryMap(record.checkpoint,{seats,approvedSessionReplay:true});
  if(clock()>=record.leaseUntil)throw Error('session lease expired during recovery');
  return wrap(runtime,record,seats);
 }
 return {create,resume};
}
// Reference implementation for tests/local preview ONLY. Not durable across process loss.
export function createMemoryStorySessionStore({clock=Date.now}={}){
 const records=new Map();
 return {async transact(id,update){
  const previous=records.has(id)?clone(records.get(id)):null,now=clock();
  if(!Number.isFinite(now))throw Error('invalid storage clock');
  const next=clone(update(previous,now));
  records.set(id,next);return clone(next);
 }};
}
