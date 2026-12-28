// Room-scoped local completion outbox. The transport must flush the original
// save before sending; receipts never queue additional completion intents.
export function createCampaignCompletionOutbox({lookup,near,field}){
 let room=null;const entries=new Map();
 return {
  setRoom(id){if(id!==room){entries.clear();room=id;}},
  queue(map,key,journey){if(!room||!lookup(map,key)||!Number.isInteger(journey)||journey<0||journey>7)return;
   entries.set(key,{map,[field]:key,journey,room,ready:false});
  },
  pending(pose){return [...entries.values()].find(e=>near(pose,lookup(e.map,e[field])))||null;},
  markReady(entry){if(entries.get(entry[field])===entry)entry.ready=true;},
  acknowledge(entry){if(entries.get(entry[field])===entry)entries.delete(entry[field]);}
 };
}
