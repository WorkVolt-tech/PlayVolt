import {constrainStormBloomRoot} from './stormBloomRules.js';
// Original enemy locomotion, patrol, climb and terrain resolution.
// Explicit geometry and random source make these rules usable on the server.
import {targetMetrics} from './enemyAIRules.js';
export function walkEnemy(e,speed){e.vx=e.dir*speed*(e.slowT>0?.55:1);}
export function patrolEnemy(e,{groundAt,width},random=Math.random){
    if (!e.patrolDir) e.patrolDir = random() < .5 ? -1 : 1;
    const ahead = e.wx + e.patrolDir * (e.w / 2 + 6);
    // turn at ledges, map edges, and walls: if a step barely moved us for a few frames, something is in the way
    const blocked = e.patrolLastX !== undefined && Math.abs(e.wx - e.patrolLastX) < .05;
    e.patrolStuck = blocked ? (e.patrolStuck || 0) + 1 : 0;
    if (!groundAt(ahead, e.y + e.h / 2) || ahead < e.w || ahead > width - e.w || e.patrolStuck > 6) { e.patrolDir *= -1; e.patrolStuck = 0; }
    e.patrolLastX = e.wx;
    e.dir = e.patrolDir; e.vx = e.patrolDir * e.type.speed * .55;
  }
export function driftEnemy(e,random=Math.random){
    if (e.homeX === undefined) { e.homeX = e.wx; e.homeY = e.y; e.patrolDir = random() < .5 ? -1 : 1; }
    const blocked = e.patrolLastX !== undefined && Math.abs(e.wx - e.patrolLastX) < .05;
    e.patrolStuck = blocked ? (e.patrolStuck || 0) + 1 : 0;
    if (Math.abs(e.wx - e.homeX) > 140 && Math.sign(e.wx - e.homeX) === e.patrolDir || e.patrolStuck > 6) { e.patrolDir *= -1; e.patrolStuck = 0; }
    e.patrolLastX = e.wx;
    e.dir = e.patrolDir; e.vx += e.patrolDir * e.type.speed * .06;
    e.vy += (e.homeY + Math.sin(e.animT * .03) * 14 - e.y) * .01;
  }
export function climbEnemy(e,target){
 const {dx,dy}=targetMetrics(e,target);
 if(e.onGround&&e.jumpCD<=0&&dy< -45&&Math.abs(dx)<140&&target.onGround){e.vy=-10.8;e.vx=Math.sign(dx)*2.4;e.jumpCD=1400;return true;}
 return false;
}
export function moveEnemy(e,dt,{groundAt,resolveGroundCollision,pushOutSolids,width,height,ground}){
 const t=e.type;
    constrainStormBloomRoot(e,dt);
    // physics
    if (t.flying) {
      e.vx *= .9; e.vy *= .9;
    } else {
      e.vy += .5; e.vy = Math.min(e.vy, 13);
    }
    // walkers stop at ledges and wait for you instead of stepping off (a hit can still knock them off)
    if (e.knockT > 0) e.knockT -= dt;
    if (!t.flying && e.onGround && e.vx && !(e.knockT > 0)) {
      const ahead = e.wx + Math.sign(e.vx) * (e.w / 2 + 2) + e.vx;
      if (!groundAt(ahead, e.y + e.h / 2)) e.vx = 0;
    }
    e.wx += e.vx; e.y += e.vy;
    e.wx = Math.max(e.w / 2, Math.min(width - e.w / 2, e.wx));
    if (!t.flying) {
      const res = resolveGroundCollision(e.wx, e.y, e.w, e.h, e.vy);
      const was = e.onGround;
      e.y = res.y; e.vy = res.vy; e.onGround = res.onGround;
      pushOutSolids(e, 'wx');
      if (e.y > height + 80) { e.dead = true; e.deathT = 0; e.fell = true; }   // walked off into a pit
      if (e.onGround && !was && e.atk && e.atk.onLand) e.atk.onLand(e);
      e.vx *= e.onGround ? .8 : .96;
    } else {
      e.y = Math.max(20, Math.min(ground - e.h / 2, e.y));   // flyers never sink below the lowest floor
      pushOutSolids(e, 'wx');
    }

}
export function separateGroundEnemies(live){
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.wx - a.wx, min = (a.w + b.w) * .42;
      if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 20) { const push = (min - Math.abs(dx)) * .25 * (dx >= 0 ? 1 : -1); if (!a.isBoss) a.wx -= push; if (!b.isBoss) b.wx += push; }
    }

}
