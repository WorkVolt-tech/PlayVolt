// Real ordinary room lifecycle + browser enemy actors. RPC fixture models the
// deployed transaction contract, without touching shared accounts or database.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const records=new Map(),seenHits=new Set(),errors=[],requests=[];let unavailable=false,leader='a';const joined=new Set();
async function client(id){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.exposeFunction('__partyEnemyAuditRPC',(name,args)=>{
  if(name==='soul_harvest_sync_pose'){joined.add(id);return {data:{party:'room-fixture',peers:[]},error:null};}
  if(name!=='soul_harvest_combat_sync')throw Error('Unexpected RPC '+name);
  requests.push({id,map:args.map_in,seeds:args.seeds_in.length,hits:args.hits_in.length});
  if(unavailable)return {data:null,error:null};
  const rows=records.get(args.map_in)||new Map();records.set(args.map_in,rows);
  if(id===leader)for(const s of args.seeds_in){
   if(s.key==='attack_event')continue;
   const old=rows.get(s.key);
   if(!old)rows.set(s.key,{key:s.key,hp:s.hp,maxHp:s.hp,x:s.x,y:s.y,homeX:s.homeX,homeY:s.homeY,generation:s.generation,pose:s.pose});
   else if(old.hp>0&&old.generation===s.generation)Object.assign(old,{x:s.x,y:s.y,pose:s.pose});
  }
  for(const hit of args.hits_in){
   const row=rows.get(hit.key);
   if(row&&row.generation===hit.generation&&row.hp>0&&!seenHits.has(hit.id)){seenHits.add(hit.id);row.hp=Math.max(0,row.hp-hit.damage);}
  }
  return {data:{party:'room-fixture',leader:id===leader,size:joined.size,enemies:[...rows.values()],attacks:[],xpClaims:[]},error:null};
 });
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Play as guest',exact:true}).click();
 await p.getByRole('button',{name:'♂ Male',exact:true}).click();
 await p.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await p.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await p.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await p.waitForFunction(()=>!!window.soulHarvest?.debug?.game);
 await p.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 await p.evaluate(id=>{const h=window.soulHarvest,d=h.debug;d.player.level=id==='a'?1:20;d.loadMap('road1');d.player.iframes=1e6;
  window.__stopPartyEnemyAudit=window.__partyEnemyAuditStart();},id);
 await p.waitForFunction(()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'),{},{timeout:15000});
 return p;
}
const actors=p=>p.evaluate(()=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead).map(e=>({key:e.partyKey,generation:e.sharedGeneration,hp:e.hp,maxHp:e.maxHp,type:e.type.label})).sort((a,b)=>a.key.localeCompare(b.key)));
const until=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:12000});
try{
 const a=await client('a'),b=await client('b'),c=await client('c'),d=await client('d');
 const four=[a,b,c,d],original=await actors(a);assert.ok(original.length>=2);assert.equal(joined.size,4);
 for(const p of four)assert.deepEqual(await actors(p),original);
 assert.ok(requests.some(r=>r.id==='a'&&r.seeds===0));assert.ok(requests.every(r=>r.id!=='b'||r.seeds===0),'follower sent its own spawn seeds');
 const key=original.find(e=>e.key.startsWith('s')).key;
 // Drive a hit through the real client damage outbox, not local HP subtraction.
 await d.evaluate(key=>{const d=window.soulHarvest.debug,e=d.game.enemies.find(e=>e.partyKey===key);e.hit(10000);},key);
 for(const p of four)await until(p,key=>!window.soulHarvest.debug.game.enemies.some(e=>e.partyKey===key&&!e.dead),key);
 assert.equal(records.get('road1').get(key).hp,0);assert.ok(seenHits.size>=1);
 // A late map revisit cannot recreate an already-dead enemy.
 await b.evaluate(()=>window.soulHarvest.debug.loadMap('road1'));
 await until(b,key=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies')&&!window.soulHarvest.debug.game.enemies.some(e=>e.partyKey===key&&!e.dead),key);
 // Server alone authorizes the next generation.
 const row=records.get('road1').get(key);Object.assign(row,{generation:1,hp:row.maxHp,x:row.homeX,y:row.homeY,pose:{}});
 for(const p of four)await until(p,key=>window.soulHarvest.debug.game.enemies.filter(e=>e.partyKey===key&&!e.dead&&e.sharedGeneration===1).length===1,key);
 for(const p of four)assert.deepEqual(await actors(p),await actors(a));
 console.log('FOUR_PLAYER_ORDINARY_COOP '+JSON.stringify({clients:4,fourthSeatKill:true,sharedRespawn:true,fixtureTransport:true}));
 await c.context().close();await d.context().close();joined.delete('c');joined.delete('d');
 // Transfer encounter ownership without generating a second roster.
 leader='b';for(const p of [a,b])await until(p,expected=>window.__partyEnemyAuditStatus?.includes(expected),p===b?'encounter host':'following encounter');
 unavailable=true;
 for(const p of [a,b])await until(p,()=>window.__partyEnemyAuditStatus?.includes('Waiting for confirmed')||window.__partyEnemyAuditStatus?.includes('delayed'));
 const before=await actors(b);
 await b.evaluate(key=>window.soulHarvest.debug.game.enemies.find(e=>e.partyKey===key)?.hit(10000),key);
 assert.deepEqual(await actors(b),before,'disconnected client applied local damage');
 unavailable=false;
 for(const p of [a,b])await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'));
 assert.deepEqual(await actors(a),await actors(b));
 // Actual enemy visual snapshot from current leader to follower.
 await b.evaluate(key=>{const e=window.soulHarvest.debug.game.enemies.find(e=>e.partyKey===key);e.frozen=1600;e.broken=1600;e.marks=[{x:e.wx,y:e.y+20}];e.ring={max:96,life:260,col:'#ff9911'};},key);
 await until(a,key=>{const e=window.soulHarvest.debug.game.enemies.find(e=>e.partyKey===key);return e?.frozen>0&&e?.broken>0&&e?.marks?.length===1;},key);
 // Both clients enter the original arena; only its room leader may seed a wave.
 await b.evaluate(()=>window.soulHarvest.debug.loadMap('trial'));
 await a.evaluate(()=>window.soulHarvest.debug.loadMap('trial'));
 for(const p of [a,b])await until(p,()=>window.soulHarvest.debug.game.wave===1&&window.soulHarvest.debug.game.enemies.filter(e=>!e.dead&&e.sharedManaged).length===3);
 assert.deepEqual(await actors(a),await actors(b));assert.ok(requests.every(r=>r.map!=='trial'||r.id!=='a'||r.seeds===0));
 for(const p of [a,b])await until(p,()=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead&&!e.hidden&&!e.sharedSpawnDelay).length===3);
 await a.evaluate(()=>{for(const e of window.soulHarvest.debug.game.enemies)if(!e.dead)e.hit(10000);});
 for(const p of [a,b])await until(p,()=>window.soulHarvest.debug.game.wave===2&&window.soulHarvest.debug.game.enemies.filter(e=>!e.dead&&e.sharedManaged).length===4);
 assert.deepEqual(await actors(a),await actors(b));
 console.log('TRIAL_SHARED_WAVES '+JSON.stringify({wave1:3,wave2:4,sharedEnemyVisuals:true}));
 // Bone Pit regression: interrupted windup and confirmed boss death over the room RPC.
 for(const p of [a,b])await p.evaluate(()=>window.soulHarvest.debug.loadMap('crypt2'));
 for(const p of [a,b])await until(p,()=>window.soulHarvest.debug.game.enemies.some(e=>e.bossDef?.flag==='bone_colossus'&&e.sharedManaged&&!e.dead));
 await b.evaluate(()=>{const d=window.soulHarvest.debug,e=d.game.enemies.find(e=>e.bossDef?.flag==='bone_colossus');e.state='windup';e.stateT=0;e.atk=null;e.hitFlash=100;e.draw();e.begin(e.type.attacks.smash);e.hit(1000000);});
 for(const p of [a,b])await until(p,()=>!window.soulHarvest.debug.game.enemies.some(e=>e.bossDef?.flag==='bone_colossus'&&!e.dead));
 assert.equal(records.get('crypt2').get('boss_bone_colossus').hp,0);
 await b.waitForTimeout(1000);
 assert.deepEqual(errors,[]);
 console.log('BONE_PIT_SHARED_BOSS_DEATH '+JSON.stringify({windup:true,confirmedDeath:true,clients:2}));
 console.log('ORDINARY_PARTY_ENEMY_AUDIT '+JSON.stringify({enemies:original.length,lateJoin:true,death:true,mapRevisit:true,respawnGeneration:1,hostHandoff:true,disconnectRecovery:true,liveDatabase:false}));
}finally{await browser.close();}
