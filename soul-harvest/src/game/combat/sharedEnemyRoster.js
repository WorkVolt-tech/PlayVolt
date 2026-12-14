// The catalogue, not local combat history, defines the ordinary party roster.
export function expectedEnemyKeys(map){
 if(!map)return [];
 return [...(map.spawns||[]).map((_,i)=>'s'+i),...(map.boss?.flag?['boss_'+map.boss.flag]:[]),...(map.legendary?.flag?['boss_'+map.legendary.flag]:[])];
}
export function confirmedEnemyRoster(expected,rows){
 const wanted=new Set(expected),valid=new Map(),duplicates=new Set();
 for(const r of Array.isArray(rows)?rows:[]){
  if(!r||!wanted.has(r.key))continue;
  if(valid.has(r.key)){duplicates.add(r.key);continue;}
  if(!Number.isInteger(r.generation)||r.generation<0||!Number.isFinite(r.hp)||!Number.isFinite(r.maxHp)||r.hp<0||r.maxHp<=0||r.hp>r.maxHp||!Number.isFinite(r.x)||!Number.isFinite(r.y))continue;
  valid.set(r.key,r);
 }
 for(const key of duplicates)valid.delete(key);
 const missing=expected.filter(key=>!valid.has(key));
 return {rows:valid,missing,complete:missing.length===0};
}
// Never resurrect a corpse on a dead server row, and never preserve a local
// corpse or wrong-generation actor when the server says that slot is alive.
export function replaceSharedActor(old,row){
 return !!row&&row.hp>0&&(!old||old.dead||(old.sharedManaged&&old.sharedGeneration!==row.generation));
}
export function retainSharedActors(enemies,keys){
 const wanted=new Set(keys),seen=new Set();
 return enemies.filter(e=>{if(!wanted.has(e.partyKey)||seen.has(e.partyKey))return false;seen.add(e.partyKey);return true;});
}
