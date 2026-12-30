// Shared original enemy stats and hit modifiers; no world, player or renderer singleton.
import {encounterBalance,journeyBalance} from './difficulty.js';
export function enemyStats(type,{level,playerLevel,journey=0,survival=false,elite=false,boss=false,hp,size}={}){
 const lv=level||5,mul=.55+.09*lv;
 const balance=survival?{enemyHp:1,bossHp:1}:encounterBalance(lv,playerLevel);
 const j=journeyBalance(journey),toughness=(type.isBoss||boss)?balance.bossHp*j.bossHp:balance.enemyHp*j.hp;
 const sz=size||(elite?1.2:1);
 return {hp:Math.max(1,Math.round((hp||type.hp*mul)*(elite?3.2:1)*toughness)),size:sz,w:(type.w||22)*sz,h:(type.h||36)*sz,dmgMul:elite?1.35:1,xpMul:mul*(elite?4:1)*j.xp};
}
export function enemyIncomingDamage(e,d,sourceX,now){
 if(e.dead||e.hidden)return 0;
 if(e.mutationId==='armored'&&e.state!=='recover'&&e.broken<=0)d=Math.max(1,Math.round(d*.78));
 if(e.frozen>0)d=Math.floor(d*1.4);
 if(e.hexT>now)d=Math.round(d*1.25);
 if(e.broken>0)d=Math.floor(d*1.5);
 if(e.type.frontGuard&&e.state==='chase'&&Math.sign(sourceX-e.wx)===e.dir)d=Math.ceil(d*.6);
 return d;
}
// Existing co-op coefficients, not applied on top of already scaled HP.
// Encounter party size is locked at spawn/generation; a join cannot refill a boss.
export function partyEncounterBalance(size){
 const n=Math.max(1,Math.min(4,Number.isFinite(size)?Math.floor(size):1));
 return {size:n,hp:1+.75*(n-1),damage:1+.15*(n-1),xp:1+.25*(n-1)};
}
export function scalePartyEncounter(stats,size){
 const b=partyEncounterBalance(size);
 return {...stats,baseHp:stats.hp,hp:Math.max(1,Math.round(stats.hp*b.hp)),maxHp:Math.max(1,Math.round(stats.hp*b.hp)),dmgMul:stats.dmgMul*b.damage,xpMul:stats.xpMul*b.xp,partySize:b.size};
}
export function enemyTarget(e,players,{range=900,height=520}={}){
 let nearest=null,best=Infinity;
 for(const p of players){
  if(!p||p.dead||p.hp<=0||p.connected===false||p.map!==e.map)continue;
  const dx=p.x-e.wx,dy=p.y-e.y;
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>=range||Math.abs(dy)>=height)continue;
  const distance=dx*dx+dy*dy;
  if(distance<best||(distance===best&&String(p.id)<String(nearest.id))){best=distance;nearest=p;}
 }
 return nearest;
}
