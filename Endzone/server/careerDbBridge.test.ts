import {describe,it,expect} from 'vitest';
import {careerBridge} from './careerDbBridge';
import {CareerDbClient} from './careerDbClient';
import {verifiedAccount} from './accountAuth';
const id='10000000-0000-4000-8000-000000000100',coach='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002';
describe('isolated career database bridge',()=>{
 it('forwards only fixed RPC names and server credentials, never caller-supplied keys',async()=>{
  const calls:string[]=[];
  const fetcher:typeof fetch=async(url,init)=>{calls.push(String(url));expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer server-only');const body=JSON.parse(String(init?.body));expect(body).toEqual({p_match:id,p_coach:coach});return Response.json(calls.length===1?{matchId:id,homeUser:coach,awayUser:away,status:'locked'}:false);};
  const client=new CareerDbClient({fetch:req=>careerBridge(req,{ENDZONE_DB_SERVICE_KEY:'server-only'},fetcher)});
  expect((await client.prepare(id,coach)).matchId).toBe(id);expect(await client.acknowledge(id,coach)).toBe(false);
  expect(calls.map(s=>s.split('/').pop())).toEqual(['endzone_runtime_prepare','endzone_runtime_ack']);
 });
 it('fails closed without service secret and rejects other paths',async()=>{
  const request=(path:string)=>new Request('https://endzone-db.internal/'+path,{method:'POST',body:JSON.stringify({p_match:id,p_coach:coach})});
  expect((await careerBridge(request('prepare'),{})).status).toBe(503);
  expect((await careerBridge(request('anything'),{ENDZONE_DB_SERVICE_KEY:'server-only'})).status).toBe(404);
 });
 it('does not expose raw database errors',async()=>{
  const r=await careerBridge(new Request('https://endzone-db.internal/prepare',{method:'POST',body:JSON.stringify({p_match:id,p_coach:coach})}),{ENDZONE_DB_SERVICE_KEY:'server-only'},async()=>Response.json({message:'private detail',hint:'secret'}, {status:400}));
  expect(r.status).toBe(503);expect(await r.json()).toEqual({error:'BRIDGE_UNAVAILABLE'});
 });
});

describe('Cloudflare runtime limits',()=>{
 // Cloudflare throws on redirect:'error' before sending anything, which silently cut Career off from the database.
 it('never follows a redirect with the credentials and only uses options the runtime accepts',async()=>{
  const seen:unknown[]=[];const fetcher:typeof fetch=async(_u,init)=>{seen.push(init?.redirect);return new Response(null,{status:302,headers:{location:'https://example.com/'}});};
  const r=await careerBridge(new Request('https://endzone-db.internal/league-advance',{method:'POST',body:'{"p_limit":1}'}),{ENDZONE_DB_SERVICE_KEY:'server-only'},fetcher);
  expect(r.status).toBe(503);
  expect(await verifiedAccount('a.b.c',{ENDZONE_ACCOUNT_KEY:'a'.repeat(64),ENDZONE_AUTH_PUBLIC_KEY:'k'},fetcher)).toBeNull();
  expect(seen).toEqual(['manual','manual']);
 });
});

describe('league runner bridge paths',()=>{
 it('forwards only bounded batch sizes to the fixed runner RPCs',async()=>{
  const calls:{rpc:string;body:unknown}[]=[];
  const fetcher:typeof fetch=async(url,init)=>{const rpc=String(url).split('/').pop()!;calls.push({rpc,body:JSON.parse(String(init?.body))});
   return Response.json(rpc==='endzone_runtime_league_due'||rpc==='endzone_runtime_zb_due'?[{matchId:id,coach},{matchId:'not-a-uuid',coach},{matchId:id}]:3);};
  const client=new CareerDbClient({fetch:req=>careerBridge(req,{ENDZONE_DB_SERVICE_KEY:'server-only'},fetcher)});
  expect(await client.leagueDue(10)).toEqual([{matchId:id,coach}]);
  expect(await client.leagueAdvance(20)).toBe(3);
  expect(calls).toEqual([{rpc:'endzone_runtime_league_due',body:{p_limit:10}},{rpc:'endzone_runtime_league_advance',body:{p_limit:20}}]);
  const post=(path:string,body:unknown)=>careerBridge(new Request('https://endzone-db.internal/'+path,{method:'POST',body:JSON.stringify(body)}),{ENDZONE_DB_SERVICE_KEY:'server-only'},fetcher);
  for(const bad of [{},{p_limit:0},{p_limit:51},{p_limit:'5'},{p_limit:2.5}])expect((await post('league-due',bad)).status).toBe(400);
  expect((await post('league-advance',{p_limit:101})).status).toBe(400);
  expect((await post('zb-due',{p_limit:51})).status).toBe(400);
  expect(calls.length).toBe(2);
  // Step 109: ZoneBowl computer games due, same bounded shape.
  expect(await client.zoneBowlDue(5)).toEqual([{matchId:id,coach}]);
  expect(calls.at(-1)).toEqual({rpc:'endzone_runtime_zb_due',body:{p_limit:5}});
 });
});

