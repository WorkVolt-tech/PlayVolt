import {initializeCharacter} from './storyCharacter.js';
// Internal bounded recovery by deterministic input replay. Never accept this record from clients.
// This is an opt-in preview prototype, not durable storage or reward processing.
import {createStoryMapRuntime} from './storyMapRuntime.js';
export const STORY_RECOVERY_VERSION=1;
export const STORY_RECOVERY_MAX_FRAMES=18000;
export const STORY_RECOVERY_MAX_COMMANDS=18000;
function copy(o){return JSON.parse(JSON.stringify(o));}
function canonical(o){
 if(o===null||typeof o!=='object')return JSON.stringify(o);
 if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';
 return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';
}
function seeded(seed){
 let state=seed>>>0,calls=0;
 return {random(){calls++;state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;},snapshot:()=>({state,calls})};
}
function rosterOf(seats){
 if(!Array.isArray(seats))throw Error('trusted recovery seats required');
 return seats.map(({character:c,spawn})=>{
  const f=c.fighter;
  if(f.clock!==0||f.animT!==0||f.dead||f.hp!==f.maxHp||f.mp!==f.maxMp||f.atk||f.atkBox)throw Error('fresh approved character required');
  return copy({id:f.id,userId:f.userId,guest:f.guest,spawn,progress:c.progress,initial:{hp:f.hp,mp:f.mp,level:f.level,xp:f.xp,potions:f.potions}});
 }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
}
function validSeed(seed){return Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff;}
export function createRecoverableStoryMap(map,{seats,seed}={}){
 if(!validSeed(seed))throw Error('trusted uint32 recovery seed required');
 const roster=rosterOf(seats),rng=seeded(seed);
 const runtime=createStoryMapRuntime(map,{seats,random:rng.random});
 const commands=[];let frame=0,overflow=false;
 function append(c){if(overflow)return;if(commands.length>=STORY_RECOVERY_MAX_COMMANDS){overflow=true;return;}commands.push(c);}
 function submit(id,intent){
  if(!runtime.submit(id,intent))return false;
  append({frame,kind:'input',id,intent:copy(intent)});return true;
 }
 function setConnected(id,connected){
  if(!runtime.setConnected(id,connected))return false;
  append({frame,kind:'connection',id,connected});return true;
 }
 function tick(dt){
  const out=runtime.tick(dt);frame=out.frame;
  if(frame>STORY_RECOVERY_MAX_FRAMES)overflow=true;
  return out;
 }
 function recoveryCheckpoint(){
  if(overflow)throw Error('recovery replay budget exceeded');
  return copy({version:STORY_RECOVERY_VERSION,map,seed,frame,roster,commands,proof:{rng:rng.snapshot(),map:runtime.checkpoint(),playerState:runtime.recoveryState()}});
 }
 return {submit,setConnected,tick,commandCount:()=>commands.length,snapshot:runtime.snapshot,renderSnapshot:runtime.renderSnapshot,checkpoint:runtime.checkpoint,chestIntent:runtime.chestIntent,rescueIntent:runtime.rescueIntent,questIntent:runtime.questIntent,recoveryCheckpoint};
}
// Restore uses fresh server-approved characters. Replayed defeat events are discarded,
// not sent to a reward system. No wall-clock time elapses while the session is stopped.
export function restoreRecoverableStoryMap(record,{seats,approvedSessionReplay=false}={}){
 if(!record||record.version!==STORY_RECOVERY_VERSION||!validSeed(record.seed)||!Number.isInteger(record.frame)||record.frame<0||record.frame>STORY_RECOVERY_MAX_FRAMES||!Array.isArray(record.commands)||record.commands.length>STORY_RECOVERY_MAX_COMMANDS||!record.proof)throw Error('invalid recovery checkpoint');
 if(canonical(rosterOf(seats))!==canonical(record.roster)){
  if(!approvedSessionReplay)throw Error('recovery character or roster mismatch');
  const fresh=rosterOf(seats),identity=r=>r.map(s=>({id:s.id,userId:s.userId,guest:s.guest,journey:s.progress.journey,spawn:s.spawn}));
  if(canonical(identity(fresh))!==canonical(identity(record.roster)))throw Error('recovery seat identity or journey mismatch');
  // Replay the server-owned original roster, not the newly rewarded build. Never use client checkpoints.
  seats=record.roster.map(s=>({spawn:s.spawn,character:initializeCharacter({id:s.id,userId:s.userId,guest:s.guest},s.progress)}));
 }
 const session=createRecoverableStoryMap(record.map,{seats,seed:record.seed});
 let at=0;
 for(const cmd of record.commands){
  if(!cmd||!Number.isInteger(cmd.frame)||cmd.frame<at||cmd.frame>record.frame)throw Error('invalid recovery command order');
  while(at<cmd.frame){const result=session.tick();if(!result.advanced)throw Error('recovery stalled');at=result.frame;}
  let ok=false;
  if(cmd.kind==='input')ok=session.submit(cmd.id,cmd.intent);
  else if(cmd.kind==='connection')ok=session.setConnected(cmd.id,cmd.connected);
  if(!ok)throw Error('recovery rejected command');
 }
 while(at<record.frame){const result=session.tick();if(!result.advanced)throw Error('recovery stalled');at=result.frame;}
 const actual=session.recoveryCheckpoint();
 if(canonical(actual.proof)!==canonical(record.proof))throw Error('recovery state divergence');
 return session;
}
