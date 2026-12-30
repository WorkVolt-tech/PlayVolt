// Original swept-blade contact and knockback, shared across story execution.
import {enemyRectHit,enemyBladeHit} from '../entities/enemyHurtboxes.js';
import {ptsHitRect} from './blade.js';
export function knock(e, dir, kb) {
  const heavy = e.isBoss || e.type.armor;
  e.vx = dir * kb * (e.isBoss ? .25 : e.type.armor ? .4 : 1);
  e.knockT = 300;                                          // knocked: may be pushed off a ledge
  e.stun = heavy ? 80 : 160 + kb * 14;
  e.hitFlash = 110;
  if (!e.type.flying && !heavy && kb >= 8) e.vy = -4.5;
}

const noop=()=>{};
export function resolveMeleeContacts(f,targets,{moves,stats,meleeDamage,backstabBonus,stunBonus,hitEnemy,onWeaponHit,onMasteryHit,onHit=noop,onBackstab=noop,onStun=noop,onContact=noop,onLanded=noop}){
 const ab=f.atkBox;if(!ab)return false;
 let landed=false;const firstContact=ab.hit.size===0;
 for(const e of targets){
  if(e.dead||e.hidden||ab.hit.has(e))continue;
  if(!enemyRectHit(e,ab.wx,ab.y,ab.w+6,ab.h+6))continue;
  if(ab.pts&&!enemyBladeHit(e,ab.pts,ptsHitRect))continue;
  const side=Math.sign(e.wx-f.x)||f.dir;
  const back=moves.trait.backstab&&!e.isBoss&&e.dir===side;
  const roll=meleeDamage((back?ab.dmg*moves.trait.backstab*backstabBonus():ab.dmg)*(ab.exec&&e.hp<e.maxHp*.5?2:1),e,moves.type);
  const dmg=roll.dmg;e.lastWeapon=moves.type;hitEnemy(e,dmg);onHit(e,dmg,roll.crit,back,ab);ab.hit.add(e);
  onWeaponHit(e,dmg,roll.crit);onMasteryHit(e,dmg);
  if(back)onBackstab(e);
  const kb=ab.kb*(1+(stats.stagger||0)/100);
  if(ab.pull&&!e.isBoss)knock(e,-side,kb*.7);else knock(e,side,kb);
  if(ab.stun&&!e.isBoss){e.stun=Math.max(e.stun,ab.stun*stunBonus());onStun(e);}
  if(ab.launch&&!e.isBoss&&!e.type.armor&&!e.type.flying)e.vy=-7.5;
  landed=true;onContact(e,ab);
 }
 if(landed){
  onLanded(ab,firstContact);
  if(ab.pogo)f.vy=Math.min(f.vy,-4);
  if(ab.plunge){f.plunging=false;f.atk=null;f.atkBox=null;f.vy=-8;f.airJumps=1;f.airDash=true;}
 }
 return landed;
}

// Original landing shock: damage and knockback, independent of rendering.
export function resolvePlungeLanding(f,targets,stats,spellPower,hitEnemy,onHit=()=>{}){
    for (const e of targets) {
      if (e.dead) continue;
      const dx = e.wx - f.x;
      if (Math.abs(dx) < 95 && Math.abs(e.y - f.y) < 55) {
        const d = Math.round((34 + Math.floor(spellPower * .5)) * stats.dmgMult + stats.dmg);
        hitEnemy(e,d); onHit(e,d); knock(e, dx >= 0 ? 1 : -1, 9);
      }
    }
}
