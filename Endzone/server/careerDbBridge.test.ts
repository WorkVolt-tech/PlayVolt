import {describe,it,expect} from 'vitest';
import {careerBridge} from './careerDbBridge';
import {CareerDbClient} from './careerDbClient';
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
