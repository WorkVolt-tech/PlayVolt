import test from 'node:test'; import assert from 'node:assert/strict';
import { WEAPONS } from '../src/sim/weapons.ts'; import { ELEMENTS, SKILLS, echoesFor, KINDS, affinity, natural } from '../src/sim/skills.ts';
import { REGIONS, regionNodes, TREE, SKILL_NODES, pathTo } from '../src/sim/tree.ts'; import { baseOfWeapon, BASES, BONUSES, make, ringwrought, weaponElement, weaponIn } from '../src/sim/items.ts';
import { readSave, SAVE_VERSION } from '../src/sim/save.ts';
import { newBuild, readBuild, grow, openOf, growing } from '../src/sim/progress.ts';
test('four weapon corners per attribute, two per side and all weapon IDs occur once', () => {
 const all: number[] = [];
 for (let i=0;i<6;i++) { const a=(REGIONS[i].turn-90)*Math.PI/180, group=regionNodes(i).filter(n=>n.w!==undefined && n.name.endsWith(' drill')); const right=group.filter(n=>-Math.sin(a)*n.x+Math.cos(a)*n.y>0); assert.equal(group.length,4,REGIONS[i].name); assert.equal(right.length,2,REGIONS[i].name); all.push(...group.map(n=>n.w!)); }
 assert.deepEqual(all.sort((a,b)=>a-b),WEAPONS.map((_,i)=>i));
});
test('weapon, gear, rank and element IDs stay compatible and all nine affinities work',()=>{
 for(let i=0;i<21;i++) assert.equal(baseOfWeapon(i),20+i); for(let i=0;i<5;i++) assert.equal(ringwrought(i),41+i); for(let i=21;i<24;i++) {assert.equal(baseOfWeapon(i),46+i-21);assert.equal(weaponIn(make(baseOfWeapon(i),0,1,()=>0.5)),i);}
 const b=readBuild({...newBuild(),m:Array(21).fill(12),mx:Array(21).fill(0),e:[3,2,1,0]});assert.deepEqual(b.m.slice(21),[1,1,1]);assert.deepEqual(b.e,[3,2,1,0,0,0,0,0,0]);
 for(const i of ELEMENTS.keys()){assert.equal(SKILLS.filter(s=>s.el===i&&s.spell).length,2);assert.equal(SKILLS.filter(s=>s.el===i&&!s.spell).length,3); for(const k of SKILLS.map((s,j)=>s.el===i?j:-1).filter(j=>j>=0))assert.equal(TREE[SKILL_NODES[k]].el,i); const it=make(baseOfWeapon(9),1,40,()=>0.5);assert.equal(weaponElement({...it,a:[[BONUSES.findIndex(b=>b.key==='e'+i),100]]}),i); assert.equal(weaponElement({...it,a:[]}),-1); assert.ok(KINDS.some(k=>affinity(i,natural(k))>1));}
 for(const k of KINDS) assert.equal(echoesFor(k).length,k === "meadow" ? 3 : 2); assert.equal(BASES.length,49);
});

test('all attribute branches have the same 40 nodes, 16 on each side and 72 available ranks', () => {
 for (let i=0;i<6;i++) {
  const a=(REGIONS[i].turn-90)*Math.PI/180, nodes=regionNodes(i), sides=nodes.map(n=>-Math.sin(a)*n.x+Math.cos(a)*n.y);
  assert.equal(nodes.length,40,REGIONS[i].name);
  assert.deepEqual([sides.filter(s=>s<-2).length,sides.filter(s=>Math.abs(s)<=2).length,sides.filter(s=>s>2).length],[16,8,16],REGIONS[i].name);
  assert.equal(nodes.reduce((sum,n)=>sum+n.max,0),72,REGIONS[i].name);
  assert.equal(nodes.filter(n=>n.w!==undefined).length,16);
 }
});
test('version 19 attribute investments are kept, and new nodes survive a save and load', () => {
 let b={...newBuild(),k:0,lv:40};
 const original=TREE.find(n=>n.name==='Ready Guard')!;
 b=grow(b,pathTo(openOf(b),b.n,original.id))!;
 const raw={v:19,x:0,y:3,hp:50,found:1,ways:1,home:0,clock:5,b};
 const moved=readSave(raw)!;assert.equal(moved.v,SAVE_VERSION);assert.deepEqual(moved.b.n,b.n);assert.equal(growing(moved.b),growing(b));
 const fresh=TREE.find(n=>n.name==='Stand Fast')!;assert.ok(fresh.id>=552);
 const next=grow(moved.b,pathTo(openOf(moved.b),moved.b.n,fresh.id))!;
 assert.ok(next.n.includes(fresh.id));
 assert.deepEqual(readSave({...moved,b:next})!.b.n,next.n);
});

test('Blighted equipment can roll naturally without duplicating affixes', () => {
  let seed=19, found=0;
  for(let i=0;i<500;i++){ const it=make(baseOfWeapon(0),3,40,()=> (seed=seed*48271%2147483647)/2147483647); assert.equal(new Set(it.a.map(a=>a[0])).size,it.a.length); if(it.a.some(a=>BONUSES[a[0]].key==='e8')) found++; }
  assert.ok(found>0 && found<100, String(found));
});

test('Crag and Blight replace the old element labels without changing saved indices', () => {
  assert.equal(ELEMENTS[5].name,'Crag'); assert.equal(ELEMENTS[8].name,'Blight');
  assert.equal(BONUSES.find(b=>b.key==='e5')!.word,'Cragforged');
  assert.equal(BONUSES.find(b=>b.key==='e8')!.word,'Blighted');
  assert.equal(SKILLS.find(s=>s.id==='spike')!.name,'Crag Spike');
  assert.match(SKILLS.find(s=>s.id==='toxicity')!.text(1),/Blight damage/);
  assert.match(SKILLS.find(s=>s.id==='virulence')!.text(1),/Blight damage/);
});
