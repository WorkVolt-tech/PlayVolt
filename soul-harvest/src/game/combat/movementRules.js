// Original fixed-step movement; explicit per-fighter state and terrain, with presentation callbacks.
import {resolveGroundCollision,pushOutSolids,solidUnder} from '../world/collisionRules.js';
const noop=()=>{};
export function stepRun(f,dt,left,right,kit,moves,haste){
      // acceleration-based run with air control
      const maxSpd = 3.7 * (1 + kit.stats.speed + haste) * (f.chillT > 0 ? .6 : 1) * (f.atk && moves.trait.castSlow && f.atk.t < f.atk.def.a1 ? moves.trait.castSlow : 1) * (f.mire > 0 && kit.ids.feet !== 'mire_treads' ? .55 : 1) * (f.gliding ? 1.25 : 1);   // bog water drags at you
      const target = f.crouching || f.guarding ? 0 : (right ? maxSpd : 0) - (left ? maxSpd : 0);
      if (f.cling) { f.vx = f.cling * .6; f.dir = -f.cling; }   // sliding down a wall, facing out (Mega Man X style)
      else if (f.atk && f.onGround) f.vx *= .8;
      else if (f.wallKick > 0) f.wallKick -= dt;          // just kicked off a wall: keep the push for a moment
      else {
        const slick = f.ice > 0 && kit.ids.feet !== 'rime_boots';   // ice: slow to start, slow to stop
        const acc = f.onGround ? (slick ? .09 : target === 0 ? .6 : .75) : f.gliding ? .3 : .42;
        f.vx += Math.max(-acc, Math.min(acc, target - f.vx));
      }

}
export function stepJump(f,locked,left,right,abilities,particle=noop){
      // jump: buffered, coyote time, double jump with a flip
      if (f.jumpBuf > 0 && !locked) {
        if (f.onGround || f.coyote > 0) {
          f.atk = null; f.atkBox = null;
          f.vy = -10.5; f.onGround = false; f.coyote = 0; f.jumpBuf = 0; f.squash = -.7;
          particle(f.x, f.y + 18, '#9966aa', 6, 3);
        } else if ((f.cling || f.wallT > 0) && abilities.has('walljump')) {
          // wall kick (Mega Man X style). Still holding toward the wall: a short kick up and out, and you swing
          // straight back onto it higher up — chain kicks to climb. Not holding toward it: a long kick across, to
          // reach the other wall of a shaft and bounce wall to wall.
          const wd = f.cling || f.wallDir, toward = wd > 0 ? right && !left : left && !right;
          f.atk = null; f.atkBox = null; f.cling = 0; f.wallT = 0; f.jumpBuf = 0; f.clingCD = toward ? 50 : 120;
          if (toward) { f.vy = -9.4; f.vx = -wd * 1.8; f.wallKick = 50; f.kickRise = 260; }
          else { f.vy = -9.6; f.vx = -wd * 5.4; f.wallKick = 130; f.kickRise = 180; }
          f.dir = -wd;
          f.airJumps = 1; f.airDash = true; f.squash = -.5;
          particle(f.x + f.wallDir * 10, f.y + 4, '#c8b8a8', 8, 3);
        } else if (f.airJumps > 0) {
          f.atk = null; f.atkBox = null;
          f.airJumps--; f.vy = -9.5; f.jumpBuf = 0; f.flip = 1; f.squash = -.5;
          particle(f.x, f.y + 16, '#bb88ff', 10, 4);
        }
      }

}
export function stepGravity(f,dt,jumpHeld,down,abilities,particle=noop,visualRandom=()=>0.5){
    // gravity: snappy fall, short hop when jump is released, brief hang while slashing in the air
    if (!f.dashing && !f.plunging) {
      let g = f.vy > 0 ? .6 : .5;
      if (f.kickRise > 0) f.kickRise -= dt;
      if (f.vy < 0 && !jumpHeld && !(f.kickRise > 0)) g = 1.15;   // short hop, except a wall kick always gets its full height
      if (f.atk && !f.onGround && f.atk.t < f.atk.def.a1) { g = .22; f.vy = Math.min(f.vy, 3); }
      f.vy = Math.min(f.vy + g, 12);
      // Soul Glide (ability): hold Jump while falling to float down slowly
      f.gliding = abilities.has('glide') && jumpHeld && f.vy > 1 && !f.onGround && !f.atk && !f.hang && !f.cling && !(f.wallT > 0);
      if (f.cling && f.vy > 0) {                           // slow slide down the wall; Down to slide faster
        f.vy = down ? Math.min(f.vy, 6) : Math.min(f.vy, 1.6);
        if (f.animT % 6 === 0) particle(f.x + f.cling * 10, f.y + 12, '#8a7a6a', 1, 1);
      }
      if (f.gliding) { f.vy = 1; if (f.animT % 3 === 0) particle(f.x - f.dir * 8, f.y + 6, visualRandom() < .5 ? '#bfe8ff' : '#ffffff', 1, 1); }
    }
}
export function integrateMovement(f,platforms,width,down){
    const wasGround = f.onGround, fallV = f.vy;
    f.x += f.vx; f.y += f.vy;
    f.x = Math.max(f.w / 2, Math.min(width - f.w / 2, f.x));
    if (!down) f.dropHold = false;
    if (f.dropPlat && f.y - f.h / 2 > f.dropPlat.y + f.dropPlat.h) f.dropPlat = null;   // fully below it
    const res = resolveGroundCollision(platforms,f.x, f.y, f.w, f.h, f.vy,
      (f.dropPlat || f.dropHold) ? pl => pl === f.dropPlat || f.dropHold : null);
    if (res.onGround) { f.dropPlat = null; f.dropHold = false; }
    f.y = res.y; f.vy = res.vy; f.onGround = res.onGround;
    const hit = pushOutSolids(platforms,f,'x',!!f.wraith);
    if (hit.wall && f.dashing) { f.dashing = false; f.vx = 0; f.bonk = 4; }   // bonk: a Breaker Dash still shatters what it hit
    if (f.bonk > 0) f.bonk--;
    if (f.mire > 0) f.mire--;
    if (f.ice > 0) f.ice--;
  return {wasGround,fallV,hit};
}
export function finishLanding(f,platforms,width,height,ground,wasGround,fallV,onPit=noop,onPlungeLand=noop,particle=noop){
    if (f.onGround && solidUnder(platforms,f.x, f.y + f.h / 2)) f.safe = { x: f.x, y: f.y };   // last firm footing
    if (f.y > height + 60) {                                    // fell into a pit: hurt, back to the last firm ground
      const s = f.safe || { x: 200, y: ground - 40 };
      f.x = s.x; f.y = s.y - 4; f.vx = 0; f.vy = 0; onPit(15);
    }
    if (f.onGround) {
      f.coyote = 100; f.airJumps = 1; f.airDash = true; f.flip = 0; f.riseUsed = false;
      if (!wasGround) {
        f.squash = Math.min(1, fallV / 11);
        if (fallV > 6) particle(f.x, f.y + 18, '#5a4a5a', 5, 3);
        if (f.plunging) onPlungeLand();
        if (f.atk && f.atk.def.id === 'air') { f.atk = null; f.atkBox = null; }
      }
    }

}

export function preparePlatformDrop(f,platforms,downTap,particle=noop){
    // double-tap down (or down + jump) on a floating platform drops through it
    // Drops through only the one-way ledge underfoot; keep holding down after the drop to also pass the ones below.
    const standingOn = () => platforms.find(pl => pl.kind === 'plat' && Math.abs(f.y + f.h / 2 - pl.y) < 1.5 && f.x + f.w / 2 > pl.wx && f.x - f.w / 2 < pl.wx + pl.w);
    const feet = f.y + f.h / 2, solidFloor = platforms.some(q => q.kind === 'solid' && !q.off && f.x > q.wx + 4 && f.x < q.wx + q.w - 4 && Math.abs(feet - q.y) < 2);
    const onPlatform = f.onGround && !!standingOn() && !solidFloor;   // only real solid ground blocks the drop (solidUnder also counts the ledge itself)
    const dropThrough = () => {
      f.dropPlat = standingOn() || null; f.dropHold = true; f.onGround = false; f.coyote = 0; f.y += 3; f.vy = 2; f.crouching = false;
      f.atk = null; f.atkBox = null; particle(f.x, f.y + 18, '#5a4a6a', 5, 2);
    };
    if (downTap) {
      if (onPlatform && f.clock - f.lastDownTap < 320 && !f.dashing) { dropThrough(); f.lastDownTap = -1e9; }
      else f.lastDownTap = f.clock;
    }


    return {onPlatform,dropThrough};
}
