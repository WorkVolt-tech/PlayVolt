// Real ordinary room lifecycle + browser enemy actors. RPC fixture models the
// deployed transaction contract, without touching shared accounts or database.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const records=new Map(),seenHits=new Set(),errors=[],requests=[];let unavailable=false,leader='a',huntEnabled=false,itemEnabled=false,itemFound=false,rescueEnabled=false,rescueFound=false,relicEnabled=false,relicFound=false;const joined=new Set(),huntReads=new Set();
const huntId=id=>'00000000-0000-0000-0000-00000000000'+id;
async function client(id){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.exposeFunction('__partyEnemyAuditRPC',(name,args)=>{
  if(['soul_harvest_sync_pose','soul_harvest_campaign_item_pose','soul_harvest_campaign_rescue_pose','soul_harvest_campaign_relic_pose'].includes(name)){
   joined.add(id);
   const pose=args.pose_in;
   if(itemEnabled&&id==='a'&&pose?.map==='wood1'&&Math.abs(pose.x-2010)<45&&Math.abs(pose.y-404)<60)itemFound=true;
   const isRelic=name==='soul_harvest_campaign_relic_pose',isRescue=name==='soul_harvest_campaign_rescue_pose'||isRelic;
   const proof=args.rescue_in;
   if(rescueEnabled&&isRescue&&id==='a'&&proof?.quest==='mortimer'){
    assert.deepEqual(proof,{map:'crypt1',quest:'mortimer',journey:0,room:'room-fixture'});
    assert.equal(pose.map,'crypt1');assert.ok(Math.abs(pose.x-1000)<260);rescueFound=true;
   }
   if(relicEnabled&&isRelic&&id==='a'&&args.relic_in?.relic==='road1#0'){
    assert.deepEqual(args.relic_in,{map:'road1',relic:'road1#0',journey:0,room:'room-fixture'});assert.equal(pose.map,'road1');assert.ok(Math.abs(pose.x-1275)<260);relicFound=true;
   }
   return {data:{party:'room-fixture',peers:[],...(isRelic?{campaignRelics:relicEnabled&&relicFound&&id==='b'?[{map:'road1',relic:'road1#0',region:'road',journey:0}]:[],relicAccepted:!!(relicEnabled&&relicFound&&args.relic_in&&id==='a')}: {}),...(name.includes('campaign_item')||isRescue?{campaignItems:itemEnabled&&itemFound&&['a','b'].includes(id)?[{map:'wood1',quest:'aldric',journey:0}]:[]}: {}),...(isRescue?{campaignRescues:rescueEnabled&&rescueFound&&id==='b'?[{map:'crypt1',quest:'mortimer',journey:0}]:[],rescueAccepted:!!(rescueEnabled&&rescueFound&&proof&&id==='a')}: {})},error:null};
  }
  if(name==='soul_harvest_campaign_hunt_claims'){
   huntReads.add(id);assert.deepEqual(args.ids,[huntId(id)]);
   return {data:[{id:huntId(id),context:{journey:0,quests:['ober']}}],error:null};
  }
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
  return {data:{party:'room-fixture',leader:id===leader,size:joined.size,enemies:[...rows.values()],attacks:[],xpClaims:huntEnabled&&args.map_in==='keep1'&&rows.get('s2')?.hp===0?[{id:huntId(id),map:'keep1',enemy:'s2',xp:10,generation:0,loot:{}}]:[]},error:null};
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
 // Shared hunt enrollment uses owned receipt context, never copies the host save.
 huntEnabled=true;
 for(const [i,p] of four.entries())await p.evaluate(i=>{
  const d=window.soulHarvest.debug;d.loadMap('keep1');d.player.iframes=1e6;
  const q=d.world.prog;q.journey=0;q.quests=i===0?{ober:'active'}:i===2?{ober:'done'}:{};q.qkills={ober:i===0?2:i===2?6:0};
 },i);
 for(const p of four)await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies')&&window.soulHarvest.debug.game.enemies.some(e=>e.partyKey==='s2'&&!e.dead&&e.sharedManaged));
 await d.evaluate(()=>window.soulHarvest.debug.game.enemies.find(e=>e.partyKey==='s2').hit(10000));
 for(const [i,p] of four.entries())await until(p,({i,id})=>{const q=window.soulHarvest.debug.world.prog;return q.flags['shared_progress_'+id]&&q.qkills.ober===[3,1,6,1][i];},{i,id:huntId('abcd'[i])});
 await b.waitForTimeout(500);
 for(const [i,p] of four.entries()){
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('soulHarvest.save.v1')));
  assert.equal(saved.qkills.ober,[3,1,6,1][i]);
  assert.equal(saved.quests.ober,i===2?'done':'active');
 }
 assert.equal(huntReads.size,4);
 console.log('FOUR_PLAYER_SHARED_HUNT '+JSON.stringify({credits:[3,1,6,1],personalSaves:true,replaySafe:true,fixtureTransport:true}));
 huntEnabled=false;
 // Original collection path plus independently persisted owned party receipts.
 itemEnabled=true;
 for(const [i,p] of four.entries())await p.evaluate(i=>{
  const d=window.soulHarvest.debug;d.loadMap('wood1');d.player.iframes=1e6;
  const q=d.world.prog;q.journey=i===3?1:0;q.visited.add('road1');
  q.quests.aldric=i===0?'active':i===2?'done':undefined;q.qitems.delete('aldric');
 },i);
 for(const p of four)await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'));
 // Keep collector at the original shelf and deliver repeated owned receipts.
 await a.evaluate(()=>{const d=window.soulHarvest.debug;d.player.x=2010;d.player.y=404;d.player.vx=0;d.player.vy=0;});
 for(const p of [a,b])await until(p,()=>window.soulHarvest.debug.world.prog.qitems.has('aldric'));
 await b.waitForTimeout(2200);
 for(const [i,p] of four.entries()){
  const q=await p.evaluate(()=>{const d=window.soulHarvest.debug;return {items:[...d.world.prog.qitems],state:d.world.prog.quests.aldric,saved:JSON.parse(localStorage.getItem('soulHarvest.save.v1')).qitems};});
  assert.equal(q.items.includes('aldric'),i<2);
  if(i<2){assert.equal(q.state,'active');assert.equal(q.saved.filter(x=>x==='aldric').length,1);}
 }
 console.log('FOUR_PLAYER_SHARED_ITEMS '+JSON.stringify({eligible:[true,true,false,false],replaySafe:true,personalSaves:true,fixtureTransport:true}));
 itemEnabled=false;
 // Rescue uses the original attack / barrier collision, not a fabricated local completion.
 rescueEnabled=true;
 for(const [i,p] of four.entries())await p.evaluate(i=>{
  const d=window.soulHarvest.debug;d.loadMap('crypt1');d.player.iframes=1e6;
  const q=d.world.prog;q.journey=i===3?1:0;q.visited.add('crypt1');
  q.quests.mortimer=i===0?'active':i===2?'done':undefined;q.broken.delete('cage_mortimer');
 },i);
 for(const p of four)await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'));
 const cageState=p=>p.evaluate(()=>{const d=window.soulHarvest.debug,b=d.world.breakables.find(x=>x.id==='cage_mortimer');return b?.left||0;});
 assert.equal(await cageState(a),4);assert.equal(await cageState(b),4);
 await a.evaluate(()=>{const d=window.soulHarvest.debug;d.player.x=954;d.player.y=550;d.player.dir=1;d.player.vx=0;d.player.vy=0;});
 for(let left=4;left>0;left--){
  await until(a,()=>!window.soulHarvest.debug.player.atk);
  await a.evaluate(()=>{const d=window.soulHarvest.debug;d.player.x=954;d.player.y=550;d.player.dir=1;d.player.startAttack(false);});
  await until(a,left=>{const d=window.soulHarvest.debug,b=d.world.breakables.find(x=>x.id==='cage_mortimer');return (b?.left||0)<left;},left);
 }
 await until(b,()=>{const d=window.soulHarvest.debug;return d.world.prog.broken.has('cage_mortimer')&&!d.world.breakables.some(b=>b.id==='cage_mortimer')&&!d.platforms.some(p=>p.cracked&&p.wx===976&&p.y===522);});
 await b.waitForTimeout(2200);
 for(const [i,p] of four.entries()){
  const q=await p.evaluate(()=>{const d=window.soulHarvest.debug;return {broken:d.world.prog.broken.has('cage_mortimer'),state:d.world.prog.quests.mortimer,saved:JSON.parse(localStorage.getItem('soulHarvest.save.v1')).broken};});
  assert.equal(q.broken,i<2);if(i<2){assert.equal(q.state,'active');assert.equal(q.saved.filter(x=>x==='cage_mortimer').length,1);}
 }
 assert.equal(rescueFound,true);assert.equal(await cageState(c),4);assert.equal(await cageState(d),4);
 console.log('FOUR_PLAYER_SHARED_RESCUE '+JSON.stringify({eligible:[true,true,false,false],originalHits:4,barrierRemoved:true,personalSaves:true,replaySafe:true,fixtureTransport:true}));
 rescueEnabled=false;
 // Collect a real map relic, preserve each seat's own adventure gates.
 relicEnabled=true;
 for(const [i,p] of four.entries())await p.evaluate(i=>{
  const d=window.soulHarvest.debug,q=d.world.prog;
  q.journey=i===3?1:0;q.relics=new Set(i===1?['road2#0']:i===2?['road1#0']:[]);
  q.kills.road=i===1?100:0;delete q.flags.trial_road;if(i===2)q.flags.trial_road=true;
  d.player.level=i===0?1:20;d.loadMap('road1');d.player.iframes=1e6;
 },i);
 for(const p of four)await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'));
 const beforeGold=await b.evaluate(()=>window.soulHarvest.debug.world.prog.gold);
 await a.evaluate(()=>{const d=window.soulHarvest.debug;d.player.x=1275;d.player.y=174;d.player.vx=0;d.player.vy=0;});
 await until(a,()=>window.soulHarvest.debug.world.prog.relics.has('road1#0'));
 await until(b,()=>{const d=window.soulHarvest.debug;return d.world.prog.relics.has('road1#0')&&d.world.prog.flags.trial_road&&!d.world.relics.some(x=>x.id==='road1#0');});
 await b.waitForTimeout(2200);
 for(const [i,p] of four.entries()){
  const r=await p.evaluate(()=>{const d=window.soulHarvest.debug;return {ids:[...d.world.prog.relics],flag:!!d.world.prog.flags.trial_road,gold:d.world.prog.gold,saved:JSON.parse(localStorage.getItem('soulHarvest.save.v1')).relics};});
  assert.equal(r.ids.includes('road1#0'),i!==3);assert.equal(r.flag,i===1||i===2);
  if(i<2)assert.equal(r.saved.filter(x=>x==='road1#0').length,1);
  if(i===1)assert.equal(r.gold,beforeGold+100);
 }
 assert.equal(relicFound,true);
 console.log('FOUR_PLAYER_SHARED_RELICS '+JSON.stringify({eligible:[true,true,false,false],personalGates:true,replaySafe:true,fixtureTransport:true}));
 relicEnabled=false;
 for(const p of four)await p.evaluate(()=>window.soulHarvest.debug.loadMap('road1'));
 for(const p of four)await until(p,()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'));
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
