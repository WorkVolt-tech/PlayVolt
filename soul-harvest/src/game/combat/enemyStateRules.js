// Original enemy state update with explicit runtime adapters.
import {moveEnemy} from './enemyMovementRules.js';
export function reactEnemy(e,dt,onPhase=()=>{}){
    if(e.adaptCD>0)e.adaptCD-=dt;
    if(e.comboRest>0)e.comboRest-=dt;
    if(e.breakDecay>0){e.breakDecay-=dt;if(e.breakDecay<=0)e.breakCount=0;}
    if(e.phase3&&!e.phase3Shown){e.phase3Shown=true;onPhase(e);e.cool=Math.min(e.cool,450);}
    if(e.mutationId==='summoner'&&e.summonCD>0)e.summonCD-=dt;
  }
export function stepEnemyState(e,dt,{target,terrain,ai}){    // A canceled teleport/submerge must not leave a boss untargetable.
    if(e.isBoss&&e.hidden){
      e.hiddenT=(e.hiddenT||0)+dt;
      if(!e.atk||e.state==='chase'||e.broken>0||e.hiddenT>Math.max(3000,(e.atk?.active||0)+1000)){
        e.hidden=false;e.hiddenT=0;e.mound=0;
      }
    }else e.hiddenT=0;
    e.animT++;
    e.react(dt);
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.ring && (e.ring.life -= dt) <= 0) e.ring = null;
    if (e.rise > 0) { e.rise -= dt; return; }                      // summoned minions climb out of the ground
    if (e.slowT > 0) e.slowT -= dt;
    if (e.frozen > 0) { e.frozen -= dt; return; }
    if (e.cool > 0) e.cool -= dt;
    if (e.jumpCD > 0) e.jumpCD -= dt;
    const t = e.type;
    if (e.stun > 0) {
      e.stun -= dt;
      // light enemies lose their attack when hit; armored ones (knight, boss) keep swinging
      if (!t.armor && e.state !== 'chase') { e.state = 'chase'; e.atk = null; e.cool = Math.max(e.cool, 350); }
    }
    const { dist, dy } = e.toPlayer();
    e.rangePressure=dist>185&&dist<420?Math.min(2400,(e.rangePressure||0)+dt):0;
    e.guardPressure=target.guarding&&dist<105?Math.min(1800,(e.guardPressure||0)+dt):0;
    if (dist < 520 && Math.abs(dy) < 230) e.alertT = Math.min(e.alertT + 1, 30);     // same floor-ish: notices you
    const awake = e.alertT >= 30 && !target.dead;
    if (e.clashCD > 0) e.clashCD -= dt;
    if (e.broken > 0) { e.comboCount=0;e.comboGoal=1;e.broken -= dt; e.state = 'chase'; e.atk = null; e.vx *= .8; if (t.flying) e.vy = Math.min(e.vy + .3, 2); }
    else if (e.stun <= 0 || t.armor) {
      if (e.state === 'chase') {
        // Walkers only fight you on their own level. If you're above or below them they patrol their platform
        // instead of camping the edge over your head (casters and bosses still engage from anywhere).
        const sameLevel = Math.abs((target.y + target.h / 2) - (e.y + e.h / 2)) < 34;
        if (awake && (t.flying || t.ranged || e.isBoss || sameLevel)) {if(!e.adaptiveAttack())ai(e,dt);}
        else if (!t.flying && e.onGround) e.patrol();
        else if (t.flying && !awake) e.idleDrift();
        else e.vx *= .8;
      }
      else e.runAttack(dt);
    }
    moveEnemy(e,dt,terrain);
}
export function enemyWaveContact(e,radius,p){
 const h=p.crouching?20:34,y=p.y+(p.crouching?8:0);
 return Math.abs(p.x-e.wx)<radius&&Math.abs(y+h/2-(e.y+e.h/2))<20;
}
