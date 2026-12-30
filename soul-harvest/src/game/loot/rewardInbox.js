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

// Inventory instances stay in the save; equipped IDs designate a separate storage location.
export const BACKPACK_CAP=40;
export const isEquippedItem=(item,eq={})=>Boolean(item&&typeof item.uid==='string'&&item.uid&&eq?.[item.slot]===item.uid);
export const backpackItems=(items,eq={})=>items.filter(i=>!isEquippedItem(i,eq));
export const backpackCount=(items,eq={})=>items.reduce((n,i)=>n+(isEquippedItem(i,eq)?0:1),0);
export function canUnequipToBag(items,eq,slot,cap=BACKPACK_CAP){
 const worn=items.find(i=>i?.slot===slot&&isEquippedItem(i,eq));
 return !worn||backpackCount(items,eq)<cap;
}

// All-or-nothing salvage plan; never destroy equipped or inactive-loadout gear.
export function planSalvage(p,uids,value){
 if(!Array.isArray(uids)||!uids.length||uids.length>BACKPACK_CAP||uids.some(id=>typeof id!=='string'))return {error:'Choose backpack equipment first.'};
 const ids=new Set(uids),reserved=new Set([...Object.values(p.eq||{}),...Object.values(p.equipmentLoadouts?.alternate||{})]),items=p.inv.filter(i=>ids.has(i.uid));
 if(items.length!==ids.size||items.some(i=>reserved.has(i.uid)))return {error:'Selection contains missing or protected equipment. Nothing salvaged.'};
 let dust=0,gold=0;const gems=[];
 for(const item of items){const v=value(item);if(!Number.isFinite(v?.dust)||!Number.isFinite(v?.gold))return {error:'Invalid equipment value.'};dust+=v.dust;gold+=v.gold;gems.push(...(item.sockets||[]).filter(Boolean));}
 return {ids,count:items.length,dust,gold,gems};
}
