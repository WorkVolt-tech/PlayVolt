// One lock per seat and enemy generation; co-op never freezes the whole map.
import {canBladeClash,bladesMeet,swingsMeetRules,startClashRules,endClashRules,tapClashRules,stepClashRules} from '../game/combat/clashRules.js';
import {tickDefenseTimers,stepStatus} from '../game/combat/hitRules.js';
import {moveRakeLunge} from '../game/combat/ghoulRakeRules.js';
export function createStoryClashes({entities,terrain}){
 const locks=new Map(),owners=new Map();
 const alive=f=>f.connected!==false&&!f.dead&&f.hp>0;
 const current=e=>entities.get(e.key)===e&&!e.dead&&!e.hidden&&e.hp>0;
 const locked=p=>Boolean(locks.get(p.fighter.id)&&!locks.get(p.fighter.id).result),enemyLocked=e=>owners.has(e);
 function release(id,abort=false){const c=locks.get(id);if(!c)return;locks.delete(id);if(owners.get(c.e)===id)owners.delete(c.e);if(abort&&current(c.e)&&!c.result){c.e.atk=null;c.e.state='chase';c.e.cool=Math.max(c.e.cool||0,600);c.e.clashCD=2500;}}
 function prune(){for(const [id,c] of locks)if(!alive(c.p.fighter)||!current(c.e)||(!c.result&&c.p.fighter.hp<c.startHp))release(id,true);}
 function start(p,e){if(!canBladeClash(p.moves?.type)||!alive(p.fighter)||!current(e)||locks.has(p.fighter.id)||enemyLocked(e))return false;const c=startClashRules(p.fighter,e);p.visual?.particle(c.cx,c.y,'#fff0c8',12,4);c.p=p;c.startHp=p.fighter.hp;locks.set(p.fighter.id,c);owners.set(e,p.fighter.id);return true;}
 function scan(p){if(!canBladeClash(p.moves?.type)||locks.has(p.fighter.id))return false;for(const e of entities.values())if(current(e)&&bladesMeet(p.fighter,e)&&start(p,e))return true;return false;}
 function contact(p,hit){return canBladeClash(p.moves?.type)&&hit.kind==='melee'&&hit.attack?.swing&&hit.enemy&&swingsMeetRules(p.fighter,hit.enemy)&&start(p,hit.enemy);}
 function step(p,dt){const c=locks.get(p.fighter.id);if(!c)return false;
  const f=p.fighter;if(c.result){if(!stepClashRules(f,c,dt,()=>{}))release(f.id);return false;}
  tickDefenseTimers(f,dt);stepStatus(f,dt,{particle:p.visual?.particle,text:p.visual?.text});if(f.hp<c.startHp||!alive(f)){release(f.id,true);return false;}
  const end=result=>{if(!endClashRules(f,c,result,(damage,sourceX)=>p.resolveDamage({damage,sourceX})))return false;owners.delete(c.e);const col=result==='win'?'#ffdd55':result==='lose'?'#ff5566':result==='escape'?'#9fd4ff':'#d8d0c0';p.visual?.particle(c.cx,c.y,col,16,6);p.visual?.text(c.cx,c.y-26,({win:'BROKEN!',lose:'OVERPOWERED',draw:'STALEMATE',escape:'DISENGAGE'})[result],col);return true;};
  const input=p.consumeClashInput();
  if(!c.result){if(input.dash)end('escape');else if(input.attack&&tapClashRules(c,p.moves.trait.clashPow,end))p.visual?.particle(c.cx,c.y,'#ffd27a',3,3);}
  const move=(o,key,x)=>{const body={x:o[key],y:o.y,w:o.w,h:o.h};moveRakeLunge(body,x-body.x,terrain.platforms,terrain.width);o[key]=body.x;};
  if(!stepClashRules(f,c,dt,end,move))release(f.id);
  prune();return locked(p);
 }
 function snapshot(){return [...locks].map(([seat,c])=>({seat,enemyKey:c.e.key,v:c.v,t:c.t,max:c.max,taps:c.taps,cx:c.cx,y:c.y,side:c.side,pop:c.pop,name:c.name,result:c.result,endT:c.endT}));}
 return {locked,enemyLocked,scan,contact,step,release,prune,snapshot};
}
