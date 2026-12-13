// Original enemy chase/attack-selection scripts; browser-independent.
// The trusted runtime supplies attacks, terrain climbing, minion count and RNG.
export function targetMetrics(e,target){
 const dx=target.x-e.wx,dy=target.y-e.y;
 return {dx,dy,dist:Math.abs(dx),d2:Math.hypot(dx,dy)};
}
export function faceTarget(e,target){
 const dx=target.x-e.wx;if(Math.abs(dx)>4)e.dir=dx>0?1:-1;
}
export const enemyAI=Object.freeze({
 skeleton(e,dt,target,deps){
      const { dist } = targetMetrics(e,target); faceTarget(e,target);
      if (deps.climb(e,target)) return;
      if (e.cool <= 0 && dist < 46) e.begin(deps.types.skeleton.attacks.slash);
      else if (e.cool <= 0 && dist > 75 && dist < 120 && deps.random() < .02) e.begin(deps.types.skeleton.attacks.lunge);
      else if (dist > 40) e.walk(e.type.speed);
      else e.vx *= .7;

 },
 bat(e,dt,target,deps){
      const { dx, dy, d2 } = targetMetrics(e,target);
      e.orbit += dt * .0025; faceTarget(e,target);
      const tx = target.x + Math.cos(e.orbit) * 90, ty = target.y + e.hover + Math.sin(e.orbit * 2) * 14;
      e.vx += Math.sign(tx - e.wx) * .35; e.vy += Math.sign(ty - e.y) * .3;
      e.vx = Math.max(-3, Math.min(3, e.vx)); e.vy = Math.max(-2.5, Math.min(2.5, e.vy));
      if (e.cool <= 0 && d2 < 170 && dy > 20) e.begin(deps.types.bat.attacks.dive);

 },
 ghost(e,dt,target,deps){
      const { dx, dy, d2 } = targetMetrics(e,target); faceTarget(e,target);
      if (d2 > 110) { e.vx += Math.sign(dx) * .18; e.vy += Math.sign(dy - 10) * .12; }
      else { e.vx *= .9; e.vy += Math.sin(e.animT * .05) * .05; }
      e.vx = Math.max(-e.type.speed, Math.min(e.type.speed, e.vx)); e.vy = Math.max(-1, Math.min(1, e.vy));
      if (e.cool <= 0 && d2 < 150) e.begin(deps.types.ghost.attacks.phase);

 },
 blood_knight(e,dt,target,deps){
      const { dist, dy } = targetMetrics(e,target); faceTarget(e,target);
      if (e.cool <= 0 && dist < 62) e.begin(deps.types.blood_knight.attacks.cleave);
      else if (e.cool <= 0 && dist > 130 && dist < 300 && Math.abs(dy) < 30) e.begin(deps.types.blood_knight.attacks.charge);
      else if (dist > 50) e.walk(e.type.speed);

 },
 necromancer(e,dt,target,deps){
      const { dx, dist } = targetMetrics(e,target); faceTarget(e,target);
      const minions = deps.minionCount();
      if (dist < 140) { e.vx = -Math.sign(dx) * e.type.speed * 1.3; if (dist < 80 && e.onGround && e.jumpCD <= 0) { e.vy = -8; e.jumpCD = 1800; } }
      else if (dist > 300) e.walk(e.type.speed);
      else e.vx *= .8;
      if (e.cool <= 0 && dist < 420) e.begin(e.casts % 3 === 2 && minions < 2 ? deps.types.necromancer.attacks.summon : deps.types.necromancer.attacks.orb);

 },
 gargoyle(e,dt,target,deps){
      const { dx, dist } = targetMetrics(e,target); faceTarget(e,target);
      const ty = Math.min(target.y - 120, 150);
      e.vx += Math.sign(dx) * .2; e.vx = Math.max(-e.type.speed, Math.min(e.type.speed, e.vx));
      e.vy += Math.sign(ty - e.y) * .15; e.vy = Math.max(-2, Math.min(2, e.vy));
      if (e.cool <= 0 && dist < 26 && e.y < target.y - 50) e.begin(deps.types.gargoyle.attacks.slam);

 },
 warden(e,dt,target,deps){
    const { dist } = targetMetrics(e,target); faceTarget(e,target);
    const A = deps.wardenAttacks;
    if (e.cool <= 0) {
      if (dist < 90) e.begin(A.reap);
      else if (dist < 340 && deps.random() < .5) e.begin(A.leap);
      else e.begin(A.bolts);
    } else if (dist > 70) e.walk(e.type.speed * (e.phase2 ? 1.4 : 1));

 },
 echo_knight(e,dt,target,deps){const {dist}=targetMetrics(e,target);faceTarget(e,target);if(e.cool<=0&&dist<240)e.begin(dist<60?deps.types.blood_knight.attacks.cleave:deps.echoRush);else if(dist>45)e.walk(e.type.speed);
 },
 echo_wisp(e,dt,target,deps){const {dx,dy,d2}=targetMetrics(e,target);faceTarget(e,target);e.vx=Math.max(-2,Math.min(2,e.vx+Math.sign(dx)*.1));e.vy=Math.max(-1.6,Math.min(1.6,e.vy+Math.sign(dy-25)*.1));if(e.cool<=0&&d2<220)e.begin(deps.echoVolley);
 },
 echo_scribe(e,dt,target,deps){const {dist,dx}=targetMetrics(e,target);faceTarget(e,target);if(dist<100)e.vx=-Math.sign(dx)*1.4;else if(dist>280)e.walk(e.type.speed);else e.vx*=.8;if(e.cool<=0&&dist<420)e.begin(deps.echoVolley);
 },
});
export function signatureAI(e,dt,sig,base,info){
 if(e.cool<=0&&!e.atk&&!e.sigDone&&sig.when(e,info())){
  e.sigDone=true;e.begin(sig.atk);return;
 }
 base(e,dt);
 if(e.atk&&!e.atk.sig)e.sigDone=false;
}
