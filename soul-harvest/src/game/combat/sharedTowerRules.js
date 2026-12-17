import {equipmentDropChance} from '../loot/equipmentDropRules.js';
// Deterministic roster for each shared Tower floor. Retain original solo rules.
export const TOWER_FOES=Object.freeze(['echo_knight','echo_wisp','echo_scribe','frost_gargoyle','abyssal_knight','void_bat']);
export const TOWER_NAMED_GUARDIANS=Object.freeze(['archivist','mirrorknight','sovereign','clockwork','frostwraith']);
export const TOWER_BOSSES=Object.freeze([...TOWER_NAMED_GUARDIANS,'roadwarden','hollowstag','gravekeeper','toadking','artificer','rimetroll','thornwing','colossus','bogmother','seraph','devourer']);
const PATTERNS=Object.freeze(['fire','roots','bones','poison','steam','nova','pillar','tentacle']);
const SIGNATURE=Object.freeze({archivist:'bones',mirrorknight:'pillar',sovereign:'tentacle',clockwork:'steam',frostwraith:'nova',roadwarden:'fire',hollowstag:'roots',gravekeeper:'bones',toadking:'poison',artificer:'steam',rimetroll:'nova',thornwing:'roots',colossus:'fire',bogmother:'poison',seraph:'pillar',devourer:'tentacle'});
export function towerBossPattern(type,floor){const base=PATTERNS.indexOf(SIGNATURE[type]||'bones'),cycle=Math.floor(Math.max(0,floor-5)/(TOWER_BOSSES.length*5));return PATTERNS[(base+cycle)%PATTERNS.length];}
export const towerTempo=floor=>1/(1+Math.min(1.1,Math.max(0,floor-1)*.012));
export const towerRewardGuardian=(type,floor)=>TOWER_NAMED_GUARDIANS.includes(type)?type:TOWER_NAMED_GUARDIANS[(Math.max(1,Math.floor(floor/5))-1)%TOWER_NAMED_GUARDIANS.length];
export const towerCount=floor=>floor%5===0?1:Math.min(9,3+Math.floor(floor/3));
// Endgame difficulty starts well above the campaign, then escalates even
// after enemy level 100. Existing room actors keep their confirmed HP.
export const towerLevel=floor=>Math.min(100,39+Math.max(1,floor));
export const towerHpMult=floor=>2.4+.16*Math.max(1,floor)+.8*Math.floor(Math.max(0,floor-1)/10);
export const towerDamageMult=floor=>1.8+.08*Math.max(1,floor)+.25*Math.floor(Math.max(0,floor-1)/10);
export function towerLootProfile(floor,boss=false,elite=false,luck=1,guaranteed=false){
 const f=Math.max(1,Math.floor(floor)||1),L=Math.max(1,Number.isFinite(luck)?luck:1);
 return {level:Math.min(100,30+f),chance:equipmentDropChance({tower:true,boss,elite,luck:L}),
 floor:boss?(f>=50?'mythic':'legendary'):elite||guaranteed?'epic':'rare'};
}
export const towerKey=(floor,index)=>'boss_tower_f'+floor+'_'+index;
export function towerSlot(key){
 const m=/^boss_tower_f([1-9]\d{0,5})_([0-8])$/.exec(key||'');
 if(!m)return null;const floor=Number(m[1]),index=Number(m[2]);
 return index<towerCount(floor)?{floor,index}:null;
}
export function towerPlan(floor,{x=1100,width=2200,ground=580}={}){
 if(!Number.isSafeInteger(floor)||floor<1||floor>999999)return [];
 const boss=floor%5===0,anchor=Math.max(100,Math.min(width-100,Number.isFinite(x)?x:1100));
 return Array.from({length:towerCount(floor)},(_,i)=>({key:towerKey(floor,i),floor,index:i,boss,elite:!boss&&(i===0||(floor+i)%4===0),rewardBearer:i===0,
  type:boss?TOWER_BOSSES[(Math.floor(floor/5)-1)%TOWER_BOSSES.length]:TOWER_FOES[(floor+i)%TOWER_FOES.length],
  level:towerLevel(floor),anchor,x:Math.max(100,Math.min(width-100,anchor+(i%2?1:-1)*(220+Math.floor(i/2)*95))),ground}));
}
export function towerRoster(rows){
 let floor=0;for(const r of rows||[]){const s=towerSlot(r.key);if(s)floor=Math.max(floor,s.floor);}
 const current=(rows||[]).filter(r=>towerSlot(r.key)?.floor===floor&&floor>0);
 const anchor=current.find(r=>Number.isFinite(r.pose?.towerAnchor))?.pose.towerAnchor;
 return {floor,current,anchor};
}
// Only personal server kill receipts qualify for a complete floor. Duplicate
// receipt/slot delivery cannot grant another milestone; room id separates runs.
export function towerReceiptProgress(flags,party,slot){
 if(typeof party!=='string'||!slot||!towerSlot(towerKey(slot.floor,slot.index)))return false;
 const key='tower_receipts_'+party+'_'+slot.floor;
 const mask=(Number(flags[key])||0)|(1<<slot.index);
 flags[key]=mask;
 return mask===(1<<towerCount(slot.floor))-1;
}
