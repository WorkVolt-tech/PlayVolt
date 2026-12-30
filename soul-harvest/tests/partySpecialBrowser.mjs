import {lairDay,lairBossIndex} from '../src/game/combat/lairCalendar.js';
// Real ordinary room lifecycle + browser enemy actors. RPC fixture models the
// deployed transaction contract, without touching shared accounts or database.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const records=new Map(),seenHits=new Set(),errors=[],requests=[];let unavailable=false,leader='a';const claims={a:[],b:[]};
const day=lairDay(),utcDay=Math.floor(Date.now()/86400000),week=Math.floor((utcDay+3)/7),daily=['morph','beast','speed','summon','magic','ranged','physical'][lairBossIndex(day)],lair='lair_chamber_'+daily;
async function client(id){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.exposeFunction('__partyEnemyAuditRPC',(name,args)=>{
  if(name==='soul_harvest_sync_pose')return {data:{party:'room-fixture',peers:[]},error:null};
  if(name!=='soul_harvest_combat_sync'&&name!=='soul_harvest_special_sync')throw Error('Unexpected RPC '+name);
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
   if(row&&row.generation===hit.generation&&row.hp>0&&!seenHits.has(hit.id)){seenHits.add(hit.id);row.hp=Math.max(0,row.hp-hit.damage);if(row.hp===0&&args.map_in!=='boss_lair')for(const member of ['a','b'])claims[member].push({id:randomUUID(),map:args.map_in,enemy:row.key,generation:row.generation,xp:20,loot:{type:row.pose.specialType}});}
  }
  return {data:{party:'room-fixture',leader:id===leader,size:2,period:args.map_in.startsWith('curse_')?week:day,day:args.map_in.startsWith('curse_')?utcDay:day,enemies:[...rows.values()],attacks:[],xpClaims:claims[id]},error:null};
 });
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Play as guest',exact:true}).click();
 await p.getByRole('button',{name:'♂ Male',exact:true}).click();
 await p.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await p.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await p.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await p.waitForFunction(()=>!!window.soulHarvest?.debug?.game);
 await p.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 await p.evaluate(id=>{const h=window.soulHarvest,d=h.debug;d.player.level=id==='a'?1:20;d.world.prog.flags.lair_gate_clear=true;d.loadMap('boss_lair');d.player.iframes=1e6;
  window.__stopPartyEnemyAudit=window.__partyEnemyAuditStart();},id);
 await p.waitForFunction(()=>window.__partyEnemyAuditStatus?.startsWith('Shared enemies'),{},{timeout:15000});
 return p;
}
const actors=p=>p.evaluate(()=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead).map(e=>({key:e.partyKey,generation:e.sharedGeneration,hp:e.hp,maxHp:e.maxHp,type:e.type.label})).sort((a,b)=>a.key.localeCompare(b.key)));
const until=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:12000});
try{
 const a=await client('a'),b=await client('b');
 assert.deepEqual(await actors(a),[]);assert.deepEqual(await actors(b),[]);
 for(const [map,counts,period,flag] of [[lair,[4,6,7,1],day,'lair_clear_'+day],['curse_hollow',[4,5,6,7,1],week,'curse_hollow_'+week]]){
  leader='a';for(const p of [a,b])await p.evaluate(map=>window.soulHarvest.debug.loadMap(map),map);
  for(let i=0;i<counts.length;i++){
   const stage=i+1,count=counts[i],prefix='boss_special_p'+period+'_s'+stage+'_';
   for(const p of [a,b])await until(p,({prefix,count})=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead&&e.sharedManaged&&e.partyKey?.startsWith(prefix)).length===count,{prefix,count});
   assert.deepEqual(await actors(a),await actors(b));
   if(stage===2){await b.evaluate(map=>window.soulHarvest.debug.loadMap(map),map);await until(b,({prefix,count})=>window.soulHarvest.debug.game.enemies.filter(e=>!e.dead&&e.sharedManaged&&e.partyKey?.startsWith(prefix)).length===count,{prefix,count});leader='b';}
   if(stage===counts.length)for(const p of [a,b])assert.equal(await p.evaluate(()=>window.soulHarvest.debug.game.enemies.find(e=>!e.dead).isBoss),true);
   const p=stage%2?a:b;
   for(let repeat=0;repeat<10;repeat++){await p.evaluate(prefix=>{for(const e of window.soulHarvest.debug.game.enemies)if(!e.dead&&e.partyKey?.startsWith(prefix))e.hit(10000);},prefix);if(!(await actors(p)).some(e=>e.key.startsWith(prefix)))break;await p.waitForTimeout(120);}
   for(const member of [a,b])await until(member,prefix=>!window.soulHarvest.debug.game.enemies.some(e=>!e.dead&&e.partyKey?.startsWith(prefix)),prefix);
  }
  for(const member of [a,b])await until(member,flag=>window.soulHarvest.debug.world.prog.flags[flag]===true,flag);
  console.log('PARTY_SPECIAL_AUDIT '+JSON.stringify({map,stages:counts.length,personalCompletion:true,hostHandoff:true}));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
