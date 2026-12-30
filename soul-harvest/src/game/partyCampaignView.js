// Room membership is authoritative. Peer objective summaries are presentation
// only; never award quest items, XP or completion using these snapshots.
const str=(v,max=120)=>typeof v==='string'?v.slice(0,max):'';
export function cleanObjective(raw){
 if(!raw||typeof raw!=='object')return null;
 const main=raw.main;
 if(!main||!Number.isInteger(main.n)||main.n<1||main.n>99)return null;
 return {main:{n:main.n,done:main.done===true,title:str(main.title),goal:str(main.goal,180),todo:str(main.todo,180),where:str(main.where),toMap:str(main.toMap,80)},
 quests:(Array.isArray(raw.quests)?raw.quests:[]).slice(0,12).filter(q=>q&&typeof q.id==='string'&&['active','ready'].includes(q.state)).map(q=>({id:str(q.id,48),name:str(q.name),state:q.state,progress:str(q.progress,140)}))};
}
export function roomOverview(room,rows,selfId,selfPose){
 if(!room?.id||!Array.isArray(room.members))return null;
 const byId=new Map((rows||[]).map(r=>[r.id,r.pose]));
 const members=room.members.slice(0,4).filter(m=>typeof m?.id==='string').map(m=>{
  const self=m.id===selfId,p=self?selfPose:byId.get(m.id);
  const map=typeof p?.map==='string'&&!p.away?p.map:null;
  return {id:m.id,name:str(m.name,40)||'Player',self,host:m.id===room.host_id,online:!!m.online,map,objective:cleanObjective(p?.objective)};
 });
 return {id:room.id,hostId:room.host_id,members,host:members.find(m=>m.host)||null};
}
