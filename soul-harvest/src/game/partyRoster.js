// Merge by authenticated player ID, preferring fresh realtime poses. Never
// filter WS rows by the RPC map-filtered roster: it is not a membership list.
export function createPartyRoster(){
 const ws=new Map(),rpc=new Map();let pollSerial=0,members=null;
 const ingest=(target,rows,now,transport)=>{
  const next=new Set();
  for(const row of Array.isArray(rows)?rows:[]){
   if(typeof row?.id!=='string'||!row.pose||typeof row.pose.map!=='string'||!Number.isFinite(row.pose.x)||!Number.isFinite(row.pose.y))continue;
   if(members&&!members.has(row.id))continue;
   if(next.size>=16)break;
   next.add(row.id);target.set(row.id,{...row,...(transport==='rpc'?{seq:pollSerial,received:now}:{}),transport,seen:transport==='ws'&&Number.isFinite(row.seen)?row.seen:now});
  }
  for(const id of target.keys())if(!next.has(id))target.delete(id);
 };
 function prune(now){for(const [id,r] of ws)if(now-r.seen>2500)ws.delete(id);for(const [id,r] of rpc)if(now-r.seen>3000)rpc.delete(id);}
 return {
  socket(rows,now){ingest(ws,rows,now,'ws');},
  polling(rows,now){pollSerial++;ingest(rpc,rows,now,'rpc');},
  // A successful room-status snapshot, not a map-filtered pose list, defines membership.
  // Apply it to both transports immediately and reject late packets from departed seats.
  setMembers(ids){members=Array.isArray(ids)?new Set(ids.filter(id=>typeof id==='string').slice(0,4)):null;if(members)for(const target of [ws,rpc])for(const id of target.keys())if(!members.has(id))target.delete(id);},
  clear(){ws.clear();rpc.clear();},
  clearPolling(){rpc.clear();},
  rows(now){prune(now);const merged=new Map(rpc);for(const [id,r] of ws)if(now-r.seen<=850||!merged.has(id))merged.set(id,r);return [...merged.values()];},
  mixed(now){prune(now);return [...rpc.keys()].some(id=>!ws.has(id)||now-ws.get(id).seen>850);}
 };
}
export function posePollInterval({party,ready,shared,mixed}){
 return !party?3000:shared||!ready?80:mixed?120:1000;
}
