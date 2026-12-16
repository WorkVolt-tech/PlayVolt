import {describe,it,expect,vi} from 'vitest';
import worker from './worker';
import {accountCredential,verifiedAccount} from './accountAuth';
const account='f1234567-1234-4123-8123-123456789abc';
const config={ENDZONE_ACCOUNT_KEY:'a'.repeat(64),ENDZONE_AUTH_PUBLIC_KEY:'public-test'};
describe('registered room authentication',()=>{
 it('verifies users against the fixed shared Auth endpoint and rejects invalid or anonymous users',async()=>{
 const f=vi.fn(async()=>Response.json({id:account,role:'authenticated',is_anonymous:false}));
 expect(await verifiedAccount('a.b.c',config,f)).toBe(account);expect(f).toHaveBeenCalledWith('https://eybzbtyfafmqbkulyvog.supabase.co/auth/v1/user',expect.objectContaining({headers:{Authorization:'Bearer a.b.c',apikey:'public-test'}}));
 expect(await verifiedAccount('a.b.c',config,async()=>Response.json({id:account,role:'authenticated',is_anonymous:true}))).toBeNull();
 expect(await verifiedAccount('a.b.c',config,async()=>new Response(null,{status:401}))).toBeNull();
 expect(await verifiedAccount('invalid',config,f)).toBeNull();
 });
 it('derives stable private per-account credentials',async()=>{const one=await accountCredential(account,config);expect(one).toMatch(/^[a-f0-9]{64}$/);expect(await accountCredential(account,config)).toBe(one);expect(await accountCredential('other',config)).not.toBe(one);});
 it('strips forged internal identity headers and never returns registered seat credentials',async()=>{
 const secret=await accountCredential(account,config);
 const forwarded:Request[]=[];const ns={idFromName:(x:string)=>x,idFromString:(x:string)=>x,newUniqueId:()=>({toString:()=> 'a'.repeat(64)}),get:()=>({fetch:async(req:Request)=>{forwarded.push(req);return Response.json({seatToken:secret,roomCode:'123456'},{status:201});}})};
 const env={...config,ENDZONE_PREVIEW_ENABLED:'true',ENDZONE_TRAFFIC:{limit:async()=>({success:true})},ENDZONE_ROOMS:ns,ENDZONE_REGISTRY:ns};
 const req=(token:string)=>new Request('https://test/rooms',{method:'POST',headers:{Authorization:'Bearer '+token,'CF-Connecting-IP':'test','X-Endzone-Verified-Account':'forged'},body:'{}'});
 await worker.fetch(req('b'.repeat(64)),env);expect(forwarded[0].headers.get('X-Endzone-Verified-Account')).toBeNull();
 const original=globalThis.fetch;vi.stubGlobal('fetch',async()=>Response.json({id:account,role:'authenticated',is_anonymous:false}));
 try{const r=await worker.fetch(req('a.b.c'),env);expect(r.status).toBe(201);expect(forwarded[1].headers.get('X-Endzone-Verified-Account')).toBe(account);expect(forwarded[1].headers.get('Authorization')).toBe('Bearer '+secret);expect(await r.json()).toEqual({roomCode:'123456',registered:true});}finally{vi.stubGlobal('fetch',original);vi.unstubAllGlobals();}
 });
});
