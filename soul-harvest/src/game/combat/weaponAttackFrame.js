// Original attack timeline, windup, release, lunge, sweep and chaining.
import {advanceAttackTime,releaseDueShots,finishAttack,continueAttack} from './attackRules.js';
import {traceAttack} from './bladeRules.js';
const noop=()=>{};
export function stepWeaponAttack(f,dt,{speed,down,ok,attackHeld,autoFire,start,fireShot,onFinisher,getBlades,particle=noop,impact=noop}){
 let whipFrame=null;
      // attack timeline: wind-up → active → recovery (chainable)
      if (f.atk) {
        const a = f.atk, d = a.def;
        const prevT=advanceAttackTime(a,dt,speed);
        if (d.onCut && !a.cutDone && a.t >= d.a1) { a.cutDone = true; d.onCut(); }   // casting speed speeds staff / wand casts                          // attack speed from gear (and Frenzy)
        if (d.shot) {                                                  // ranged / magic: loose the shot at the release time
          releaseDueShots(a,()=>fireShot(f,d));
          f.atkBox = null;
        } else if (!a.lunged && a.t >= d.a0) {
          a.lunged = true;
          if (d.heavy) onFinisher(d);                                  // soul-infused weapon: the finisher releases the soul
          if (f.onGround) f.vx = f.dir * d.lunge;
          if (d.rise && !f.riseUsed) {                             // Rising Dragon: leap up with the fist
            f.vy = -d.rise; f.vx = f.dir * (d.drift || 0); f.onGround = false; f.riseUsed = true; f.flip = 0;
            particle(f.x, f.y + 16, '#ffd27a', 10, 4); impact(3);
          }
          particle(f.x + f.dir * 30, f.y + (Number.isFinite(d.oy)?d.oy:-8), d.heavy ? '#ffaa44' : '#e8d8b0', d.heavy ? 10 : 5, d.heavy ? 6 : 4);
          if (d.heavy) impact(3);
        }
        whipFrame=traceAttack(f,a,prevT,getBlades)||whipFrame;
        finishAttack(f,a,start);
      }
      continueAttack(f,ok,attackHeld,autoFire,start);

 return whipFrame;
}
export function stepCombatBodyPose(f){
    // body language
    const targetLean = f.onGround && !f.atk ? Math.abs(f.vx) * .045 : (f.dashing ? .25 : 0);
    f.lean += (targetLean - f.lean) * .25;
    if (f.onGround) f.runPhase += Math.abs(f.vx) * .085;
    if (!f.onGround) f.crouching = false;
    f.crouchAmt += ((f.crouching ? 1 : 0) - f.crouchAmt) * .35;

}
