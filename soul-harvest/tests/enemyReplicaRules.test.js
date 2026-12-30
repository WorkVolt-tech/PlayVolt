import test from 'node:test';
import assert from 'node:assert/strict';
import {nextEnemyPose,sampleEnemyPose} from '../src/game/combat/enemyReplicaRules.js';
test('enemy replicas stay within confirmed positions and attack phase',()=>{
 let p=nextEnemyPose(null,{generation:1,x:0,y:0,state:'windup',stateT:0,animT:0,atk:{windup:150}},0);
 for(let i=1;i<10000;i++){
  const now=i*80;
  const n=nextEnemyPose(p,{generation:1,x:Math.sin(i/20)*100,y:Math.cos(i/20)*50,state:'windup',stateT:20,animT:i,atk:{windup:150}},now);
  for(const dt of [0,16,33,80,500]){
   const v=sampleEnemyPose(n,now+dt);
   assert.ok(Number.isFinite(v.x)&&v.x>=Math.min(n.fromX,n.x)-1e-8&&v.x<=Math.max(n.fromX,n.x)+1e-8);
   assert.ok(v.stateT<=150);
  }
  p=n;
 }
});
test('new generation and long network gap reset interpolation',()=>{
 const p=nextEnemyPose(null,{generation:1,x:0,y:0,state:'chase',stateT:0,animT:0},0);
 for(const [gen,now] of [[2,80],[1,950]]){
  const n=nextEnemyPose(p,{generation:gen,x:50,y:20,state:'chase',stateT:0,animT:0},now);
  assert.equal(n.duration,0);assert.equal(sampleEnemyPose(n,now).x,50);
 }
});

import {expectedEnemyKeys,confirmedEnemyRoster,replaceSharedActor,retainSharedActors} from '../src/game/combat/sharedEnemyRoster.js';
test('same room roster must include all catalogue slots including dead bosses and legendary hunts',()=>{
 const keys=expectedEnemyKeys({spawns:[{},{}],boss:{flag:'warden'},legendary:{flag:'legendary_ash'}});
 assert.deepEqual(keys,['s0','s1','boss_warden','boss_legendary_ash']);
 const row=(key,hp=100,generation=0)=>({key,hp,maxHp:100,x:150,y:200,generation});
 const rows=[row('s0'),row('s1',0),row('boss_warden',0),row('boss_legendary_ash')];
 assert.equal(confirmedEnemyRoster(keys,[]).complete,false);
 assert.deepEqual(confirmedEnemyRoster(keys,rows.slice(0,2)).missing,['boss_warden','boss_legendary_ash']);
 assert.equal(confirmedEnemyRoster(keys,rows).complete,true);
 assert.equal(confirmedEnemyRoster(keys,[...rows,row('s0')]).complete,false);
 assert.equal(confirmedEnemyRoster(keys,[...rows.slice(1),row('s0',101)]).complete,false);
 assert.equal(confirmedEnemyRoster(keys,[...rows,row('foreign')]).rows.size,4);
 assert.equal(confirmedEnemyRoster([],[]).complete,true);
 assert.equal(replaceSharedActor({dead:true,sharedManaged:true,sharedGeneration:0},row('s0',50,0)),true);
 assert.equal(replaceSharedActor({dead:false,sharedManaged:true,sharedGeneration:0},row('s0',50,1)),true);
 assert.equal(replaceSharedActor(null,row('s0',0)),false);
 assert.equal(replaceSharedActor({dead:false,sharedManaged:true,sharedGeneration:1},row('s0',50,1)),false);
 const a={partyKey:'s0'},b={partyKey:'s1'};
 assert.deepEqual(retainSharedActors([a,{},b,{partyKey:'s0'},{partyKey:'unknown'}],keys),[a,b]);
});

import {trialPlan,trialRoster,trialKey,trialSlot} from '../src/game/combat/sharedTrialRules.js';
import {enemyVisualState,applyEnemyVisualState,enemyAttackIdentity,resolveEnemyAttackIdentity} from '../src/game/combat/sharedEnemyVisuals.js';
test('Trial wave slots are stable across device viewport and rejoin; boss every fifth wave',()=>{
 const plan=trialPlan('room',5,{x:400,view:640});
 assert.equal(plan.length,8);assert.equal(plan.at(-1).type,'warden');assert.equal(plan.at(-1).delay,3600);
 assert.deepEqual(plan.map(d=>d.key),trialPlan('room',5,{x:1200,view:960}).map(d=>d.key));
 assert.deepEqual(plan.map(d=>d.type),trialPlan('room',5,{x:1200,view:960}).map(d=>d.type));
 const rows=plan.map(d=>({key:d.key,pose:{trialAnchor:d.anchor,trialView:d.view}}));
 const tr=trialRoster([{key:trialKey(4,0)},...rows]);
 assert.equal(tr.wave,5);assert.equal(tr.current.length,8);assert.deepEqual(trialPlan('room',tr.wave,{x:tr.anchor,view:tr.view}),plan);
 assert.equal(trialSlot('boss_trial_w999999_0'),null);assert.equal(trialSlot('boss_trial_w5_8'),null);
});
test('replicas preserve original signature and challenge art and timed enemy effects',()=>{
 const drawFx=()=>{},signature={drawFx},challenge={attackId:'challenge:fire:boss:1',drawFx},base={move:()=>{},drawFx};
 const type={attacks:{slash:base},signature,sharedChallengeAttacks:[challenge]};
 for(const [a,id] of [[base,'base:slash'],[signature,'signature'],[challenge,challenge.attackId]]){
  assert.equal(enemyAttackIdentity({type,atk:{original:a}}),id);assert.equal(resolveEnemyAttackIdentity(type,id),a);
 }
 assert.equal(resolveEnemyAttackIdentity(type,'base:constructor'),null);
 const original={vx:2,vy:-4,mound:.8,rise:200,frozen:600,broken:1000,marks:[{x:120,y:300}],ring:{max:90,col:'#ffaa55',life:260}};
 const packet=JSON.parse(JSON.stringify(enemyVisualState(original))),peer={};
 applyEnemyVisualState(peer,packet,80);
 assert.equal(peer.vx,2);assert.equal(peer.rise,120);assert.equal(peer.frozen,520);assert.equal(peer.broken,920);assert.deepEqual(peer.marks,original.marks);assert.deepEqual(peer.ring,{max:90,col:'#ffaa55',life:180});
 applyEnemyVisualState(peer,packet,300);assert.equal(peer.ring,null);
 applyEnemyVisualState(peer,{},0);assert.equal(peer.vx,0);assert.equal(peer.marks,null);
});

test('irregular enemy snapshots start at displayed location without position or animation rewind',()=>{
 let p=nextEnemyPose(null,{generation:1,x:0,y:0,state:'chase',stateT:0,animT:0},0);
 let now=0;
 for(const gap of [80,260,90,310,70,150,60]){
  now+=gap;
  const displayed=sampleEnemyPose(p,now);
  const next=nextEnemyPose(p,{generation:1,x:p.x+20,y:0,state:'chase',stateT:0,animT:Math.floor(now/16.67)},now);
  assert.equal(sampleEnemyPose(next,now).x,displayed.x);
  assert.ok(sampleEnemyPose(next,now).animT>=displayed.animT);
  assert.ok(next.duration>0&&next.duration<=380);
  p=next;
 }
 const duplicate=nextEnemyPose(p,{generation:1,x:p.x,y:p.y,state:p.state,stateT:p.stateT,animT:p.animT},now+20);
 assert.equal(duplicate.fromX,sampleEnemyPose(p,now+20).x);
 assert.ok(duplicate.duration<=p.duration);
});
import {resumeMap,safeResumePosition} from '../src/game/world/resumeLocation.js';
test('refresh uses saved map rather than checkpoint and only restores supported safe coordinates',()=>{
 const m={w:1000,h:390,ground:[[0,350,1000,40]],plats:[[300,230,150]]},maps={haven:m,road1:m,trial:{...m,mode:'survival'},practice_lab:{...m,mode:'practice'}};
 assert.equal(resumeMap({map:'road1'},maps,'haven','haven'),'road1');
 assert.equal(resumeMap({map:'trial'},maps,'haven','haven'),'trial');
 for(const map of ['practice_lab','missing','constructor'])assert.equal(resumeMap({map},maps,'haven','haven'),'haven');
 const floor=[{wx:0,y:350,w:1000,h:40,kind:'solid'}],p={x:320,y:331};
 assert.deepEqual(safeResumePosition(p,m,floor),p);
 assert.equal(safeResumePosition({x:320,y:160},m,floor),null);
 assert.equal(safeResumePosition(p,m,[...floor,{wx:310,y:290,w:20,h:60,kind:'solid'}]),null);
});

import {towerPlan,towerCount,towerSlot,towerRoster,towerReceiptProgress,TOWER_BOSSES,towerRewardGuardian} from '../src/game/combat/sharedTowerRules.js';
test('Tower catalogue preserves original escalation and all sixteen five-floor guardians',()=>{
 assert.equal(towerPlan(1).length,3);assert.equal(towerPlan(3).length,4);assert.equal(towerPlan(1001).length,9);
 for(const [floor,type] of [...TOWER_BOSSES.map((type,i)=>[(i+1)*5,type]),[85,'archivist']]){
  const plan=towerPlan(floor);assert.equal(plan.length,1);assert.equal(plan[0].type,type);assert.equal(plan[0].boss,true);
 }
 for(let i=1;i<=1000;i++){
  const plan=towerPlan(i,{x:450});
  assert.equal(plan.length,towerCount(i));assert.equal(new Set(plan.map(d=>d.key)).size,plan.length);
  for(const d of plan){assert.deepEqual(towerSlot(d.key),{floor:i,index:d.index});assert.ok(d.x>=100&&d.x<=2100);}
  const rows=plan.map(d=>({key:d.key,pose:{towerAnchor:d.anchor}}));
  const roster=towerRoster(rows);
  assert.equal(roster.floor,i);assert.deepEqual(towerPlan(i,{x:roster.anchor}),plan);
 }
 assert.equal(towerSlot('boss_tower_f5_1'),null);assert.equal(towerSlot('boss_tower_f0_0'),null);
 const flags={};assert.equal(towerReceiptProgress(flags,'room',{floor:1,index:0}),false);
 assert.equal(towerReceiptProgress(flags,'room',{floor:1,index:0}),false);
 assert.equal(towerReceiptProgress(flags,'room',{floor:1,index:1}),false);
 assert.equal(towerReceiptProgress(flags,'other',{floor:1,index:2}),false);
 assert.equal(towerReceiptProgress(flags,'room',{floor:1,index:2}),true);
 assert.equal(towerReceiptProgress(flags,'room',{floor:5,index:0}),true);
 assert.equal(resumeMap({map:'ascension_tower'},{ascension_tower:{mode:'tower'},haven:{}},'haven','haven',true),'ascension_tower');
 assert.equal(resumeMap({map:'ascension_tower'},{ascension_tower:{mode:'tower'},haven:{}},'haven','haven'),'haven');
});

import {specialPlan,specialSlot,specialRoster,specialLast} from '../src/game/combat/sharedSpecialRules.js';
test('every daily lair and curse uses a stable shared catalogue and original stage counts',()=>{
 const lairs=['morph','beast','speed','summon','magic','ranged','physical'];
 const curses={blood:'physical',hollow:'summon',citadel:'ranged',night:'speed',abyss:'magic'};
 for(const [map,boss,counts] of [...lairs.map(id=>['lair_chamber_'+id,id,[4,6,7,1]]),...Object.entries(curses).map(([id,boss])=>['curse_'+id,boss,[4,5,6,7,1]])]){
  assert.equal(specialLast(map),counts.length);
  for(let i=0;i<counts.length;i++){
   const stage=i+1,period=20000,plan=specialPlan(map,period,stage,{x:700,boss});
   assert.equal(plan.length,counts[i]);assert.ok(plan.every(d=>d.type&&d.boss===(stage===counts.length)));
   assert.equal(new Set(plan.map(d=>d.key)).size,plan.length);
   if(stage===counts.length)assert.equal(plan[0].type,boss);
   for(const d of plan)assert.deepEqual(specialSlot(d.key),{period,stage,index:d.index});
   const roster=specialRoster([{key:'boss_special_p19999_s5_0'},...plan.map(d=>({key:d.key,pose:{specialAnchor:d.anchor}}))],period);
   assert.equal(roster.stage,stage);assert.deepEqual(specialPlan(map,period,stage,{x:roster.anchor,boss}),plan);
  }
 }
});

import {towerLevel,towerHpMult,towerDamageMult,towerLootProfile} from '../src/game/combat/sharedTowerRules.js';
test('Tower difficulty and equipment improve by floor, with guaranteed guardian rewards',()=>{
 assert.equal(towerLevel(1),40);assert.equal(towerLevel(61),100);
 assert.ok(towerHpMult(1)>2);assert.ok(towerDamageMult(1)>1.6);
 for(let f=2;f<=500;f++){
  assert.ok(towerLevel(f)>=towerLevel(f-1));
  assert.ok(towerHpMult(f)>=towerHpMult(f-1));
  assert.ok(towerDamageMult(f)>=towerDamageMult(f-1));
  assert.ok(towerLootProfile(f).level>=towerLootProfile(f-1).level);
  assert.ok(towerLootProfile(f).level<=100);
 }
 assert.deepEqual(towerLootProfile(5,true),{level:35,chance:1,floor:'legendary'});
 assert.deepEqual(towerLootProfile(50,true),{level:80,chance:1,floor:'mythic'});
 assert.deepEqual(towerLootProfile(70,true),{level:100,chance:1,floor:'mythic'});
 assert.equal(towerLootProfile(1,false,false).chance,.12);
 assert.equal(towerLootProfile(1,false,true).chance,.65);
 assert.equal(towerLootProfile(1,false,true,10).chance,.75);
 assert.equal(towerLootProfile(1,false,false).floor,'rare');
 assert.equal(towerLootProfile(1,false,true).floor,'epic');
 assert.deepEqual(towerLootProfile(1,false,true,1,true),{level:31,chance:.65,floor:'epic'});
 for(let floor=1;floor<=500;floor++){const plan=towerPlan(floor);assert.equal(plan.filter(d=>d.rewardBearer).length,1);assert.ok(plan[0].boss||plan[0].elite);}
});

import {MAX_BASE_ATTR,enforceAttributeCap,validateAttributeAllocation} from '../src/game/combat/attributeRules.js';
import {luckyRollChance,rollLuckyAttribute,rollItem,affixRange,WORLD_BASES} from '../src/game/loot/items.js';
test('250 base cap refunds excess AP once and rejects over-cap allocations',()=>{
 const p={attrs:{str:300,dex:5,int:5,luk:400,vit:249},ap:7};
 assert.equal(MAX_BASE_ATTR,250);assert.equal(enforceAttributeCap(p),200);assert.equal(p.ap,207);
 assert.equal(p.attrs.str,250);assert.equal(p.attrs.luk,250);assert.equal(enforceAttributeCap(p),0);
 assert.equal(validateAttributeAllocation({luk:1},p.ap,p.attrs),null);
 assert.equal(validateAttributeAllocation({vit:2},p.ap,p.attrs),null);
 assert.deepEqual(validateAttributeAllocation({vit:1,int:20},p.ap,p.attrs),{values:{vit:1,int:20},total:21});
});
test('200 total LUK unlocks better-of-two core attribute roll, bounded by item tier',()=>{
 assert.equal(luckyRollChance(199),0);assert.equal(luckyRollChance(200),.05);
 assert.equal(luckyRollChance(210),.06);assert.equal(luckyRollChance(225),.075);assert.equal(luckyRollChance(240),.09);assert.equal(luckyRollChance(250),.10);assert.equal(luckyRollChance(500),.10);assert.equal(luckyRollChance(2000),.10);
 const rng=(...xs)=>()=>xs.shift();
 assert.equal(rollLuckyAttribute(8,12,1,199,rng(0,.1,1)),8);
 assert.equal(rollLuckyAttribute(8,12,1,200,rng(0,.01,1)),12);
 assert.equal(rollLuckyAttribute(8,12,1,200,rng(0,.5,1)),8);
 assert.equal(rollLuckyAttribute(8,12,1,500,rng(0,.2,1)),8);
 assert.equal(rollLuckyAttribute(8,12,1,250,rng(0,.09,1)),12);
 assert.equal(rollLuckyAttribute(8,12,1,500,rng(0,.1,1)),8);
 assert.equal(rollLuckyAttribute(8,12,1,500,rng(0,.09,1)),12);
 for(let i=0;i<200;i++){
  const gear=rollItem('weapon',WORLD_BASES.weapon[0],100,{rarity:'mythic',rollLuck:500});
  for(const a of gear.affixes)if(['str','dex','int','luk','vit'].includes(a.k)){
   const [lo,hi]=affixRange(a.k,gear.lv,gear.rarity);assert.ok(a.v>=lo&&a.v<=hi);
  }
 }
});

import {SETS,setFor,slotOf,equippedSets,regionalSetDrop,validApprovedItem,RARITY} from '../src/game/loot/items.js';
test('mixed sets cover every weapon type, require the named weapon, and preserve independent set identity',()=>{
 const mixed=Object.entries(SETS).filter(([,s])=>s.weapon);
 assert.equal(mixed.length,17);
 for(const [id,s] of mixed){
  assert.equal(slotOf(s.weapon),'weapon');
  assert.ok(s.pieces.length>=3&&s.pieces.length<=4);
  const slots=s.pieces.map(slotOf);assert.ok(slots.every(Boolean));assert.equal(new Set(slots).size,slots.length);
  const items=s.pieces.map((base,i)=>rollItem(slots[i],base,100,{rarity:'legendary',setId:id}));
  assert.ok(items.every(i=>setFor(i)===id&&validApprovedItem(i)));
  const all=equippedSets(items).find(s=>s.id===id);assert.ok(all.bonuses.every(b=>b.active));
  assert.ok(equippedSets(items.slice(1)).find(s=>s.id===id).bonuses.every(b=>!b.active));
 }
 for(let i=0;i<200;i++){const s=regionalSetDrop('tower',100,1,'mythic');if(s){assert.equal(s.rarity,'mythic');assert.ok(SETS[s.setId].pieces.includes(s.base));}}
});
test('new Mythic gear has native enchantments and valid item budgets',()=>{
 for(let i=0;i<100;i++){
  const w=rollItem('weapon',WORLD_BASES.weapon[i%WORLD_BASES.weapon.length],100,{rarity:'mythic'});
  const armor=rollItem('chest','leather_tunic',100,{rarity:'mythic'});
  assert.ok(w.elem&&w.special&&validApprovedItem(w));
  assert.ok(armor.special&&armor.sockets[0]?.soul&&validApprovedItem(armor));
 }
 assert.equal(RARITY.mythic.w,.35);assert.equal(RARITY.legendary.w,2.5);
});

import {rarityProbabilities} from '../src/game/loot/items.js';
test('Mythic rarity reaches exactly 5% at 250 total Luck, preserving Tower floors',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
 near(rarityProbabilities({luck:1}).mythic,.35/100.85);
 near(rarityProbabilities({luck:8.35}).mythic,.05);
 near(rarityProbabilities({luck:1000}).mythic,.05);
 let previous=0;
 for(let luk=5;luk<=250;luk++){
  const p=rarityProbabilities({luck:1+(luk-5)*.03});
  assert.ok(p.mythic>=previous);previous=p.mythic;
  near(Object.values(p).reduce((a,b)=>a+b,0),1);
 }
 for(const luck of [1,4,8.35,100]){
  let previous=0;
  for(const floor of ['common','uncommon','rare','epic','legendary','mythic']){
   const p=rarityProbabilities({floor,luck});
   near(Object.values(p).reduce((a,b)=>a+b,0),1);
   assert.ok(p.mythic>=previous);previous=p.mythic;
   assert.equal(Object.keys(p)[0],floor);
  }
  near(rarityProbabilities({floor:'mythic',luck}).mythic,1);
 }
});

import {GUARDIAN_SOULS,guardianMarbleId,guardianFromMarble} from '../src/game/loot/guardianSouls.js';
import {createWeaponSoulEngine} from '../src/game/loot/weaponSoulEngine.js';
import {createGearEffectRules} from '../src/game/loot/gearEffectRules.js';
test('Tower guardian Mythics carry their own soul in every gear slot',()=>{
 for(let floor=5;floor<=160;floor+=5){
  const id=towerRewardGuardian(towerPlan(floor)[0].type,floor),g=GUARDIAN_SOULS[id];assert.ok(g);
  for(const [slot,bases] of Object.entries(WORLD_BASES)){
   const item=rollItem(slot,bases[0],100,{rarity:'mythic',guardian:id});
   assert.equal(item.guardian,id);assert.ok(validApprovedItem(item));
   if(slot==='weapon')assert.equal(item.soul,g.base);
   else{assert.equal(item.sockets[0].tier,2);assert.equal(guardianFromMarble(item.sockets[0].soul),id);}
   assert.equal(rollItem(slot,bases[0],100,{rarity:'legendary',guardian:id}).guardian,undefined);
  }
 }
});
test('each guardian weapon signature deals damage through bounded existing release and distinct follow-up',()=>{
 for(const [id,g] of Object.entries(GUARDIAN_SOULS)){
  const player={x:0,y:0,dir:1,hp:100,maxHp:100,mp:100,maxMp:100,dead:false},foes=[0,20,40,60].map(wx=>({wx,y:0,hp:1000,maxHp:1000,type:{label:'Dummy'},vx:0,isBoss:false,dead:false}));
  const delayed=[],fx=[];
  const engine=createWeaponSoulEngine({player,kit:()=>({stats:{wsoul:{id:g.base,rank:1,guardian:id}}}),moves:()=>({type:'sword'}),targets:()=>foes,platforms:()=>[],meleeDamage:d=>({dmg:Math.round(d),crit:false}),bloodMult:()=>1,formOf:()=>null,formPayload:(fn,x,y,e,d)=>fn(x,y,e,d),enqueueFx:f=>fx.push(f),later:(ms,fn)=>delayed.push(fn),knock:()=>{},hitEnemy:(e,d)=>{e.hp-=d;}});
  engine.classSoul(foes[0],100);
  for(const fn of delayed)fn();
  assert.ok(foes[0].hp<1000,id);assert.ok(foes.every(e=>e.hp>=840),id);
  if(id!=='clockwork')assert.ok(delayed.length>0,id);
  if(id==='mirrorknight')assert.ok(player.iframes>=500);
  if(id==='clockwork')assert.ok(foes.every(e=>e.hp<1000));
 }
});
test('guardian armor procs respect a common five-second cooldown',()=>{
 for(const id of Object.keys(GUARDIAN_SOULS)){
  const player={x:0,y:0,hp:100,maxHp:100,mp:100,maxMp:100},e={wx:20,y:0,hp:1000,type:{label:'Dummy'},vx:0},delayed=[];
  const rules=createGearEffectRules({fighter:()=>player,stats:()=>({soulFx:{[guardianMarbleId(id)]:3}}),targets:()=>[e],random:()=>0,later:(ms,fn)=>delayed.push(fn),hitEnemy:(o,d)=>{o.hp-=d;}});
  rules.onWeaponHit(e,100,false);for(const fn of delayed.splice(0))fn();
  const after=e.hp;assert.ok(after<1000,id);rules.onWeaponHit(e,100,false);assert.equal(e.hp,after);
  rules.tickGearEffects(5000);rules.onWeaponHit(e,100,false);assert.ok(e.hp<after,id);
 }
});

import {guardianBaseChance,guardianRollChance,guardianActivationChance} from '../src/game/loot/guardianSouls.js';
import {itemBonus,gemName} from '../src/game/loot/items.js';
test('guardian marble rolls are persistent, 8–12%, and Luck adds at most three percentage points',()=>{
 for(let i=0;i<5;i++)assert.equal(guardianRollChance(()=>i/5+.01),8+i);
 assert.equal(guardianBaseChance(undefined),8);
 assert.equal(guardianActivationChance(8,5),.08);
 assert.equal(guardianActivationChance(12,5),.12);
 assert.equal(guardianActivationChance(8,250),.11);
 assert.equal(guardianActivationChance(12,250),.15);
 assert.equal(guardianActivationChance(12,1000),.15);
 for(let i=0;i<50;i++){
  const item=rollItem('chest','leather_tunic',100,{rarity:'mythic',guardian:'archivist'});
  const g=item.sockets[0],rate=g.procChance;
  assert.ok(rate>=8&&rate<=12);assert.ok(validApprovedItem(item));
  assert.ok(gemName(g).endsWith(rate+'%'));
  assert.equal(itemBonus(JSON.parse(JSON.stringify(item))).guardianRates[g.soul],rate);
  g.procChance=13;assert.equal(validApprovedItem(item),false);
 }
});
test('guardian activation uses rolled rate and personal effective Luck rather than the old flat rate',()=>{
 for(const [base,luk,bonus,trigger,expected] of [[8,5,0,.09,false],[12,5,0,.09,true],[8,200,50,.10,true],[12,250,0,.151,false],[12,250,0,.149,true]]){
  const p={x:0,y:0,hp:100,maxHp:100,mp:100,maxMp:100},e={wx:20,y:0,hp:1000,type:{label:'Dummy'},vx:0};
  const key=guardianMarbleId('clockwork'),rules=createGearEffectRules({fighter:()=>p,attributes:()=>({luk}),stats:()=>({attr:{luk:bonus},soulFx:{[key]:3},guardianRates:{[key]:base}}),targets:()=>[e],random:()=>trigger,hitEnemy:(o,d)=>{o.hp-=d;}});
  rules.onWeaponHit(e,100,false);assert.equal(e.hp<1000,expected);
 }
});
