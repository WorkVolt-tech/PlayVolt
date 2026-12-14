// Equipment earned with a full bag or an open Armory is retained outside the bag.
export function shouldDeferEquipment(used,cap,armoryOpen=false){return used>=cap||armoryOpen;}
export function equipmentInbox(flags){
 return Object.entries(flags||{}).filter(([key,item])=>/^(bag_pending_|tower_pending_|shared_signature_)/.test(key)&&item&&typeof item==='object'&&typeof item.uid==='string').map(([key,item])=>({key,item}));
}
export function removeBagItem(items,equipped,uid){
 const index=items.findIndex(i=>i.uid===uid);
 if(index<0||equipped[items[index].slot]===uid)return null;
 return items.splice(index,1)[0];
}
