// In-memory, party/map-scoped outbox. Retries preserve UUIDs; only a successful
// combat transaction removes submitted hits. Never replay a hit into another map.
export function createDamageOutbox({limit=1000,batchSize=100,maxScopes=64}={}){
 const scopes=new Map();
 let count=0;
 const key=(party,map)=>JSON.stringify([party,map]);
 return {
  add(party,map,hit){
   if(!party||!map||!hit?.id||!Number.isFinite(hit.damage)||hit.damage<=0||count>=limit)return false;
   const k=key(party,map);
   let q=scopes.get(k);
   if(!q){if(scopes.size>=maxScopes)return false;q=new Map();scopes.set(k,q);}
   if(q.has(hit.id))return true;
   q.set(hit.id,hit);count++;return true;
  },
  batch(party,map){return [...(scopes.get(key(party,map))?.values()||[])].slice(0,batchSize);},
  acknowledge(party,map,hits){
   const k=key(party,map),q=scopes.get(k);if(!q)return;
   for(const h of hits)if(q.delete(h.id))count--;
   if(!q.size)scopes.delete(k);
  },
  pending(party,map){return scopes.get(key(party,map))?.size||0;},
  retainParty(party){for(const [k,q] of scopes)if(JSON.parse(k)[0]!==party){count-=q.size;scopes.delete(k);}},
  clear(){scopes.clear();count=0;},
  size(){return count;}
 };
}
export function makeDamageHit(enemy,damage,id){
 if(!enemy?.partyKey||!Number.isFinite(damage)||damage<=0||!id)return null;
 return {id,key:enemy.partyKey,generation:enemy.sharedGeneration||0,damage:Math.min(10000,Math.max(1,Math.round(damage)))};
}
