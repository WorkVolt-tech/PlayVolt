import {BACKPACK_CAP,backpackCount,isEquippedItem} from './rewardInbox.js';
export const STASH_CAP=100;
export const stashCapacity=level=>level>=50?STASH_CAP:50;
export function transferStash(p,uid,direction,level=p?.level??1){
 if(!p||!Array.isArray(p.inv)||!Array.isArray(p.stash)||!['deposit','withdraw'].includes(direction)||typeof uid!=='string')return 'Invalid transfer.';
 const deposit=direction==='deposit',from=deposit?p.inv:p.stash,to=deposit?p.stash:p.inv;
 const i=from.findIndex(it=>it?.uid===uid),item=from[i];
 if(i<0)return 'Item not found.';
 if(isEquippedItem(item,p.eq))return 'Unequip this item first.';
 if(deposit&&Object.values(p.equipmentLoadouts?.alternate||{}).includes(uid))return 'Remove this item from the saved equipment set first.';
 if(to.some(it=>it?.uid===uid))return 'Duplicate item ID — transfer refused.';
 if(deposit?p.stash.length>=stashCapacity(level):backpackCount(p.inv,p.eq)>=BACKPACK_CAP)return deposit?'Storage chest is full.':'Backpack is full.';
 // Move the original instance, including all upgrades, sockets and its unique ID.
 from.splice(i,1);to.push(item);return '';
}

// Only unassigned backpack items are eligible for deposit; keep all stored items recoverable.
export function depositableItems(p){const reserved=new Set(Object.values(p.equipmentLoadouts?.alternate||{}));return p.inv.filter(i=>!isEquippedItem(i,p.eq)&&!reserved.has(i.uid));}
