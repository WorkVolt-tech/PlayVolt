import {glacierLocked,clearGlacierInputs} from './glacierChargeRules.js';
// Original locomotion order, with caller-owned attack execution and visuals.
import {stepRun,stepJump,stepGravity,integrateMovement,finishLanding,preparePlatformDrop,stepLedge,detectWallAndLedge} from './movementRules.js';
import {stepDefense,stepDash} from './defenseRules.js';
import {stepPlunge} from './attackRules.js';
const noop=()=>{};
export function stepPlayerMotion(f,dt,{kit,moves,abilities,defense,cdMult=1,haste=0,platforms,width,height,ground,ok,left,right,down,jumpHeld,dashHeld,dashTap,downTap,upTap,attackFrame=noop,onPit=noop,onPlungeLand=noop,particle=noop,flashFx=noop,ghost=noop,visual=noop,visualRandom=()=>.5}){
    if(glacierLocked(f)){
      clearGlacierInputs(f);
      stepGravity(f,dt,false,false,abilities,particle,visualRandom);
      const {wasGround,fallV}=integrateMovement(f,platforms,width,false);
      finishLanding(f,platforms,width,height,ground,wasGround,fallV,onPit,onPlungeLand,particle);
      return true;
    }
    if(stepLedge(f,dt,left,right,upTap,downTap,dashTap,particle))return false;

    const {onPlatform,dropThrough}=preparePlatformDrop(f,platforms,downTap,particle);

    stepDefense(f,dt,defense,kit.stats.dashCD,cdMult,ok,dashHeld,dashTap,left,right,platforms,particle,flashFx,ghost,visual);

    if (f.dashing && f.sliding && f.jumpBuf > 0 && f.onGround) { f.dashing = false; f.dodgeT = Math.min(f.dodgeT, 60); }   // jump out of a slide
    if (f.dashing) {
      if (f.sliding) attackFrame(down,ok);                 // a slide leaves the weapon free
      stepDash(f,dt,particle,ghost);
    } else if (f.plunging) {
      stepPlunge(f,kit.stats);
      if (f.animT % 2 === 0) ghost({ x: f.x, y: f.y, dir: f.dir, life: 10 });
    } else {
      f.sliding = false;
      f.crouching = down && f.onGround && !f.dropPlat;
      if (f.crouching && f.jumpBuf > 0 && onPlatform) { f.jumpBuf = 0; dropThrough(); }
      const atk = f.atk;
      const locked = atk && atk.t < atk.def.a1 && !moves.trait.jumpCancel;   // can't cancel the swing itself (daggers can)
      if (!atk && !(f.stepT > 0)) { if (left && !right) f.dir = -1; else if (right && !left) f.dir = 1; }   // a sidestep keeps you facing your foe

      stepRun(f,dt,left,right,kit,moves,haste);

      stepJump(f,locked,left,right,abilities,particle,visual);

      attackFrame(down,ok);
    }

    stepGravity(f,dt,jumpHeld,down,abilities,particle,visualRandom);
    const {wasGround,fallV}=integrateMovement(f,platforms,width,down);
    detectWallAndLedge(f,dt,left,right,platforms,abilities,particle);
    finishLanding(f,platforms,width,height,ground,wasGround,fallV,onPit,onPlungeLand,particle);


 return true;
}
