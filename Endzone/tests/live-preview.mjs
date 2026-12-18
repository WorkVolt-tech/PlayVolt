// Live, isolated preview only. Two independent credentials; no account or persistent rewards.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const BASE='https://playvolt-endzone-room-preview.ancmarx.workers.dev';
const ORIGIN='https://playvolt-endzone-preview.pages.dev';
const first=randomBytes(32).toString('hex'),second=randomBytes(32).toString('hex'),spectator=randomBytes(32).toString('hex');
let id;
async function request(path,token,body,status=200){
 const headers={Origin:ORIGIN,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})};
 const response=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const data=await response.json();assert.equal(response.status,status,path.replace(/[0-9a-f]{64}/g,'[room]').replace(/\/[0-9]{6}\//g,'/[code]/')+' status '+(data.error??''));
 assert.equal(response.headers.get('Access-Control-Allow-Origin'),ORIGIN,path+' CORS');
 return data;
}
// A legal penalty can hold football.playNumber until the non-offending coach
// makes the decision. Exercise that real branch, rather than assuming no foul.
async function decidePenalty(path,view){
 const pending=view.state.penalty;if(!pending)return view;
 const owner=pending.team==='home'?first:second,other=owner===first?second:first;
 assert.ok(pending.options?.declined);
 await request(path+'/penalty',other,{round:pending.round,decision:'accept'},403);
 const settled=await request(path+'/penalty',owner,{round:pending.round,decision:'accept'});
 assert.equal(settled.state.penalty,null);assert.equal(settled.state.penaltyDecision,'accept');
 console.log('Live coach penalty decision verified.');
 return settled;
}
try{
 const health=await request('/health');assert.equal(health.enabled,true);assert.equal(health.protocol,2);
 if(health.accounts){const rejected=await request('/rooms','a.b.c',{name:'Invalid account'},401);assert.equal(rejected.error,'ACCOUNT_AUTH_REQUIRED');console.log('Live registered endpoint rejected invalid authentication.');}
 const created=await request('/rooms',first,{name:'QA Home',allowSpectators:true},201);id=created.roomId;
 assert.match(created.roomCode,/^\d{6}$/);assert.match(id,/^[0-9a-f]{64}$/);
 const joined=await request('/rooms/'+created.roomCode+'/join',second,{name:'QA Away'},201);
 assert.equal(joined.roomId,id);assert.equal(joined.state.team,'away');
 const path='/rooms/'+id;
 if(health.spectators){const watched=await request('/rooms/'+created.roomCode+'/watch',spectator,{});assert.equal(watched.state.spectator,true);assert.equal(watched.state.team,null);}
 await request(path+'/state',null,undefined,403);
 const lockedFirst=await request(path+'/choose',first,{round:1,requestId:'home-1',play:'inside-run'});
 assert.equal(lockedFirst.state.match.ownPlay,'inside-run');
 const privateView=await request(path+'/state',second);assert.equal(privateView.state.match.ownPlay,null);assert.equal(privateView.state.match.revealed,null);
 if(health.spectators){const watch=await request(path+'/watch-state',spectator);assert.equal(watch.state.match.ownPlay,null);assert.equal(watch.state.match.revealed,null);assert.deepEqual(watch.state.match.options,[]);await request(path+'/choose',spectator,{round:1,requestId:'watcher',play:'zone'},403);await request(path+'/leave',spectator,{},403);}
 const locked=await decidePenalty(path,await request(path+'/choose',second,{round:1,requestId:'away-1',play:'zone'}));
 assert.equal(locked.state.football.playNumber,1);
 const [a,b]=await Promise.all([request(path+'/replay',first),request(path+'/replay',second)]);
 assert.deepEqual(a,b);assert.equal(a.play.replay.frames[0].players.length,22);
 if(health.spectators){assert.deepEqual(await request(path+'/watch-replay',spectator),a);await request(path+'/unwatch',spectator,{});await request(path+'/watch-state',spectator,undefined,403);console.log('Live read-only spectator privacy, replay and leave verified.');}
 const restored=await request(path+'/state',first);assert.deepEqual(restored.state.football,locked.state.football);
 const retry=await request(path+'/choose',second,{round:1,requestId:'away-1',play:'zone'});
 assert.deepEqual(retry.state.football,locked.state.football);
 await request(path+'/next',first,{round:1});
 const next=await request(path+'/next',second,{round:1});assert.equal(next.state.match.round,2);assert.deepEqual(next.state.football,locked.state.football);
 const side=next.state.football.possession==='home'?first:second,other=side===first?second:first;
 const options=(await request(path+'/state',side)).state.match.options;
 await request(path+'/choose',side,{round:2,requestId:'offense-2',play:options[0]});
 const secondPlay=await decidePenalty(path,await request(path+'/choose',other,{round:2,requestId:'defense-2',play:'man'}));
 assert.equal(secondPlay.state.football.playNumber,2);
 // Bounded preview stress: consecutive plays with concurrent choices, reads and ready commands.
 let settled=secondPlay.state;
 for(let round=3;round<=8&&settled.canContinue;round++){
   await Promise.all([request(path+'/next',first,{round:round-1}),request(path+'/next',second,{round:round-1})]);
   const [one,two]=await Promise.all([request(path+'/state',first),request(path+'/state',second)]);
   assert.equal(one.state.match.round,round);assert.equal(two.state.match.round,round);
   assert.deepEqual(one.state.football,two.state.football);
   const pick=(view)=>{assert.ok(view.state.match.options.length);return view.state.match.options[0];};
   const commands=[{round,requestId:'qa-home-'+round,play:pick(one)},{round,requestId:'qa-away-'+round,play:pick(two)}];
   await Promise.all([request(path+'/choose',first,commands[0]),request(path+'/choose',second,commands[1])]);
   await decidePenalty(path,await request(path+'/state',first));
   const [stateA,stateB,replayA,replayB]=await Promise.all([request(path+'/state',first),request(path+'/state',second),request(path+'/replay',first),request(path+'/replay',second)]);
   assert.deepEqual(stateA.state.football,stateB.state.football);assert.deepEqual(replayA,replayB);assert.equal(stateA.state.football.playNumber,round);
   settled=stateA.state;
   const retry=await request(path+'/choose',first,commands[0]);assert.deepEqual(retry.state.football,settled.football);
 }
 console.log('Bounded concurrent multi-play stress passed; plays:',settled.football.playNumber);
 await request(path+'/leave',first,{});
 await request(path+'/state',second,undefined,404);id=undefined;
 if(health.matchmaking){const queue=health.privateQueueGroups?{queueGroup:randomBytes(16).toString('hex')}:{};const q=await request('/matchmaking',first,{name:'QA Home',...queue},201);id=q.roomId;const paired=await request('/matchmaking',second,{name:'QA Away',...queue},201);assert.equal(paired.roomId,id);assert.equal(paired.state.phase,'selection');await request('/rooms/'+id+'/leave',first,{});id=undefined;console.log('Live unranked matchmaking passed.');}
 console.log('Live preview passed: two independent guest clients, code join, privacy, authoritative replay, reconnect, idempotency, second play, cleanup.');
}finally{if(id){try{await request('/rooms/'+id+'/leave',first,{});}catch{console.error('QA room cleanup failed; temporary room expires automatically.');}}}
