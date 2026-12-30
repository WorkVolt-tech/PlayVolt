import {createClient} from '@supabase/supabase-js';
import {useStore,localStore} from './game/world/save.js';
const SUPABASE_URL = 'https://eybzbtyfafmqbkulyvog.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5YnpidHlmYWZtcWJrdWx5dm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MjE0MDksImV4cCI6MjA5MDM5NzQwOX0.65mO6dICDWAlS4nh0gBs7tSNobuNMNo103YY0Ylccq8';
export const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const table='soul_harvest_character_saves';
const clone=x=>JSON.parse(JSON.stringify(x));
// JSONB may reorder keys; compare the exact content, not serialization order.
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export async function openCharacter(user,{importGuest=false}={}){
 const {data,error}=await db.from(table).select('character,revision').eq('user_id',user.id).maybeSingle();
 if(error)throw error;
 let state=data?.character||null,revision=data?.revision||0,dirty=false,busy=null,inflight=null,blocked=false,status='Cloud ready';
 const key='soulHarvest.cloud.'+user.id;
 // Only offer guest import when neither an online save nor a pending account recovery exists.
 if(state?.lab)throw Error('Test Lab saves cannot be uploaded');
 // Never choose between conflicting saves by timestamps. Keep a separate recovery copy.
 let recovery=null;try{recovery=JSON.parse(localStorage.getItem(key)||'null');}catch{}
 if(recovery?.pending&&recovery.revision===revision&&recovery.character){state=recovery.character;dirty=true;}
 else if(recovery?.pending&&recovery.revision+1===revision&&recovery.inflight&&equal(state,recovery.inflight)){if(!equal(state,recovery.character)){state=recovery.character;dirty=true;}}
 else if(recovery?.pending){
   // An explicit choice is required; never overwrite a newer cloud character.
   if(!state)throw Error('Cloud character unavailable. Recovery copy retained.');
   if(!window.confirm('Cloud progress changed on another device. Continue with the cloud character? Your unsaved local progress will be kept as a separate recovery copy. Cancel to leave both saves untouched.'))throw Error('Recovery cancelled. Both saves retained.');
   const archive=key+'.recovery.'+Date.now();
   try{
     const raw=JSON.stringify(recovery);
     localStorage.setItem(archive,raw);
     if(localStorage.getItem(archive)!==raw)throw Error('Backup verification failed');
     localStorage.setItem(key,JSON.stringify({character:state,revision,pending:false,inflight:null}));
   }catch{throw Error('Unable to preserve recovery copy. Both saves left untouched.');}
   status='Cloud loaded — previous local recovery archived';
 }
 if(blocked)throw Error(status);
 if(!state){const guest=localStore.load();if(guest&&!guest.lab&&(typeof importGuest==='function'?await importGuest(guest):importGuest))state=guest;}
 if(!data&&state)dirty=true;
 const cache=()=>{try{localStorage.setItem(key,JSON.stringify({character:state,revision,pending:dirty||!!inflight,inflight}));}catch{}};
 const flush=async()=>{
   if(blocked)return false;if(busy){const ok=await busy;if(!ok)return false;return flush();}if(!dirty||!state)return true;
   const snap=clone(state);dirty=false;inflight=snap;status='Saving…';cache();
   busy=(async()=>{try{
     const payload={character:snap,revision:revision+1,updated_at:new Date().toISOString()};
     const q=revision?db.from(table).update(payload).eq('user_id',user.id).eq('revision',revision):db.from(table).insert({...payload,user_id:user.id});
     const {data:row,error}=await q.select('revision').maybeSingle();
     if(error||!row){dirty=true;if(!row&&!error||error?.code==='23505'){blocked=true;status='Save conflict — local recovery copy retained';}else status='Cloud unavailable — retrying';return false;}
     revision=row.revision;status='Cloud saved';return true;
   }catch{dirty=true;status='Offline — retrying';return false;}finally{busy=null;inflight=null;cache();}})();return busy;
 };
 const store={load:()=>state,save(d){if(d.lab)return false;state=clone(d);dirty=true;cache();return true;},clear(){return false;}};
 if(blocked)throw Error(status);
 useStore(store);
 const timer=setInterval(flush,3000);
 const visibility=()=>{if(document.visibilityState==='hidden')void flush();};document.addEventListener('visibilitychange',visibility);
 return {flush,status:()=>status,close:()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visibility);useStore(localStore);},nickname:((await db.from('profiles').select('nickname').eq('id',user.id).maybeSingle()).data?.nickname||'Player')};
}
