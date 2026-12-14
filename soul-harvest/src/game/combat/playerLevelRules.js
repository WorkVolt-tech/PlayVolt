// Shared character-level policy for solo, party and trusted reward paths.
export const MAX_PLAYER_LEVEL=100;
export const clampPlayerLevel=value=>Math.max(1,Math.min(MAX_PLAYER_LEVEL,Number.isFinite(Number(value))?Math.floor(Number(value)):1));
export const xpFor=L=>Math.round(30+12*L+.7*L*L);
export function normalizePlayerXP(level,xp){
 const lv=clampPlayerLevel(level),next=xpFor(lv);
 return {level:lv,xp:lv===MAX_PLAYER_LEVEL?0:Math.max(0,Math.min(next-1,Number.isFinite(Number(xp))?Math.floor(Number(xp)):0)),xpNext:next};
}
// Mutate the current character before each callback so level-dependent
// equipment, attribute rewards and unlocks observe the correct level.
export function awardPlayerXP(p,amount,onLevel=()=>{},curve=xpFor){
 p.level=clampPlayerLevel(p.level);p.xpNext=curve(p.level);
 if(p.level===MAX_PLAYER_LEVEL){p.xp=0;return 0;}
 if(!Number.isFinite(amount)||amount<=0)return 0;
 p.xp=Math.max(0,Number(p.xp)||0)+Math.floor(amount);
 let levels=0;
 while(p.level<MAX_PLAYER_LEVEL&&p.xp>=p.xpNext){
  if(!Number.isSafeInteger(p.xpNext)||p.xpNext<1)throw Error('Invalid XP curve');
  p.xp-=p.xpNext;p.level++;p.xpNext=curve(p.level);levels++;
  if(p.level===MAX_PLAYER_LEVEL)p.xp=0;
  onLevel(p.level);
 }
 return levels;
}
