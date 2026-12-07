import { createClient } from '@supabase/supabase-js';
import {stampRoom} from './roomTiming.js';
// Public anon key from the same Game DB as Dekabess and Pin & Spin.
// Never put a service-role key in a browser bundle.
const url = 'https://eybzbtyfafmqbkulyvog.supabase.co';
const anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5YnpidHlmYWZtcWJrdWx5dm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MjE0MDksImV4cCI6MjA5MDM5NzQwOX0.65mO6dICDWAlS4nh0gBs7tSNobuNMNo103YY0Ylccq8';
export const db = createClient(url, anon);
// Unregistered Drop & Block players use a guest-only seat token, not
// auth.users, passwords, or Supabase Anonymous Sign-Ins.
// This follows PlayVolt's existing account-optional multiplayer behavior.
const guestKey='drop_block_guest_session_v1';
let guestMemory=null;
export function readGuestSession(){
  if(guestMemory)return guestMemory;
  try {
    const g=JSON.parse(localStorage.getItem(guestKey)||'null');
    if(g&&/^[a-f0-9]{64}$/.test(g.token)&&/^[a-f0-9-]{36}$/.test(g.id)){
      guestMemory=g;return g;
    }
  } catch{/* Guest state remains in memory if storage is blocked. */}
  return null;
}
export function clearGuestSession(){
  guestMemory=null;
  try{localStorage.removeItem(guestKey);}catch{/* Storage is optional. */}
}
export function asGuestUser(g){
  return g?{id:g.id,is_anonymous:true,user_metadata:{nickname:g.name}}:null;
}
export async function ensureGuestSession(nickname=''){
  const existing=readGuestSession();
  if(existing)return asGuestUser(existing);
  const {data,error}=await db.rpc('drop_block_guest_action',{
    p_action:'register',p_code:'',p_data:{nickname:nickname.trim()},p_token:''
  });
  if(error)throw new Error(error.message||'Could not start a guest session');
  if(!data?.guestToken||!data?.guestId)throw new Error('Guest session could not be created');
  guestMemory={id:data.guestId,name:data.guestName,token:data.guestToken};
  try{localStorage.setItem(guestKey,JSON.stringify(guestMemory));}catch{}
  return asGuestUser(guestMemory);
}

// The older modes still use the existing RPC. Only Power-Up sessions use
// the new server-authoritative power rules and independent state storage.
const roomModes = new Map();
export async function roomMembership(type,code='',target=''){
  const {data:{session},error:authError}=await db.auth.getSession();
  if(authError)throw authError;
  const guest=session?.user?'':readGuestSession()?.token||'';
  const {data,error}=type==='remove'
    ? await db.rpc('drop_block_remove_player',{p_code:code,p_target:target,p_guest:guest})
    : await db.rpc('drop_block_membership',{p_action:type,p_code:code,p_guest:guest});
  if(error)throw new Error(error.message);
  if(type==='rooms'&&Array.isArray(data)){
    for(const room of data)roomModes.set(room.code,room.mode);
  }
  if(type==='leave')roomModes.delete(code);
  return data;
}
async function callGameService(endpoint,type,code,data) {
  const started=performance.now();
  const {data: result,error} = await db.rpc(endpoint,{
    p_action:type,p_code:code,p_data:data
  });
  if(error)throw new Error(error.message || 'Could not contact the game service');
  return stampRoom(result,started);
}
export async function action(type,code='',data={}) {
  const normalized = typeof code==='string'?code.trim().toUpperCase():'';
  const {data:{session},error:sessionError}=await db.auth.getSession();
  if(sessionError)throw new Error(sessionError.message);
  if(!session?.user){
    const guest=readGuestSession();
    if(!guest)throw new Error('Choose Create Room or Join Room to start guest play.');
    const started=performance.now();
    const {data:result,error}=await db.rpc('drop_block_guest_action',{
      p_action:type,p_code:normalized,p_data:data,p_token:guest.token
    });
    if(error)throw new Error(error.message||'Guest room action failed');
    return stampRoom(result,started);
  }
  const isPower = type==='create'
    ? data?.mode==='power'
    : roomModes.get(normalized)==='power';
  if(type==='double'&&!isPower)throw new Error('Double Drop is only available in Power-Up Arcade');
  const isGravity = type==='create'
    ? data?.mode==='gravity'
    : roomModes.get(normalized)==='gravity';
  const endpoint=isPower?'drop_block_power_action':
    isGravity?'drop_block_gravity_action':'drop_block_action';
  let result=await callGameService(endpoint,type,normalized,data);
  if(result?.code&&result?.mode)roomModes.set(result.code,result.mode);
  // On a direct room link, 'join' happens before we know the room mode.
  // Join with the old endpoint, then fetch all Power-Up state through its RPC.
  if((type==='join'||type==='get')&&!isPower&&result?.mode==='power'){
    result=await callGameService('drop_block_power_action','get',result.code,{});
  }
  if((type==='join'||type==='get')&&!isGravity&&result?.mode==='gravity'){
    result=await callGameService('drop_block_gravity_action','get',result.code,{});
  }
  return result;
}
