// Real ordinary room lifecycle + browser enemy actors. RPC fixture models the
// deployed transaction contract, without touching shared accounts or database.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const records=new Map(),seenHits=new Set(),errors=[],requests=[];let unavailable=false,leader='a';const claims={a:[],b:[]};
async function client(id){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.exposeFunction('__partyEnemyAuditRPC',(name,args)=>{
  if(name==='soul_harvest_sync_pose')return {data:{party:'room-fixture',peers:[]},error:null};
  if(name!=='soul_harvest_combat_sync'&&name!=='soul_harvest_tower_sync')throw Error('Unexpected RPC '+name);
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
   if(row&&row.generation===hit.generation&&row.hp>0&&!seenHits.has(hit.id)){seenHits.add(hit.id);row.hp=Math.max(0,row.hp-hit.damage);if(row.hp===0&&args.map_in==='ascension_tower')for(const member of ['a','b'])claims[member].push({id:randomUUID(),map:args.map_in,enemy:row.key,generation:row.generation,xp:20,loot:{type:row.pose.towerType}});}
  }
  return {data:{party:'room-fixture',leader:id===leader,size:2,enemies:[...rows.values()],attacks:[],xpClaims:args.map_in==='ascension_tower'?claims[id]:[]},error:null};
 });
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Play as guest',exact:true}).click();
 await p.getByRole('button',{name:'♂ Male',exact:true}).click();
 await p.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await p.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await p.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await p.waitForFunction(()=>!!window.soulHarvest?.debug?.game);
 await p.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 await p.evaluate(id=>{const h=window.soulHarvest,d=h.debug;d.player.level=id==='a'?1:20;d.world.prog.flags.echo_sovereign=true;d.loadMap('ascension_tower');d.player.iframes=1e6;
  window.__stopPartyEnemyAudit=window.__partyEnemyAuditStart();},id);
 await p.waitForFunction(()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'),{},{timeout:15000});
 return p;
}
const actors=p=>p.evaluate(()=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead).map(e=>({key:e.partyKey,generation:e.sharedGeneration,hp:e.hp,maxHp:e.maxHp,type:e.type.label})).sort((a,b)=>a.key.localeCompare(b.key)));
const until=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:12000});
try{
 const a=await client('a'),b=await client('b');
 const towerState=p=>p.evaluate(()=>({floor:window.soulHarvest.debug.world.tower.floor,best:window.soulHarvest.debug.world.prog.flags.tower_best||0,dust:window.soulHarvest.debug.world.prog.dust}));
 const checkFloor=async(floor,count)=>{
  for(const p of [a,b])await until(p,({floor,count})=>{const d=window.soulHarvest.debug;return d.world.tower?.floor===floor&&d.game.enemies.filter(e=>e.sharedManaged&&!e.dead).length===count;},{floor,count});
  assert.deepEqual(await actors(a),await actors(b));
 };
 for(let floor=1;floor<=5;floor++){
  const count=floor===5?1:Math.min(9,3+Math.floor(floor/3));await checkFloor(floor,count);
  if(floor===2){
   await b.evaluate(()=>window.soulHarvest.debug.loadMap('ascension_tower'));
   await checkFloor(floor,count);
   leader='b';for(const p of [a,b])await until(p,expected=>window.__partyEnemyAuditStatus?.includes(expected),p===b?'encounter host':'following encounter');
  }
  if(floor===5)for(const p of [a,b])assert.equal(await p.evaluate(()=>window.soulHarvest.debug.game.enemies.find(e=>!e.dead).isBoss),true);
  const attacker=floor%2?a:b;
  for(let i=0;i<6;i++){
   await attacker.evaluate(()=>{for(const e of window.soulHarvest.debug.game.enemies)if(!e.dead)e.hit(10000);});
   if((await actors(attacker)).length===0)break;await attacker.waitForTimeout(120);
  }
  for(const p of [a,b])await until(p,floor=>Number(window.soulHarvest.debug.world.prog.flags.tower_best||0)>=floor,floor);
 }
 const first=await towerState(a),second=await towerState(b);assert.ok(first.best>=5&&second.best>=5);assert.ok(first.dust>=15&&second.dust>=15);
 assert.deepEqual(errors,[]);console.log('PARTY_TOWER_AUDIT '+JSON.stringify({floor:5,guardian:true,lateReentry:true,hostHandoff:true,best:[first.best,second.best],milestoneDust:[first.dust,second.dust],liveDatabase:false}));
}finally{await browser.close();}
