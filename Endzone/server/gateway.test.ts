import {describe,it,expect,vi} from 'vitest';
import worker from './worker';
type Env=Parameters<typeof worker.fetch>[1];
function env(success=true){
 const limit=vi.fn(async()=>({success}));
 const forward=vi.fn(async()=>Response.json({ok:true}));
 const ns={idFromName:(x:string)=>x,idFromString:(x:string)=>x,newUniqueId:()=>({toString:()=> 'a'.repeat(64)}),get:()=>({fetch:forward})};
 return {value:{ENDZONE_PREVIEW_ENABLED:'true',ENDZONE_TRAFFIC:{limit},ENDZONE_ROOMS:ns,ENDZONE_REGISTRY:ns} satisfies Env,limit,forward};
}
const request=(path:string,method='GET',auth=true)=>new Request('https://preview.test'+path,{method,headers:{Origin:'https://playvolt-endzone-preview.pages.dev','CF-Connecting-IP':'test-ip',...(auth?{Authorization:'Bearer '+'b'.repeat(64)}:{})}});
describe('public preview gateway',()=>{
 it('applies CORS to health and disabled responses',async()=>{const f=env();const h=await worker.fetch(request('/health'),f.value);expect(h.headers.get('Access-Control-Allow-Origin')).toBe('https://playvolt-endzone-preview.pages.dev');expect((await h.json()).enabled).toBe(true);const r=await worker.fetch(request('/rooms','POST'),{...f.value,ENDZONE_PREVIEW_ENABLED:'false'});expect(r.status).toBe(503);expect(f.forward).not.toHaveBeenCalled();});
 it('rejects rate-limited traffic before invoking a room or registry',async()=>{const f=env(false);const r=await worker.fetch(request('/rooms','POST'),f.value);expect(r.status).toBe(429);expect(f.forward).not.toHaveBeenCalled();expect(f.limit.mock.calls.length).toBe(1);});
 it('requires bearer credentials and checks both traffic limits before forwarding',async()=>{const f=env();expect((await worker.fetch(request('/rooms','POST',false),f.value)).status).toBe(403);expect(f.forward).not.toHaveBeenCalled();const result=await worker.fetch(request('/rooms/123456/join','POST'),f.value);expect(result.status).toBe(200);expect(f.limit.mock.calls.length).toBe(3);expect(f.forward).toHaveBeenCalledTimes(1);const forwarded=(f.forward.mock.calls as unknown as Request[][])[0][0];expect(new URL(forwarded.url).pathname).toBe('/join/123456');});
 it('forwards bounded JSON with rewritten headers, rejecting oversized or malformed bodies',async()=>{
 const f=env(),headers={Authorization:'Bearer '+'b'.repeat(64),'CF-Connecting-IP':'test','Content-Type':'application/json'};
 const call=(body:string)=>worker.fetch(new Request('https://preview.test/rooms',{method:'POST',headers,body}),f.value);
 expect((await call(JSON.stringify({name:'Alpha',allowSpectators:true}))).status).toBe(200);
 const forwarded=(f.forward.mock.calls as unknown as Request[][])[0][0];expect(await forwarded.json()).toEqual({name:'Alpha',allowSpectators:true});
 expect((await call('{')).status).toBe(400);expect((await call(JSON.stringify({name:'x'.repeat(2048)}))).status).toBe(400);
 expect(f.forward).toHaveBeenCalledTimes(1);
 });
 it('rejects unsupported methods without contacting a room',async()=>{const f=env();expect((await worker.fetch(request('/rooms/'+'a'.repeat(64)+'/state','POST'),f.value)).status).toBe(405);expect(f.forward).not.toHaveBeenCalled();});
});

describe('registered career gateway',()=>{
 const match='10000000-0000-4000-8000-000000000100',path='/career/matches/'+match+'/state';
 const account={ENDZONE_AUTH_PUBLIC_KEY:'test',ENDZONE_ACCOUNT_KEY:'a'.repeat(64)};
 const req=(p:string,method='GET',body?:string,token='a.b.c')=>new Request('https://preview.test'+p,{method,headers:{Origin:'https://playvolt-endzone-preview.pages.dev','CF-Connecting-IP':'test-ip',Authorization:'Bearer '+token,'X-Endzone-Verified-Account':'spoof'},body});
 it('fails closed when career is disabled and never forwards initialization or settlement',async()=>{
  const f=env(),value={...f.value,...account,ENDZONE_REGISTERED_MATCHES:f.value.ENDZONE_ROOMS};
  expect((await worker.fetch(req(path),value)).status).toBe(503);
  expect((await worker.fetch(req('/career/matches/'+match+'/initialize','POST','{}'),{...value,ENDZONE_CAREER_ENABLED:'true'})).status).toBe(404);
  expect((await worker.fetch(req('/career/matches/'+match+'/settle','POST','{}'),{...value,ENDZONE_CAREER_ENABLED:'true'})).status).toBe(404);
  // The background league runner's kickoff action is binding-only.
  expect((await worker.fetch(req('/career/matches/'+match+'/run','POST',JSON.stringify({coach:match})),{...value,ENDZONE_CAREER_ENABLED:'true'})).status).toBe(404);
  expect(f.forward).not.toHaveBeenCalled();
 });
 it('forwards only bounded coach commands and original JWT to the isolated object',async()=>{
  const f=env(),value={...f.value,...account,ENDZONE_CAREER_ENABLED:'true',ENDZONE_REGISTERED_MATCHES:f.value.ENDZONE_ROOMS};
  expect((await worker.fetch(req(path,'GET',undefined,'b'.repeat(64)),value)).status).toBe(401);
  expect((await worker.fetch(req(path,'POST','{}'),value)).status).toBe(405);
  expect((await worker.fetch(req(path.replace('/state','/choose'),'POST','{'),value)).status).toBe(400);
  expect((await worker.fetch(req(path.replace('/state','/choose'),'POST',JSON.stringify({round:1,requestId:'first',choice:'zone'})),value)).status).toBe(200);
  const forwarded=(f.forward.mock.calls as unknown as Request[][])[0][0];
  expect(new URL(forwarded.url).pathname).toBe('/'+match+'/choose');
  expect(forwarded.headers.get('Authorization')).toBe('Bearer a.b.c');
  expect(forwarded.headers.has('X-Endzone-Verified-Account')).toBe(false);
  expect(await forwarded.json()).toEqual({round:1,requestId:'first',choice:'zone'});
 });
});
