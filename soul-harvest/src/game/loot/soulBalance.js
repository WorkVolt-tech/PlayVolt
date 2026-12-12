// Initial weapon soul balance. These are raw payload coefficients, not final DPS.
// Weapon animations, normal hit damage and active skill damage are independent.
export const MELEE_SOUL_SCALE={sword:.32,greatsword:.38,axe:.32,scythe:.30,daggers:.43,spear:.43,gauntlets:.44,whip:.36};
export const RANGED_SOUL_SCALE={bow:.36,crossbow:.34,glock:.65,revolver:.28,machinegun:.85,rifle:.55,bazooka:.30,staff:.65,wand:.52};
export function releaseBudget(base){
 const d=Math.max(1,Number.isFinite(base)?base:1);
 return {base:d,total:d*6,perTarget:d*1.6,spent:new Map(),activations:0,formUsed:false};
}
export function claimDamage(b,e,requested){
 if(!Number.isFinite(requested)||requested<=0)return 0;
 if(!b)return requested;
 const n=Math.max(0,Math.min(requested,b.total,b.perTarget-(b.spent.get(e)||0)));
 if(n<.5)return 0;
 b.total-=n;b.spent.set(e,(b.spent.get(e)||0)+n);return n;
}
export function claimActivation(b){
 if(!b)return true;
 if(b.activations>=8||b.total<.5)return false;
 b.activations++;return true;
}
export function guardSoul(player,t,now=Date.now()){
 if(player.dead||(player.weaponSoulGuardUntil||0)>now)return false;
 player.iframes=Math.max(player.iframes||0,t);player.weaponSoulGuardUntil=now+1200;return true;
}
