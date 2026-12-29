// Separate service-binding-only Worker. NEVER attach a public route or share its
// service-role secret with the browser/public gameplay Worker. Only fixed Endzone RPCs.
interface BridgeEnv {ENDZONE_DB_SERVICE_KEY?:string}
const endpoint='https://eybzbtyfafmqbkulyvog.supabase.co/rest/v1/rpc/';
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const response=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const failure=(code:string,status:number)=>response({error:code},status);
export async function careerBridge(req:Request,env:BridgeEnv,fetcher:typeof fetch=fetch):Promise<Response>{
 const url=new URL(req.url);
 if(req.method!=='POST'||url.hostname!=='endzone-db.internal'||!['/prepare','/ack','/settle','/abort-unplayed','/league-due','/league-advance','/zb-due'].includes(url.pathname))return failure('NOT_FOUND',404);
 if(!env.ENDZONE_DB_SERVICE_KEY)return failure('BRIDGE_DISABLED',503);
 try{
  const reader=req.body?.getReader();if(!reader)return failure('INVALID_BODY',400);
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>262144){await reader.cancel();return failure('INVALID_BODY',400);}chunks.push(next.value);}
  const bytes=new Uint8Array(size);let i=0;for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.length;}
  const input=JSON.parse(new TextDecoder().decode(bytes));
  if(!input||typeof input!=='object')return failure('INVALID_BODY',400);
  let rpc:string;let args:Record<string,unknown>;
  // Background league runner: bounded batch sizes only, no match or account input.
  if(url.pathname==='/league-due'||url.pathname==='/league-advance'||url.pathname==='/zb-due'){
   const max=url.pathname==='/league-advance'?100:50;
   if(!Number.isInteger(input.p_limit)||input.p_limit<1||input.p_limit>max)return failure('INVALID_BODY',400);
   rpc=url.pathname==='/league-due'?'endzone_runtime_league_due':url.pathname==='/zb-due'?'endzone_runtime_zb_due':'endzone_runtime_league_advance';args={p_limit:input.p_limit};
  }else if(!uuid(input.p_match))return failure('INVALID_BODY',400);
  else if(url.pathname==='/settle'){
   if(!input.p_final||!Array.isArray(input.p_players)||input.p_players.length<44||input.p_players.length>106)return failure('INVALID_BODY',400);
   rpc='endzone_runtime_settle';args={p_match:input.p_match,p_final:input.p_final,p_players:input.p_players};
  }else if(url.pathname==='/abort-unplayed'){
   rpc='endzone_runtime_abort_unplayed';args={p_match:input.p_match};
  }else{
   if(!uuid(input.p_coach))return failure('INVALID_BODY',400);
   rpc=url.pathname==='/prepare'?'endzone_runtime_prepare':'endzone_runtime_ack';args={p_match:input.p_match,p_coach:input.p_coach};
  }
  const key=env.ENDZONE_DB_SERVICE_KEY;
  const r=await fetcher(endpoint+rpc,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(!r.ok){
   const detail=await r.json().catch(()=>null) as {message?:string}|null;
   const known=['MATCH_REQUIRED','MATCH_NOT_ACCEPTED','INVITATION_CLOSED','MATCH_CLOSED','ROSTER_LOCKED','MATCH_ALREADY_ACCEPTED','MATCH_NOT_PREPARED','MATCH_NOT_INITIALIZED'];
   if(detail?.message&&known.includes(detail.message))return failure(detail.message,detail.message==='MATCH_REQUIRED'?404:409);
   return failure('BRIDGE_UNAVAILABLE',503);
  }
  const data=await r.json();return response({data});
 }catch{return failure('BRIDGE_UNAVAILABLE',503);}
}
export default {fetch:(req:Request,env:BridgeEnv)=>careerBridge(req,env)};
