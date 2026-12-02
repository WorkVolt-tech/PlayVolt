// Same public browser credential as the other PlayVolt games; no service-role key.
const URL="https://eybzbtyfafmqbkulyvog.supabase.co";
const KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5YnpidHlmYWZtcWJrdWx5dm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MjE0MDksImV4cCI6MjA5MDM5NzQwOX0.65mO6dICDWAlS4nh0gBs7tSNobuNMNo103YY0Ylccq8";
const STORAGE='playvolt_bluff_seat_v1';
export function newSeatToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');}
export function savedSeat(){try{const s=JSON.parse(sessionStorage.getItem(STORAGE)||localStorage.getItem(STORAGE)||'null');return s&&/^[A-F0-9]{8}$/.test(s.code)&&/^[a-f0-9]{64}$/.test(s.token)?s:null}catch{return null}}
export function saveSeat(s){for(const storage of ['sessionStorage','localStorage']){try{if(s)window[storage].setItem(STORAGE,JSON.stringify(s));else window[storage].removeItem(STORAGE)}catch{}}}
export async function roomAction(action,seat,payload={}){
 const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),12000);
 try{
 const res=await fetch(URL+'/rest/v1/rpc/bluff_room_action',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify({action,room_code:seat.code||'',seat_token:seat.token,payload}),signal:ac.signal,cache:'no-store'});
 const data=await res.json();
 if(!res.ok)throw Error(data.message||'Room request failed');
 return data;
 }catch(e){if(e.name==='AbortError')throw Error('Connection timed out. Retry or reconnect.');throw e;}finally{clearTimeout(timeout)}
}
