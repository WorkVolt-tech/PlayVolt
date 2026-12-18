import {describe,it,expect} from 'vitest';
import {runLeagues,RUNNER_DUE_LIMIT} from './leagueRunner';
import worker from './worker';
const a='10000000-0000-4000-8000-0000000000a1',b='10000000-0000-4000-8000-0000000000b2',coach='10000000-0000-4000-8000-000000000001';
function setup(opts:{dueFails?:boolean;failMatch?:string}={}){
 const calls:string[]=[],runs:{name:string;url:string;body:unknown}[]=[];
 const db={fetch:async(req:Request)=>{const path=new URL(req.url).pathname;calls.push(path+':'+JSON.stringify(await req.json()));
  if(path==='/league-due')return opts.dueFails?Response.json({error:'BRIDGE_UNAVAILABLE'},{status:503}):Response.json({data:[{matchId:a,coach},{matchId:b,coach}]});
  return Response.json({data:2});}};
 const ns={idFromName:(n:string)=>n,get:(name:unknown)=>({fetch:async(req:Request)=>{const body=await req.json();runs.push({name:String(name),url:req.url,body});
  return Response.json({started:true},{status:req.url.includes(opts.failMatch??'none')?503:200});}})};
 return {calls,runs,env:{ENDZONE_CAREER_ENABLED:'true',ENDZONE_CAREER_DB:db,ENDZONE_REGISTERED_MATCHES:ns}};
}
describe('background league runner',()=>{
 it('is a no-op unless the career runtime and its bridge are configured',async()=>{
  const {calls,runs,env}=setup();
  for(const off of [{...env,ENDZONE_CAREER_ENABLED:'false'},{...env,ENDZONE_CAREER_DB:undefined},{...env,ENDZONE_REGISTERED_MATCHES:undefined}])
   expect((await runLeagues(off)).enabled).toBe(false);
  expect(calls).toEqual([]);expect(runs).toEqual([]);
 });
 it('kicks off each due fixture in its own match object, then advances brackets',async()=>{
  const {calls,runs,env}=setup({failMatch:b});
  const r=await runLeagues(env);
  expect(r).toMatchObject({enabled:true,due:2,started:1,failed:1,advanced:2});
  expect(runs.map(x=>[x.name,x.url,x.body])).toEqual([
   ['endzone-career-v1:'+a,'https://endzone.internal/'+a+'/run',{coach}],
   ['endzone-career-v1:'+b,'https://endzone.internal/'+b+'/run',{coach}]]);
  expect(calls).toEqual(['/league-due:{"p_limit":'+RUNNER_DUE_LIMIT+'}','/league-advance:{"p_limit":20}']);
 });
 it('still advances brackets when the due lookup fails',async()=>{
  const {calls,runs,env}=setup({dueFails:true});
  const r=await runLeagues(env);
  expect(r.advanced).toBe(2);expect(r.errors[0]).toBe('due:BRIDGE_UNAVAILABLE');expect(runs).toEqual([]);
  expect(calls.at(-1)).toContain('/league-advance');
 });
 it('is wired to the Worker cron handler',async()=>{
  const {runs,env}=setup();
  const waits:Promise<unknown>[]=[];
  await worker.scheduled({},env as never,{waitUntil:p=>{waits.push(p);}});
  await Promise.all(waits);expect(runs.length).toBe(2);
 });
});
