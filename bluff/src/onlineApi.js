// Same public browser credential as the other PlayVolt games; no service-role key.
import {accessToken} from './accountAuth.js';
const URL="https://eybzbtyfafmqbkulyvog.supabase.co";
const KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5YnpidHlmYWZtcWJrdWx5dm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MjE0MDksImV4cCI6MjA5MDM5NzQwOX0.65mO6dICDWAlS4nh0gBs7tSNobuNMNo103YY0Ylccq8";
const STORAGE='playvolt_bluff_seat_v1';
export function newSeatToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');}
export function savedSeat(){try{const s=JSON.parse(sessionStorage.getItem(STORAGE)||localStorage.getItem(STORAGE)||'null');return s&&/^[A-F0-9]{8}$/.test(s.code)&&/^[a-f0-9]{64}$/.test(s.token)?s:null}catch{return null}}
export function saveSeat(s){for(const storage of ['sessionStorage','localStorage']){try{if(s)window[storage].setItem(STORAGE,JSON.stringify(s));else window[storage].removeItem(STORAGE)}catch{}}}
export async function rankings(metric='points',registered=false){return rpc('bluff_rankings',{metric},registered);}
export async function roomAction(action,seat,payload={}){
 return rpc('bluff_room_action',{action,room_code:seat.code||'',seat_token:seat.token,payload},!!seat.registered);
}
async function rpc(name,body,registered){
 const jwt=registered?await accessToken():null;
 if(registered&&!jwt)throw Error('Sign in to your PlayVolt account to continue with this seat.');
 const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),12000);
 try{
 const res=await fetch(URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+(jwt||KEY),'Content-Type':'application/json'},body:JSON.stringify(body),signal:ac.signal,cache:'no-store'});
 const data=await res.json();
 if(!res.ok)throw Error(data.message||'Room request failed');
 return data;
 }catch(e){if(e.name==='AbortError')throw Error('Connection timed out. Retry or reconnect.');throw e;}finally{clearTimeout(timeout)}
}

// A TV uses a separate token and never receives a player seat credential.
export async function tvAction(action,{token='',code='',seat=null}={}){
 const result=await rpc('bluff_tv',{action,tv_token:token,pair_code:code,room_code:seat?.code||'',seat_token:seat?.token||''},!!seat?.registered);
 if(result.error)throw Error(result.error);
 return result;
}

export async function rewards(action='get',appearance={},registered=false){return rpc('bluff_rewards',{action,appearance},registered)}

// Shared PlayVolt messaging endpoint; the game key is a server-dispatched namespace.
export async function chatAction(gameKey,action,seat,payload={}){return rpc('playvolt_chat',{game_key:gameKey,room_code:seat.code,seat_token:seat.token,action,payload},!!seat.registered)}

// Only the signed-in shared PlayVolt admin can request their room's roles.
export async function checkAdmin(){return (await rpc('am_i_admin',{},true))===true;}
export async function adminRoles(seat,gameId){if(!seat?.registered)throw Error('Not available');return rpc('bluff_admin_roles',{room_code:seat.code,seat_token:seat.token,game_id:gameId},true);}
